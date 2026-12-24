import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { AccountScreen, Hero } from '@/components/account-screen';
import { AnnouncementCard } from '@/components/announcement-card';
import { LoadState } from '@/components/load-state';
import { colors, fonts } from '@/constants/theme';
import { useAnnouncements } from '@/lib/announcement-list';
import { groupAnnouncements } from '@/lib/announcement-text';
import type { Announcement } from '@/lib/announcements';

/** Todo lo que sigue vigente. */
export default function AnunciosScreen() {
  const router = useRouter();
  const { data, failed } = useAnnouncements();
  const { events, news } = groupAnnouncements(data ?? []);
  return (
    <AccountScreen
      title="Eventos y noticias"
      back={{ onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) }}>
      {!data ? (
        <LoadState failed={failed} />
      ) : data.length === 0 ? (
        <Hero icon="anuncio" title="No hay anuncios por ahora" color={colors.turquesaClaro}>
          Aquí verás eventos para mascotas, noticias y consejos.
        </Hero>
      ) : (
        <>
          <Group title="Próximos eventos" items={events} />
          <Group title="Noticias y consejos" items={news} />
        </>
      )}
    </AccountScreen>
  );
}

function Group({ title, items }: { title: string; items: Announcement[] }) {
  const { isUnread } = useAnnouncements();
  if (items.length === 0) return null;
  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {items.map((item) => (
        <AnnouncementCard key={item.id} announcement={item} unread={isUnread(item.id)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 10 },
  title: { fontFamily: fonts.titulo, fontSize: 20, lineHeight: 24, color: colors.tinta },
});
