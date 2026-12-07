import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors as c, fonts as f, themed } from '../constants/theme';

/** Hàng tab chữ có gạch chân (như "All · Dogs · Cats"); tab đang chọn đậm, có vạch ngắn bên dưới. */
export default function HomeTabs({ items, value, onChange }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row} accessibilityRole="tablist">
    {items.map(item => {
      const selected = item.key === value;
      return <Pressable key={item.key} accessibilityRole="tab" accessibilityState={{ selected }} hitSlop={6}
        onPress={() => onChange(item.key)} style={({ pressed }) => [s.tab, { opacity: pressed ? 0.6 : 1 }]}>
        <Text style={[s.label, selected && s.selected]}>{item.label}</Text>
        <View style={[s.bar, selected && s.barOn]} />
      </Pressable>;
    })}
  </ScrollView>;
}
const s = themed(() => ({
  row: { gap: 26, paddingHorizontal: 2 },
  tab: { alignItems: 'flex-start', paddingVertical: 4 },
  label: { fontSize: 15, fontFamily: f.regular, color: c.muted },
  selected: { fontFamily: f.semibold, color: c.text },
  bar: { height: 2.5, width: 14, borderRadius: 2, marginTop: 6, backgroundColor: 'transparent' },
  barOn: { backgroundColor: c.text },
}));
