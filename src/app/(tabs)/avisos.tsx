import { useRouter, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { LoadState } from '@/components/load-state';
import { Photo } from '@/components/photo';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { useClaims } from '@/lib/claim-list';
import { getClaimNewsDate, getKeeperName, isClaimAnswerUnread } from '@/lib/claim-text';
import type { Claim } from '@/lib/claims';
import { useNotices } from '@/lib/notice-list';
import {
  capitalize,
  getAnswerDate,
  getFinderName,
  getOwnerName,
  getPetName,
  isAnswerUnread,
} from '@/lib/notice-text';
import type { Notice } from '@/lib/notices';
import { useSightings } from '@/lib/sighting-list';
import type { Sighting } from '@/lib/sightings';
import { describeElapsed } from '@/lib/time-text';
import { useNow } from '@/lib/use-now';

type Item = {
  key: string;
  title: string;
  detail: string;
  date: Date;
  unread: boolean;
  photoPath: string | null;
  icon: IconName;
  href: Href;
};

const describeReceived = (notice: Notice): Item => ({
  key: `recibido-${notice.id}`,
  title: `${capitalize(getFinderName(notice))} tiene a ${getPetName(notice.petName)}`,
  detail: notice.note ? `“${notice.note}”` : notice.place || 'Mira el lugar en el mapa',
  date: notice.createdAt,
  unread: !notice.openedAt,
  photoPath: notice.photoPath,
  icon: 'huella',
  href: { pathname: '/publicacion/[id]/avisos', params: { id: notice.postId } },
});

function describeSent(notice: Notice): Item {
  const pet = getPetName(notice.petName);
  const [title, detail] = notice.thankedAt
    ? [`La familia de ${pet} te da las gracias`, 'Por tu aviso']
    : notice.ownerContact
      ? [`${capitalize(getOwnerName(notice))} compartió su número`, `Por tu aviso de ${pet}`]
      : [
          `Avisaste que tienes a ${pet}`,
          notice.openedAt ? 'El dueño ya lo abrió' : 'El dueño aún no lo ha abierto',
        ];
  return {
    key: `enviado-${notice.id}`,
    title,
    detail,
    date: getAnswerDate(notice) ?? notice.createdAt,
    unread: isAnswerUnread(notice),
    photoPath: notice.photoPath,
    icon: 'huella',
    href: { pathname: '/aviso/[id]', params: { id: notice.id } },
  };
}

const describeReceivedSighting = (sighting: Sighting): Item => ({
  key: `pista-recibida-${sighting.id}`,
  title: `Alguien vio a ${getPetName(sighting.petName)}`,
  detail: sighting.place || (sighting.note ? `“${sighting.note}”` : 'Mira el lugar en el mapa'),
  date: sighting.createdAt,
  unread: !sighting.openedAt,
  photoPath: null,
  icon: 'ojo',
  href: { pathname: '/publicacion/[id]/recorrido', params: { id: sighting.postId } },
});

const describeSentSighting = (sighting: Sighting): Item => ({
  key: `pista-enviada-${sighting.id}`,
  title: `Enviaste una pista de ${getPetName(sighting.petName)}`,
  detail: sighting.openedAt ? 'El dueño ya la vio' : 'El dueño aún no la ha visto',
  date: sighting.createdAt,
  unread: false,
  photoPath: null,
  icon: 'ojo',
  href: { pathname: '/pista/[id]', params: { id: sighting.id } },
});

const describeReceivedClaim = (claim: Claim): Item => ({
  key: `reclamo-recibido-${claim.id}`,
  title: `${capitalize(claim.claimantName || 'alguien')} dice que es su mascota`,
  detail: `“${claim.sign}”`,
  date: claim.createdAt,
  unread: !claim.openedAt,
  photoPath: claim.photoPath,
  icon: 'escudo',
  href: { pathname: '/publicacion/[id]/reclamos', params: { id: claim.postId } },
});

function describeSentClaim(claim: Claim): Item {
  const [title, detail] = claim.keeperContact
    ? [`${capitalize(getKeeperName(claim))} compartió su número`, 'Tu seña coincide']
    : claim.answer === 'aceptado'
      ? ['Tu seña coincide', 'Quien la cuida aceptó tu reclamo']
      : claim.answer === 'rechazado'
        ? ['Tu seña no coincidió', 'Quien la cuida no aceptó tu reclamo']
        : [
            'Reclamaste una mascota encontrada',
            claim.openedAt ? 'Quien la cuida ya lo abrió' : 'Quien la cuida aún no lo ha abierto',
          ];
  return {
    key: `reclamo-enviado-${claim.id}`,
    title,
    detail,
    date: getClaimNewsDate(claim) ?? claim.createdAt,
    unread: isClaimAnswerUnread(claim),
    photoPath: claim.photoPath,
    icon: 'escudo',
    href: { pathname: '/reclamo/[id]', params: { id: claim.id } },
  };
}

/** NOT-02 dentro de la app. Los reportes cercanos y los filtros llegan con el módulo 10. */
export default function AvisosScreen() {
  const insets = useSafeAreaInsets();
  const { received, sent } = useNotices();
  const sightings = useSightings();
  const claims = useClaims();
  const lists = [received, sent, sightings.received, sightings.sent, claims.received, claims.sent];
  const loaded = lists.every(({ data }) => data);
  const items = [
    ...(received.data ?? []).map(describeReceived),
    ...(sent.data ?? []).map(describeSent),
    ...(sightings.received.data ?? []).map(describeReceivedSighting),
    ...(sightings.sent.data ?? []).map(describeSentSighting),
    ...(claims.received.data ?? []).map(describeReceivedClaim),
    ...(claims.sent.data ?? []).map(describeSentClaim),
  ].sort((a, b) => b.date.getTime() - a.date.getTime());

  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.lg }]}>
      <Text accessibilityRole="header" style={styles.title}>
        Avisos
      </Text>
      {items.map((item) => (
        <Row key={item.key} item={item} />
      ))}
      {!loaded ? (
        <LoadState failed={lists.some(({ failed }) => failed)} />
      ) : items.length === 0 ? (
        <>
          <View style={styles.empty}>
            <Icon name="avisos" size={84} strokeWidth={1.6} />
            <Text style={styles.emptyTitle}>No tienes avisos</Text>
          </View>
          <Text style={styles.text}>
            Aquí verás si alguien vio o encontró a tu mascota, si reclaman una que cuidas y las
            respuestas a lo que envíes.
          </Text>
        </>
      ) : null}
    </ScrollView>
  );
}

function Row({ item }: { item: Item }) {
  const router = useRouter();
  const now = useNow();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}${item.unread ? '. Sin leer' : ''}`}
      onPress={() => router.push(item.href)}
      style={[styles.row, item.unread && styles.rowUnread]}>
      <Photo
        path={item.photoPath}
        label="Foto del aviso"
        icon={item.icon}
        iconSize={30}
        style={[styles.photo, item.unread && styles.photoUnread]}
      />
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{item.title}</Text>
        <Text numberOfLines={2} style={styles.detail}>
          {item.detail}
        </Text>
        <Text style={styles.detail}>{capitalize(describeElapsed(item.date, now))}</Text>
      </View>
      {item.unread ? <View style={styles.dot} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.md, paddingBottom: spacing.lg, gap: spacing.sm },
  title: { fontFamily: fonts.titulo, fontSize: 34, color: colors.tinta },
  row: {
    padding: spacing.sm,
    gap: 14,
    borderRadius: 24,
    backgroundColor: colors.blanco,
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowUnread: { backgroundColor: colors.turquesaClaro },
  photo: { width: 64, height: 64, borderRadius: 18 },
  photoUnread: { backgroundColor: colors.blanco },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: fonts.textoFuerte, fontSize: 16, lineHeight: 21, color: colors.tinta },
  detail: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 20, color: colors.tintaSuave },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.verdeProfundo },
  empty: {
    minHeight: 230,
    padding: spacing.md,
    borderRadius: radius.bloque,
    backgroundColor: colors.amarillo,
    justifyContent: 'space-between',
  },
  emptyTitle: { fontFamily: fonts.titulo, fontSize: 28, lineHeight: 32, color: colors.tinta },
  text: { fontFamily: fonts.texto, fontSize: 17, lineHeight: 24, color: colors.tintaSuave },
});
