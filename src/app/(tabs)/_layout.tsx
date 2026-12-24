import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabButton } from '@/components/tab-button';
import { colors } from '@/constants/theme';
import { useUnreadCount } from '@/lib/notice-list';
import { useFirstPushRequest } from '@/lib/use-push';

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const unread = useUnreadCount();
  useFirstPushRequest();
  return (
    <Tabs style={styles.root}>
      <TabSlot />
      <TabList style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        <TabTrigger name="inicio" href="/" asChild>
          <TabButton icon="inicio" label="Inicio" />
        </TabTrigger>
        <TabTrigger name="mapa" href="/mapa" asChild>
          <TabButton icon="mapa" label="Mapa" />
        </TabTrigger>
        <TabTrigger name="avisos" href="/avisos" asChild>
          <TabButton icon="avisos" label="Avisos" badge={unread} />
        </TabTrigger>
        <TabTrigger name="perfil" href="/perfil" asChild>
          <TabButton icon="perfil" label="Perfil" />
        </TabTrigger>
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.hueso },
  bar: {
    paddingTop: 6,
    paddingHorizontal: 8,
    backgroundColor: colors.blanco,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
});
