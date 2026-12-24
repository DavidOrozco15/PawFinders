import { useRouter } from 'expo-router';

import { AccountScreen } from '@/components/account-screen';
import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { LoadState } from '@/components/load-state';
import { Row, RowGroup } from '@/components/row';
import { Tip } from '@/components/tip';
import { colors } from '@/constants/theme';
import { removeAlertZone, useAlertSettings } from '@/lib/alert-settings';
import { useClaims } from '@/lib/claim-list';
import { getKeeperName } from '@/lib/claim-text';
import { useClaimantContact, withdrawClaimantPhone, type Claim } from '@/lib/claims';
import { watchConsentDates } from '@/lib/consents';
import { PRIVACY_EMAIL } from '@/lib/help';
import { usePets } from '@/lib/pets';
import { useMyPosts } from '@/lib/posts';
import { useProfile } from '@/lib/profile';
import { useSession } from '@/lib/session';
import { useSharedPhones } from '@/lib/shared-phones';
import { describeDate } from '@/lib/time-text';
import { useAction } from '@/lib/use-action';
import { useWatched } from '@/lib/use-watched';
import { formatBirthDate, formatPhone } from '@/lib/validation';

type Run = ReturnType<typeof useAction>['run'];

const count = (amount: number, one: string, many: string) =>
  amount === 0 ? 'Ninguna' : `${amount} ${amount === 1 ? one : many}`;

/** PER-03: lo que la app guarda de la persona, los permisos que dio y cómo retirarlos. */
export default function MisDatosScreen() {
  const router = useRouter();
  const { user } = useSession();
  const { data: profile, failed } = useProfile();
  const { data: pets } = usePets();
  const { data: posts } = useMyPosts();
  const { data: dates } = useWatched(watchConsentDates);
  const { data: settings } = useAlertSettings();
  const shares = useSharedPhones();
  const { sent } = useClaims();
  const { busy, error, run } = useAction();
  const edit = () => router.push('/editar-perfil');

  return (
    <AccountScreen
      title="Mis datos"
      back={{ onPress: () => (router.canGoBack() ? router.back() : router.replace('/perfil')) }}
      footer={
        <>
          <Button
            label="Leer la política completa"
            variant="suave"
            onPress={() => router.push('/politica')}
          />
          <Button
            label="Borrar mi cuenta y mis datos"
            variant="peligro"
            onPress={() => router.push('/borrar-cuenta')}
          />
        </>
      }>
      {profile ? (
        <RowGroup title="Lo que guardamos">
          <Row
            label="Nombre y correo"
            detail={[profile.name || 'Sin nombre', user?.email].join(', ')}
            action={{ label: 'Corregir', accessibilityLabel: 'Corregir mi nombre' }}
            onPress={edit}
          />
          <Row
            label="Teléfono"
            detail={profile.phone ? formatPhone(profile.phone) : 'No lo has escrito'}
            action={{ label: 'Corregir', accessibilityLabel: 'Corregir mi teléfono' }}
            onPress={edit}
          />
          <Row
            label="Fecha de nacimiento"
            detail={formatBirthDate(profile.birthDate)}
            action={{ label: 'Corregir', accessibilityLabel: 'Corregir mi fecha de nacimiento' }}
            onPress={edit}
          />
          <Row
            label="Mis mascotas"
            detail={pets && count(pets.length, 'ficha', 'fichas')}
            onPress={() => router.push('/mis-mascotas')}
          />
          <Row
            label="Mis publicaciones"
            detail={posts && count(posts.length, 'publicación', 'publicaciones')}
            onPress={() => router.push('/mis-publicaciones')}
          />
        </RowGroup>
      ) : (
        <LoadState failed={failed} />
      )}

      <RowGroup title="Permisos que diste">
        <Row
          label="Uso de tus datos en la app"
          detail={dates?.datos ? `Lo aceptaste el ${describeDate(dates.datos)}` : undefined}
          action={{
            label: 'Retirar',
            accessibilityLabel: 'Retirar el permiso para usar mis datos',
            danger: true,
          }}
          onPress={() => router.push({ pathname: '/borrar-cuenta', params: { motivo: 'permiso' } })}
        />
        {settings?.zone ? (
          <Row
            label="Tu zona de avisos"
            detail={settings.zone.source === 'ubicacion' ? 'Tu última ubicación' : 'Una zona fija'}
            action={{
              label: 'Retirar',
              accessibilityLabel: 'Retirar mi zona de avisos',
              danger: true,
              disabled: busy,
            }}
            onPress={() => run(() => removeAlertZone(user?.uid ?? '', settings))}
          />
        ) : null}
        {shares.map(({ key, who, why, withdraw }) => (
          <PhoneRow key={key} who={who} why={why} busy={busy} onWithdraw={() => run(withdraw)} />
        ))}
        {(sent.data ?? []).map((claim) => (
          <SentClaimPhone key={claim.id} claim={claim} busy={busy} run={run} />
        ))}
      </RowGroup>
      {error ? <FieldError>{error}</FieldError> : null}

      <RowGroup title="¿Tienes una consulta o un reclamo?">
        <Row
          label={PRIVACY_EMAIL ? `Escribe a ${PRIVACY_EMAIL}` : 'Correo por definir'}
          detail="Respondemos consultas en 10 días hábiles y reclamos en 15."
        />
      </RowGroup>
      <Tip icon="ajustes" color={colors.blanco}>
        Los permisos del teléfono, como la cámara o la ubicación, se cambian en Ajustes.
      </Tip>
    </AccountScreen>
  );
}

type PhoneRowProps = { who: string; why: string; busy: boolean; onWithdraw: () => void };

function PhoneRow({ who, why, busy, onWithdraw }: PhoneRowProps) {
  return (
    <Row
      label={`Tu teléfono, con ${who}`}
      detail={why}
      action={{
        label: 'Retirar',
        accessibilityLabel: `Dejar de compartir mi teléfono con ${who}`,
        danger: true,
        disabled: busy,
      }}
      onPress={onWithdraw}
    />
  );
}

/** El teléfono de un reclamo enviado vive aparte, para que nadie lo vea antes de aceptarlo. */
function SentClaimPhone({ claim, busy, run }: { claim: Claim; busy: boolean; run: Run }) {
  const contact = useClaimantContact(claim.id, true);
  if (!contact) return null;
  return (
    <PhoneRow
      who={getKeeperName(claim)}
      why={
        claim.answer === 'aceptado' ? 'Por tu reclamo' : 'Por tu reclamo. Solo lo verá si lo acepta'
      }
      busy={busy}
      onWithdraw={() => run(() => withdrawClaimantPhone(claim, contact))}
    />
  );
}
