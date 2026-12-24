import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { Tip } from '@/components/tip';
import { colors, fonts, radius, spacing } from '@/constants/theme';

export type LegalSection = {
  icon: IconName;
  title: string;
  /** Lo esencial, que se lee sin abrir la sección. */
  summary: string;
  items?: { title?: string; text: string }[];
};

/** Textos legales por secciones: a la vista lo esencial, y el detalle al tocar. */
export function LegalScreen({ draft, sections }: { draft: string; sections: LegalSection[] }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.lg }]}>
      <Tip icon="alerta">{draft}</Tip>
      {sections.map((section) => (
        <Section key={section.title} {...section} />
      ))}
    </ScrollView>
  );
}

function Section({ icon, title, summary, items }: LegalSection) {
  const [open, setOpen] = useState(false);
  const header = (
    <>
      <View style={styles.icon}>
        <Icon name={icon} size={22} />
      </View>
      <View style={styles.texts}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.summary}>{summary}</Text>
      </View>
    </>
  );
  if (!items) return <View style={[styles.card, styles.header]}>{header}</View>;
  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${summary}`}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        onPress={() => setOpen(!open)}
        style={styles.header}>
        {header}
        <View style={open ? styles.arrowOpen : styles.arrow}>
          <Icon name="flecha" size={20} />
        </View>
      </Pressable>
      {open ? (
        <View style={styles.items}>
          {items.map(({ title: name, text }) => (
            <View key={text} style={styles.item}>
              {name ? <Text style={styles.itemTitle}>{name}</Text> : null}
              <Text style={styles.itemText}>{text}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm },
  card: { padding: spacing.md, borderRadius: radius.bloque, backgroundColor: colors.blanco },
  header: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: colors.turquesaClaro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.titulo, fontSize: 19, lineHeight: 23, color: colors.tinta },
  summary: { fontFamily: fonts.texto, fontSize: 15, lineHeight: 21, color: colors.tintaSuave },
  arrow: { transform: [{ rotate: '90deg' }] },
  arrowOpen: { transform: [{ rotate: '-90deg' }] },
  items: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    gap: 14,
    borderTopWidth: 1,
    borderTopColor: colors.borde,
  },
  item: { gap: 2 },
  itemTitle: { fontFamily: fonts.textoFuerte, fontSize: 15, lineHeight: 20, color: colors.tinta },
  itemText: { fontFamily: fonts.texto, fontSize: 15, lineHeight: 22, color: colors.tintaSuave },
});
