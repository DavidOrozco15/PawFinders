import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Hero } from '@/components/account-screen';
import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { enterFromBottom, enterFromTop, leaveToBottom, leaveToTop } from '@/lib/motion';
import {
  defaultFilters,
  describeDistance,
  describeKind,
  findNearest,
  isFiltered,
  MAX_KM,
  type Filters,
  type NearbyPost,
} from '@/lib/nearby';
import { describeElapsed } from '@/lib/time-text';
import { useNow } from '@/lib/use-now';

type NoticeProps = { icon: IconName; dark?: boolean; onClose?: () => void; children: ReactNode };

/** Aviso corto encima del mapa o de la lista. */
export function Notice({ icon, dark = false, onClose, children }: NoticeProps) {
  const color = dark ? colors.blanco : colors.tinta;
  return (
    <Animated.View
      entering={enterFromTop}
      exiting={leaveToTop}
      accessibilityLiveRegion="polite"
      style={[styles.notice, dark && styles.noticeDark]}>
      <Icon name={icon} size={22} color={color} />
      <Text style={[styles.noticeText, { color }]}>{children}</Text>
      {onClose ? (
        <IconButton icon="equis" label="Cerrar aviso" onPress={onClose} style={styles.close} />
      ) : null}
    </Animated.View>
  );
}

export const NoticeStrong = ({ children }: { children: ReactNode }) => (
  <Text style={styles.strong}>{children}</Text>
);

/** EST-03: hay reportes en pantalla, pero pueden estar atrasados. */
export function OfflineNotice({ since }: { since: Date }) {
  const now = useNow();
  return (
    <Notice icon="sinRed" dark>
      <NoticeStrong>Sin conexión.</NoticeStrong> Ves los reportes guardados{' '}
      {describeElapsed(since, now)}. Puedes publicar: lo enviaremos cuando vuelva internet.
    </Notice>
  );
}

/** Tarjeta con un mensaje y lo que se puede hacer. */
export function MessageCard({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <Animated.View
      entering={enterFromBottom}
      exiting={leaveToBottom}
      accessibilityLiveRegion="polite"
      style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Text style={styles.text}>{text}</Text>
      {children}
    </Animated.View>
  );
}

type NoResultsProps = {
  /** Reportes sin filtrar. */
  posts: NearbyPost[];
  filters: Filters;
  onChange: (filters: Filters) => void;
};

/** EST-03: ningún reporte pasa los filtros. */
export function NoResults({ posts, filters, onChange }: NoResultsProps) {
  const nearest = findNearest(posts, filters);
  const distance = nearest?.distance ?? null;
  const wider = distance === null ? null : Math.ceil(distance / 1000);
  const kind = describeKind(filters);
  return (
    <MessageCard
      title={isFiltered(filters) ? 'Nada por aquí con estos filtros' : 'Nada por aquí'}
      text={
        distance === null
          ? `No hay ${kind}.`
          : `No hay ${kind} a menos de ${filters.km} km. El reporte más cercano está a ${describeDistance(distance)}.`
      }>
      {wider !== null && wider <= MAX_KM ? (
        <Button
          label={`Buscar hasta ${wider} km`}
          onPress={() => onChange({ ...filters, km: wider })}
        />
      ) : null}
      {isFiltered(filters) ? (
        <Button label="Quitar filtros" variant="texto" onPress={() => onChange(defaultFilters)} />
      ) : null}
    </MessageCard>
  );
}

/** EST-03: no hay internet, o el servidor falló, y no hay nada guardado para mostrar. */
export function LoadFailure({
  offline,
  onRetry,
}: {
  offline: boolean;
  onRetry: () => Promise<void>;
}) {
  const [retrying, setRetrying] = useState(false);
  const retry = async () => {
    setRetrying(true);
    await onRetry().catch(() => {});
    setRetrying(false);
  };
  return (
    <View style={styles.failure}>
      {offline ? (
        <Hero icon="sinRed" title="No hay internet" color={colors.borde}>
          Todavía no tenemos reportes guardados en tu teléfono. Revisa los datos o el wifi y vuelve
          a intentar.
        </Hero>
      ) : (
        <Hero icon="devolver" title="No pudimos traer los reportes" color={colors.amarillo}>
          {__DEV__
            ? 'Revisa que los emuladores estén prendidos y que el teléfono use la misma red wifi.'
            : 'Revisa tu internet. Si funciona, la falla es nuestra: prueba otra vez en un momento.'}
        </Hero>
      )}
      <Button label="Intentar otra vez" onPress={retry} loading={retrying} />
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: 24,
    backgroundColor: colors.amarilloClaro,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  noticeDark: { backgroundColor: colors.tinta },
  noticeText: { flex: 1, fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 21 },
  strong: { fontFamily: fonts.textoFuerte },
  close: { margin: -10, backgroundColor: 'transparent' },
  card: {
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radius.bloque,
    backgroundColor: colors.blanco,
  },
  title: { fontFamily: fonts.titulo, fontSize: 22, lineHeight: 26, color: colors.tinta },
  text: {
    fontFamily: fonts.textoSemi,
    fontSize: 15,
    lineHeight: 21,
    color: colors.tintaSuave,
  },
  failure: { gap: 20 },
});
