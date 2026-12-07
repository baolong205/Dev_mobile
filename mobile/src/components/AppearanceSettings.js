import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card, styles } from './Common';
import { colors as c, fonts as f, PALETTES, THEMES, themed } from '../constants/theme';
import { usePreferences } from '../hooks/PreferencesContext';
import { t } from '../i18n.js';

const THEME_LABELS = { light: 'Sáng', dark: 'Tối', gray: 'Xám', green: 'Xanh' };
const LANGUAGE_LABELS = [['vi', 'Tiếng Việt'], ['en', 'Tiếng Anh']];

/** Thẻ "Giao diện & ngôn ngữ": chọn một trong bốn bộ màu (có ảnh thu nhỏ) và ngôn ngữ hiển thị. */
export default function AppearanceSettings() {
  const { theme, language, update } = usePreferences();
  return <Card>
    <Text style={styles.heading}>{t('Giao diện & ngôn ngữ')}</Text>
    <Text style={s.label}>{t('Bộ màu')}</Text>
    <View style={s.grid}>
      {THEMES.map(name => {
        const p = PALETTES[name], selected = theme === name;
        return <Pressable key={name} onPress={() => update({ theme: name })} accessibilityRole="radio" accessibilityState={{ checked: selected }}
          accessibilityLabel={t(THEME_LABELS[name])} style={({ pressed }) => [s.option, selected && s.optionSelected, { opacity: pressed ? 0.75 : 1 }]}>
          {/* Ảnh thu nhỏ: dải menu bên, ô màu chính, thanh nội dung. */}
          <View style={[s.preview, { backgroundColor: p.background, borderColor: p.border }]}>
            <View style={[s.previewSide, { backgroundColor: p.drawer }]} />
            <View style={{ flex: 1, padding: 8, gap: 8, justifyContent: 'center' }}>
              <View style={[s.previewChip, { backgroundColor: p.coral }]} />
              <View style={[s.previewLine, { backgroundColor: p.lampOff }]} />
            </View>
          </View>
          <View style={s.radioRow}>
            <View style={[s.radio, selected && { borderColor: c.coral }]}>{selected ? <View style={s.radioDot} /> : null}</View>
            <Text style={s.optionText}>{t(THEME_LABELS[name])}</Text>
          </View>
        </Pressable>;
      })}
    </View>
    <Text style={s.label}>{t('Ngôn ngữ')}</Text>
    <View style={s.segment} accessibilityRole="radiogroup">
      {LANGUAGE_LABELS.map(([code, label]) => {
        const selected = language === code;
        return <Pressable key={code} onPress={() => update({ language: code })} accessibilityRole="radio" accessibilityState={{ checked: selected }}
          style={({ pressed }) => [s.segmentItem, selected && { backgroundColor: c.coral }, { opacity: pressed ? 0.75 : 1 }]}>
          <Text style={[s.segmentText, { color: selected ? c.onCoral : c.muted }]}>{t(label)}</Text>
        </Pressable>;
      })}
    </View>
    <Text style={styles.body}>{t('Ứng dụng sẽ tải lại để áp dụng.')}</Text>
  </Card>;
}

const s = themed(() => ({
  label: { fontSize: 14, fontFamily: f.medium, color: c.muted, marginTop: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  option: { flexGrow: 1, flexBasis: '45%', gap: 8, padding: 8, borderRadius: 18, borderWidth: 1.5, borderColor: c.border, backgroundColor: c.card },
  optionSelected: { borderColor: c.coral, borderWidth: 2 },
  preview: { height: 64, borderRadius: 12, borderWidth: 1, overflow: 'hidden', flexDirection: 'row' },
  previewSide: { width: 16 },
  previewChip: { width: 26, height: 20, borderRadius: 6 },
  previewLine: { height: 6, borderRadius: 3 },
  radioRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 2 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: c.lampOff, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: c.coral },
  optionText: { fontSize: 15, fontFamily: f.medium, color: c.text },
  segment: { flexDirection: 'row', padding: 4, borderRadius: 14, backgroundColor: c.sunken, borderWidth: 1, borderColor: c.border },
  segmentItem: { flex: 1, minHeight: 42, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontSize: 15, fontFamily: f.semibold },
}));
