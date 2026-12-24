import { useRouter, type Href } from 'expo-router';
import { Fragment, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { EmptyCard } from '@/components/empty-card';
import { Icon, type IconName } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { LoadState } from '@/components/load-state';
import { Photo } from '@/components/photo';
import { Press } from '@/components/press';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { useAnnouncements } from '@/lib/announcement-list';
import { announcementKinds, describeAnnouncement } from '@/lib/announcement-text';
import type { Announcement } from '@/lib/announcements';
import { useClaims } from '@/lib/claim-list';
import { getClaimNewsDate, getKeeperName, isClaimAnswerUnread } from '@/lib/claim-text';
import type { Claim } from '@/lib/claims';
import { watchComplaints, type Complaint } from '@/lib/complaints';
import { getAsk, type Ask } from '@/lib/freshness';
import { useMatches } from '@/lib/match-list';
import { getOpenMatches, isMatchUnread } from '@/lib/match-text';
import type { Match } from '@/lib/matches';
import { useNearAlerts } from '@/lib/near-alert-list';
import type { NearAlert } from '@/lib/near-alerts';
import { describeDistance } from '@/lib/nearby';
import { useNotices } from '@/lib/notice-list';
import {
  capitalize,
  getAnswerDate,
  getFinderName,
  getOwnerName,
  getPetName,
  getProofDate,
  isAnswerUnread,
  isNoticeUnread,
  isProofPending,
} from '@/lib/notice-text';
import type { Notice } from '@/lib/notices';
import { describePet } from '@/lib/pet-text';
import { useMyPosts, type Post } from '@/lib/posts';
import { isPushAvailable } from '@/lib/push';
import { useSightings } from '@/lib/sighting-list';
import type { Sighting } from '@/lib/sightings';
import { describeElapsed, isSameDay } from '@/lib/time-text';
import { useNow } from '@/lib/use-now';
import { usePushPermission } from '@/lib/use-push';
import { useWatched } from '@/lib/use-watched';

/** `busqueda`: sobre la mascota propia. `cerca`: se perdió en la zona de la persona. */
type Group = 'busqueda' | 'cerca' | 'anuncios' | 'otros';

type Item = {
  key: string;
  group: Group;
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
  group: 'busqueda',
  ...(getProofDate(notice)
    ? {
        title: `${capitalize(getFinderName(notice))} respondió tu prueba`,
        detail: `Compara la respuesta antes de confiar en que tiene a ${getPetName(notice.petName)}`,
      }
    : {
        title: `${capitalize(getFinderName(notice))} tiene a ${getPetName(notice.petName)}`,
        detail: notice.note ? `“${notice.note}”` : notice.place || 'Mira el lugar en el mapa',
      }),
  date: getProofDate(notice) ?? notice.createdAt,
  unread: isNoticeUnread(notice),
  photoPath: notice.photoPath,
  icon: 'huella',
  href: { pathname: '/publicacion/[id]/avisos', params: { id: notice.postId } },
});

function describeSent(notice: Notice): Item {
  const pet = getPetName(notice.petName);
  const [title, detail] = notice.thankedAt
    ? [`La familia de ${pet} te da las gracias`, 'Por tu aviso']
    : isProofPending(notice)
      ? [`Confirma que tienes a ${pet}`, 'Su dueño te pidió una prueba']
      : notice.ownerContact
        ? [`${capitalize(getOwnerName(notice))} compartió su número`, `Por tu aviso de ${pet}`]
        : [
            `Avisaste que tienes a ${pet}`,
            notice.openedAt ? 'El dueño ya lo abrió' : 'El dueño aún no lo ha abierto',
          ];
  return {
    key: `enviado-${notice.id}`,
    group: 'otros',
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
  group: 'busqueda',
  title: `Alguien vio a ${getPetName(sighting.petName)}`,
  detail: sighting.place || (sighting.note ? `“${sighting.note}”` : 'Mira el lugar en el mapa'),
  date: sighting.createdAt,
  unread: !sighting.openedAt,
  photoPath: sighting.photoPath,
  icon: 'ojo',
  href: { pathname: '/publicacion/[id]/recorrido', params: { id: sighting.postId } },
});

const describeSentSighting = (sighting: Sighting): Item => ({
  key: `pista-enviada-${sighting.id}`,
  group: 'otros',
  title: `Enviaste una pista de ${getPetName(sighting.petName)}`,
  detail: sighting.openedAt ? 'El dueño ya la vio' : 'El dueño aún no la ha visto',
  date: sighting.createdAt,
  unread: false,
  photoPath: sighting.photoPath,
  icon: 'ojo',
  href: { pathname: '/pista/[id]', params: { id: sighting.id } },
});

const describeReceivedClaim = (claim: Claim): Item => ({
  key: `reclamo-recibido-${claim.id}`,
  group: 'otros',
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
    group: 'otros',
    title,
    detail,
    date: getClaimNewsDate(claim) ?? claim.createdAt,
    unread: isClaimAnswerUnread(claim),
    photoPath: claim.photoPath,
    icon: 'escudo',
    href: { pathname: '/reclamo/[id]', params: { id: claim.id } },
  };
}

const describeNear = (alert: NearAlert): Item => ({
  key: `cerca-${alert.postId}`,
  group: 'cerca',
  ...(alert.homeAt
    ? {
        title: `${capitalize(getPetName(alert.petName))} ya está en casa`,
        detail: 'Se había perdido cerca de ti',
      }
    : {
        title: `${alert.petName || 'Una mascota'} se perdió cerca de ti`,
        detail: `${describePet(alert)}, a unos ${describeDistance(alert.distance).replace('menos de ', '')}`,
      }),
  date: alert.homeAt ?? alert.createdAt,
  unread: !alert.openedAt,
  photoPath: alert.photoPath,
  icon: 'marcador',
  href: { pathname: '/publicacion/[id]', params: { id: alert.postId } },
});

const describeMatch = (match: Match): Item => ({
  key: `parecida-${match.id}`,
  group: 'busqueda',
  title: match.petName ? `¿Será ${match.petName}?` : '¿Será tu mascota?',
  detail: `Encontraron: ${describePet(match).toLocaleLowerCase('es')}, a ${describeDistance(match.distance)}`,
  date: match.createdAt,
  unread: isMatchUnread(match),
  photoPath: match.photoPath,
  icon: 'huella',
  href: { pathname: '/publicacion/[id]/coincidencias', params: { id: match.lostId } },
});

const describeAsk = (post: Post, ask: Ask): Item => ({
  key: `sigue-${post.id}`,
  group: 'busqueda',
  title: ask.title,
  detail: ask.offMap ? 'Vuelve a mostrar tu reporte con un toque' : ask.detail,
  date: ask.askedAt,
  unread: ask.urgent,
  photoPath: post.photoPath,
  icon: 'huella',
  href: { pathname: '/publicacion/[id]', params: { id: post.id } },
});

const describeNews = (announcement: Announcement, unread: boolean, now: Date): Item => ({
  key: `anuncio-${announcement.id}`,
  group: 'anuncios',
  title: announcement.title,
  detail: describeAnnouncement(announcement, now),
  date: announcement.createdAt,
  unread,
  photoPath: announcement.photoPath,
  icon: announcementKinds[announcement.kind].icon,
  href: { pathname: '/anuncio/[id]', params: { id: announcement.id } },
});

const describeReply = ({ id, text, repliedAt, createdAt, unread }: Complaint): Item => ({
  key: `respuesta-${id}`,
  group: 'otros',
  title: 'Respondimos tu mensaje',
  detail: `“${text}”`,
  date: repliedAt ?? createdAt,
  unread,
  photoPath: null,
  icon: 'mensaje',
  href: '/escribenos',
});

const filters = [
  { value: 'todos', label: 'Todos' },
  { value: 'busqueda', label: 'Mi búsqueda' },
  { value: 'cerca', label: 'Cerca' },
  { value: 'anuncios', label: 'Anuncios' },
] as const;

const emptyTexts = {
  todos: 'Te avisaremos si se pierde una mascota cerca o si alguien responde a tus publicaciones.',
  busqueda:
    'Aquí verás los avisos, las pistas y las encontradas que se parecen a la mascota que buscas.',
  cerca: 'Aquí verás las mascotas que se pierdan en la zona que elijas.',
  anuncios: 'Aquí verás eventos para mascotas, noticias y consejos.',
};

function getSection(date: Date, now: Date) {
  if (isSameDay(date, now)) return 'Hoy';
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return isSameDay(date, yesterday) ? 'Ayer' : 'Antes';
}

/** NOT-01 y NOT-02 dentro de la app: todo lo que también llega como notificación. */
export default function AvisosScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const [filter, setFilter] = useState<(typeof filters)[number]['value']>('todos');
  const { permission } = usePushPermission();
  const { received, sent } = useNotices();
  const sightings = useSightings();
  const claims = useClaims();
  const near = useNearAlerts();
  const matches = useMatches();
  const posts = useMyPosts();
  const announcements = useAnnouncements();
  const complaints = useWatched(watchComplaints);
  const lists = [
    received,
    sent,
    sightings.received,
    sightings.sent,
    claims.received,
    claims.sent,
    near,
    matches,
    posts,
    announcements,
    complaints,
  ];
  const loaded = lists.every(({ data }) => data);
  const items = [
    ...(received.data ?? []).map(describeReceived),
    ...(sent.data ?? []).map(describeSent),
    ...(sightings.received.data ?? []).map(describeReceivedSighting),
    ...(sightings.sent.data ?? []).map(describeSentSighting),
    ...(claims.received.data ?? []).map(describeReceivedClaim),
    ...(claims.sent.data ?? []).map(describeSentClaim),
    ...(near.data ?? []).map(describeNear),
    ...(announcements.data ?? []).map((item) =>
      describeNews(item, announcements.isUnread(item.id), now),
    ),
    ...(complaints.data ?? []).filter(({ reply }) => reply).map(describeReply),
    ...getOpenMatches(matches.data).map(describeMatch),
    ...(posts.data ?? []).flatMap((post) => {
      const ask = getAsk(post, now);
      return ask ? [describeAsk(post, ask)] : [];
    }),
  ]
    .filter(({ group }) => filter === 'todos' || group === filter)
    .sort((a, b) => b.date.getTime() - a.date.getTime());

  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.lg }]}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>
          Avisos
        </Text>
        <IconButton
          icon="filtros"
          label="Ajustar avisos"
          onPress={() => router.push('/ajustar-avisos')}
        />
      </View>
      {isPushAvailable && permission && permission !== 'activo' ? (
        <Press
          accessibilityRole="button"
          onPress={() => router.push('/activar-avisos')}
          style={styles.activate}>
          <Icon name="avisos" />
          <Text style={styles.activateText}>
            Activa los avisos para enterarte con la app cerrada
          </Text>
          <Icon name="flecha" size={20} />
        </Press>
      ) : null}
      <View style={styles.filters}>
        {filters.map(({ value, label }) => {
          const selected = value === filter;
          return (
            <Press
              key={value}
              accessibilityRole="button"
              accessibilityLabel={`Mostrar: ${label}`}
              accessibilityState={{ selected }}
              aria-pressed={selected}
              onPress={() => setFilter(value)}
              style={[styles.filter, selected && styles.filterSelected]}>
              <Text style={[styles.filterText, selected && styles.filterTextSelected]}>
                {label}
              </Text>
            </Press>
          );
        })}
      </View>
      {items.map((item, index) => {
        const section = getSection(item.date, now);
        const isFirst = index === 0 || getSection(items[index - 1].date, now) !== section;
        return (
          <Fragment key={item.key}>
            {isFirst ? (
              <Text accessibilityRole="header" style={styles.section}>
                {section}
              </Text>
            ) : null}
            <Row item={item} />
          </Fragment>
        );
      })}
      {!loaded ? (
        <LoadState failed={lists.some(({ failed }) => failed)} />
      ) : items.length === 0 ? (
        <>
          <EmptyCard title="Todo tranquilo por aquí">{emptyTexts[filter]}</EmptyCard>
          <Button
            label="Elegir qué avisos recibir"
            variant="suave"
            onPress={() => router.push('/ajustar-avisos')}
          />
        </>
      ) : null}
    </ScrollView>
  );
}

function Row({ item }: { item: Item }) {
  const router = useRouter();
  const now = useNow();
  return (
    <Press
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
    </Press>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.md, paddingBottom: spacing.lg, gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1, fontFamily: fonts.titulo, fontSize: 34, color: colors.tinta },
  activate: {
    minHeight: 56,
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: 24,
    backgroundColor: colors.amarilloClaro,
    flexDirection: 'row',
    alignItems: 'center',
  },
  activateText: { flex: 1, fontFamily: fonts.textoFuerte, fontSize: 16, color: colors.tinta },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filter: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: radius.boton,
    backgroundColor: colors.blanco,
    justifyContent: 'center',
  },
  filterSelected: { backgroundColor: colors.verdeProfundo },
  filterText: { fontFamily: fonts.textoFuerte, fontSize: 16, color: colors.tinta },
  filterTextSelected: { color: colors.blanco },
  section: { marginTop: 4, fontFamily: fonts.textoFuerte, fontSize: 15, color: colors.tintaSuave },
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
});
