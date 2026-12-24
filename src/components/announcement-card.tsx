import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Photo } from '@/components/photo';
import { Press } from '@/components/press';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { announcementKinds, describeAnnouncement } from '@/lib/announcement-text';
import type { Announcement } from '@/lib/announcements';
import { useNow } from '@/lib/use-now';

type AnnouncementCardProps = { announcement: Announcement; unread: boolean };

/** Evento, noticia o consejo en Inicio y en la lista. Al tocarlo se abre completo. */
export function AnnouncementCard({ announcement, unread }: AnnouncementCardProps) {
  const now = useNow();
  const { id, kind, title, photoPath } = announcement;
  const { label, icon } = announcementKinds[kind];
  return (
    <Link href={{ pathname: '/anuncio/[id]', params: { id } }} asChild>
      <Press
        accessibilityRole="link"
        accessibilityLabel={`${label}: ${title}${unread ? '. Sin leer' : ''}`}
        style={styles.card}>
        {photoPath ? (
          <Photo path={photoPath} label="" icon={icon} style={styles.photo} />
        ) : (
          <View style={[styles.photo, styles.noPhoto]}>
            <Icon name={icon} size={34} />
          </View>
        )}
        <View style={styles.texts}>
          <Text style={styles.kind}>{label}</Text>
          <Text numberOfLines={2} style={styles.title}>
            {title}
          </Text>
          <Text numberOfLines={2} style={styles.detail}>
            {describeAnnouncement(announcement, now)}
          </Text>
        </View>
        {unread ? <View style={styles.dot} /> : null}
      </Press>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.sm,
    gap: 14,
    borderRadius: radius.bloque,
    backgroundColor: colors.blanco,
    flexDirection: 'row',
    alignItems: 'center',
  },
  photo: { width: 84, height: 84, borderRadius: 20 },
  noPhoto: {
    backgroundColor: colors.turquesaClaro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1, gap: 2 },
  kind: { fontFamily: fonts.textoFuerte, fontSize: 14, color: colors.verdeProfundo },
  title: { fontFamily: fonts.titulo, fontSize: 18, lineHeight: 22, color: colors.tinta },
  detail: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 20, color: colors.tintaSuave },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.verdeProfundo },
});
