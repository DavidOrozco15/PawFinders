import { useLocalSearchParams, useRouter } from 'expo-router';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { AccountScreen, Hero } from '@/components/account-screen';
import { Button } from '@/components/button';
import { FieldError } from '@/components/field-error';
import { Icon } from '@/components/icon';
import { LoadState } from '@/components/load-state';
import { PhotoGallery } from '@/components/photo-gallery';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { useAnnouncements, useOpenAnnouncement } from '@/lib/announcement-list';
import { announcementKinds, describeStart } from '@/lib/announcement-text';
import type { Announcement } from '@/lib/announcements';
import { UserError } from '@/lib/saving';
import { describeDay } from '@/lib/time-text';
import { useAction } from '@/lib/use-action';
import { useNow } from '@/lib/use-now';

async function openLink(url: string) {
  try {
    await Linking.openURL(url);
  } catch {
    throw new UserError('No pudimos abrir la página. Vuelve a intentar.');
  }
}

/** Un evento, una noticia o un consejo completo. */
export default function AnuncioScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, failed } = useAnnouncements();
  const { error, run } = useAction();
  useOpenAnnouncement(id);
  const announcement = data?.find((item) => item.id === id);
  const link = announcement?.link;
  return (
    <AccountScreen
      title={announcement && announcementKinds[announcement.kind].label}
      back={{ onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) }}
      footer={
        link ? (
          <>
            {error ? <FieldError>{error}</FieldError> : null}
            <Button label="Abrir enlace" onPress={() => run(() => openLink(link))} />
          </>
        ) : null
      }>
      {announcement ? (
        <Content announcement={announcement} />
      ) : data ? (
        <Hero icon="anuncio" title="Este anuncio ya terminó" color={colors.turquesaClaro}>
          En Inicio verás los que siguen vigentes.
        </Hero>
      ) : (
        <LoadState failed={failed} />
      )}
    </AccountScreen>
  );
}

function Content({ announcement }: { announcement: Announcement }) {
  const now = useNow();
  const { title, text, photoPath, startsAt, place, createdAt } = announcement;
  return (
    <>
      {photoPath ? (
        <PhotoGallery paths={[photoPath]} label="Foto del anuncio" style={styles.photo} />
      ) : null}
      <View style={styles.texts}>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <Text style={styles.detail}>Publicado: {describeDay(createdAt, now)}</Text>
      </View>
      {startsAt ? (
        <View style={styles.facts}>
          <View style={styles.fact}>
            <Icon name="calendario" />
            <Text style={styles.factText}>{describeStart(startsAt, now)}</Text>
          </View>
          {place ? (
            <View style={styles.fact}>
              <Icon name="marcador" />
              <Text style={styles.factText}>{place}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
      <Text selectable style={styles.text}>
        {text}
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  photo: { height: 260, borderRadius: radius.bloque, overflow: 'hidden' },
  texts: { gap: 4 },
  title: { fontFamily: fonts.titulo, fontSize: 28, lineHeight: 33, color: colors.tinta },
  detail: { fontFamily: fonts.textoSemi, fontSize: 15, lineHeight: 20, color: colors.tintaSuave },
  facts: {
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radius.bloque,
    backgroundColor: colors.amarilloClaro,
  },
  fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  factText: {
    flex: 1,
    fontFamily: fonts.textoFuerte,
    fontSize: 17,
    lineHeight: 23,
    color: colors.tinta,
  },
  text: { fontFamily: fonts.textoSemi, fontSize: 17, lineHeight: 26, color: colors.tinta },
});
