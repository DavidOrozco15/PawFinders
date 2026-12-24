import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts, spacing } from '@/constants/theme';

export function LegalScreen({ sections }: { sections: { title: string; text: string }[] }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.lg }]}>
      {sections.map(({ title, text }) => (
        <View key={title} style={styles.section}>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          <Text style={styles.text}>{text}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.lg },
  section: { gap: spacing.xs },
  title: { fontFamily: fonts.titulo, fontSize: 21, color: colors.tinta },
  text: { fontFamily: fonts.texto, fontSize: 16, lineHeight: 23, color: colors.tintaSuave },
});
