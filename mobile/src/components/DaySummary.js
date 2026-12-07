import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';
import Icon from './Icon';
import { Card, styles } from './Common';
import { useDayReport } from '../hooks/useDayReport';
import { formatNumber } from '../utils/formatSensor';
import { colors as c, fonts as f, themed } from '../constants/theme';
import { t as tt } from '../i18n.js';

const SPARK_HEIGHT = 56;

/** Đường nhiệt độ 24 giờ thu nhỏ (trung bình mỗi 15 phút), không trục. */
export function Sparkline({ series, width }) {
  const d = useMemo(() => {
    const points = series.filter(row => Number.isFinite(row.temperature));
    if (points.length < 2 || width <= 0) return null;
    const values = points.map(row => row.temperature);
    const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
    const t0 = Date.parse(points[0].receivedAt), t1 = Date.parse(points.at(-1).receivedAt), dt = t1 - t0 || 1;
    const xy = points.map(row => [((Date.parse(row.receivedAt) - t0) / dt) * width, 4 + (1 - (row.temperature - min) / span) * (SPARK_HEIGHT - 8)]);
    const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    return { line, area: `${line} L${width},${SPARK_HEIGHT} L0,${SPARK_HEIGHT} Z` };
  }, [series, width]);
  if (!d) return <Text style={[styles.body, { fontSize: 12 }]}>{tt('Chưa đủ dữ liệu để vẽ xu hướng.')}</Text>;
  return <Svg width={width} height={SPARK_HEIGHT}>
    <Defs><SvgGradient id="day-spark" x1="0" y1="0" x2="0" y2="1">
      <Stop offset="0" stopColor={c.accent} stopOpacity="0.22" /><Stop offset="1" stopColor={c.accent} stopOpacity="0" />
    </SvgGradient></Defs>
    <Path d={d.area} fill="url(#day-spark)" />
    <Path d={d.line} stroke={c.accent} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
  </Svg>;
}

function Tile({ icon, label, value, unit, tone }) {
  return <View style={s.tile}>
    <View style={s.tileHead}><Icon name={icon} size={14} color={tone || c.muted} /><Text style={s.tileLabel} numberOfLines={1}>{label}</Text></View>
    <Text style={[s.tileValue, tone && { color: tone }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
      {value}{unit ? <Text style={s.tileUnit}> {unit}</Text> : null}
    </Text>
  </View>;
}

/** Tóm tắt 24 giờ qua từ /api/sensors/report: số mẫu, khoảng nhiệt độ, lượt chuyển động, cảnh báo. */
export default function DaySummary({ onOpenCharts, revision }) {
  const { report, error } = useDayReport(revision);
  const [width, setWidth] = useState(0);
  const t = report?.temperature;
  return <Card style={{ gap: 14 }}>
    <View style={s.head}>
      <View><Text style={styles.heading}>{tt('24 giờ qua')}</Text><Text style={s.sub}>{tt('Tổng hợp từ MongoDB')}</Text></View>
      {onOpenCharts ? <Pressable accessibilityRole="button" onPress={onOpenCharts} hitSlop={8} style={({ pressed }) => [s.more, { opacity: pressed ? 0.6 : 1 }]}>
        <Text style={s.moreText}>{tt('Biểu đồ')}</Text><Icon name="chevron-forward" size={14} color={c.text} />
      </Pressable> : null}
    </View>
    {!report && error ? <Text style={styles.body}>{error}</Text> : null}
    <View style={s.grid}>
      <Tile icon="layers-outline" label={tt('Bản ghi')} value={report ? report.total.toLocaleString('vi-VN') : '--'} />
      <Tile icon="thermometer-outline" label={tt('Nhiệt độ thấp–cao')} value={t ? `${formatNumber(t.min)}–${formatNumber(t.max)}` : '--'} unit="°C" />
      <Tile icon="walk-outline" label={tt('Lượt chuyển động')} value={report ? String(report.motionEvents) : '--'} />
      <Tile icon="warning-outline" label={tt('Cảnh báo')} value={report ? String(report.alerts.total) : '--'}
        tone={report?.alerts.active ? c.red : undefined} />
    </View>
    <View onLayout={event => setWidth(event.nativeEvent.layout.width)} style={{ minHeight: SPARK_HEIGHT, justifyContent: 'center' }}>
      {report ? <Sparkline series={report.series} width={width} /> : null}
    </View>
    {report ? <Text style={s.caption}>{tt('Nhiệt độ trung bình')} {formatNumber(t?.average)} {tt('°C · độ ẩm')} {formatNumber(report.humidity.average)} %</Text> : null}
  </Card>;
}

const s = themed(() => ({
  head: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  sub: { fontSize: 12, fontFamily: f.regular, color: c.muted, marginTop: 2 },
  more: { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: c.background, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  moreText: { fontSize: 12, fontFamily: f.medium, color: c.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexBasis: '47%', flexGrow: 1, backgroundColor: c.background, borderRadius: 16, padding: 12, gap: 4 },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  tileLabel: { fontSize: 11, fontFamily: f.regular, color: c.muted, flexShrink: 1 },
  tileValue: { fontSize: 22, lineHeight: 28, fontFamily: f.regular, color: c.text, letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  tileUnit: { fontSize: 13, fontFamily: f.regular, color: c.muted },
  caption: { fontSize: 12, fontFamily: f.regular, color: c.muted },
}));
