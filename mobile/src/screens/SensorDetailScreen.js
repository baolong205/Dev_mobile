import React, { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Icon from '../components/Icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSmartStore } from '../hooks/SmartStoreContext';
import { useDayReport } from '../hooks/useDayReport';
import { Card, styles } from '../components/Common';
import SensorLineChart from '../components/SensorLineChart';
import SensorQualityBadge from '../components/SensorQualityBadge';
import LedControls from '../components/LedControls';
import StoreWatch from '../components/StoreWatch';
import { SENSORS, sensorCard } from '../utils/homeData';
import { mediaUri } from '../components/ProductImage';
import { formatNumber } from '../utils/formatSensor';
import { colors as c, fonts as f, themed } from '../constants/theme';
import { t, tr } from '../i18n.js';

/** Ô thông tin nhỏ có viền nhạt (như "Sex / Age / Weight"). */
function InfoBox({ label, value }) {
  return <View style={s.box}><Text style={s.boxLabel} numberOfLines={1}>{label}</Text>
    <Text style={s.boxValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{value}</Text></View>;
}

function infoBoxes(kind, state, report) {
  if (kind === 'temperature' || kind === 'humidity') {
    const m = report?.[kind], unit = kind === 'temperature' ? '°C' : '%';
    return [[t('Thấp nhất'), m ? `${formatNumber(m.min)}${unit}` : '--'], [t('Cao nhất'), m ? `${formatNumber(m.max)}${unit}` : '--'],
      [t('Trung bình'), m ? `${formatNumber(m.average)}${unit}` : '--'], [t('Số mẫu'), m ? String(m.count) : '--']];
  }
  if (kind === 'motion') {
    return [[t('Lượt 24h'), report ? String(report.motionEvents) : '--'], [t('Mẫu có người'), report ? String(report.motionSamples) : '--'],
      [t('Cảnh báo'), report ? String(report.alerts.total) : '--']];
  }
  const led = state.ledState;
  return [[t('Chế độ'), !led ? '--' : led.mode === 'auto' ? t('Tự động') : t('Bằng tay')], [t('Đèn xanh'), !led ? '--' : led.ledGreen ? t('Bật') : t('Tắt')],
    [t('Đèn đỏ'), !led ? '--' : led.ledRed ? t('Bật') : t('Tắt')], ['ESP32', state.controlReady ? t('Sẵn sàng') : t('Chờ')]];
}

const ABOUT = tr({
  temperature: 'Đo bằng DHT22 đặt trong cửa hàng, gửi về mỗi 2 giây qua MQTT. Vượt ngưỡng cài đặt sẽ tạo cảnh báo và gửi thông báo đến điện thoại.',
  humidity: 'Độ ẩm tương đối từ DHT22. Độ ẩm quá cao làm hàng hóa dễ ẩm mốc, quá thấp dễ khô giòn; ngưỡng cảnh báo chỉnh trong Cài đặt.',
  motion: 'Cảm biến PIR phát hiện người đi qua. Một "lượt" là lúc trạng thái chuyển từ yên tĩnh sang có người trong cùng phiên kết nối.',
  light: 'Hai đèn LED trên ESP32. Chế độ Tự động bật đèn theo cảm biến chuyển động; chế độ Bằng tay cho phép bật/tắt từng đèn.',
});
const CTA = tr({
  temperature: { label: 'Xem thống kê', screen: 'Stats', params: { view: 'charts' } },
  humidity: { label: 'Xem thống kê', screen: 'Stats', params: { view: 'charts' } },
  motion: { label: 'Xem lịch sử', screen: 'Stats', params: { view: 'history' } },
  light: { label: 'Mở cửa hàng 3D', screen: 'Store' },
});

/** Màn chi tiết một cảm biến: phần màu ở trên, tấm sáng bo tròn phía dưới, nút san hô cố định ở đáy. */
export default function SensorDetailScreen({ route, navigation }) {
  const kind = SENSORS[route.params?.kind] ? route.params.kind : 'temperature';
  const state = useSmartStore();
  const { report } = useDayReport(state.alerts.revision);
  const insets = useSafeAreaInsets();
  const card = sensorCard(kind, state);
  const [soft, strong] = card.palette;
  const cta = CTA[kind];
  const [photoFailed, setPhotoFailed] = useState({}); // ảnh nền chưa tải về / lỗi → giữ nền màu + biểu tượng
  const back = () => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Dashboard'));

  return <View style={{ flex: 1, backgroundColor: c.background }}>
    <ScrollView contentContainerStyle={{ paddingBottom: 110 + insets.bottom }}>
      <LinearGradient colors={[soft, strong]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
        {photoFailed[kind] ? <Icon name={card.icon} size={190} color="#FFFFFF" style={s.heroArt} /> : <>
          <Image source={{ uri: mediaUri(`sensors/${kind}.jpg`) }} resizeMode="cover" style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors
            onError={() => setPhotoFailed(previous => ({ ...previous, [kind]: true }))} />
          {/* Phủ màu của cảm biến ở trên, tối dần xuống dưới để số đo luôn đọc rõ. */}
          <LinearGradient colors={[`${strong}55`, `${strong}22`, '#000000B3']} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
        </>}
        <Pressable accessibilityRole="button" accessibilityLabel={t('Quay lại')} onPress={back} hitSlop={8} style={({ pressed }) => [s.back, { opacity: pressed ? 0.7 : 1 }]}>
          <Icon name="chevron-back" size={20} color={c.text} />
        </Pressable>
        <Text style={s.heroValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
          {card.value}{card.unit ? <Text style={s.heroUnit}> {card.unit}</Text> : null}
        </Text>
        <View style={s.heroPill}><Text style={s.heroPillText}>{card.status}</Text></View>
      </LinearGradient>

      <View style={s.sheet}>
        <Text style={s.source}>{card.source}</Text>
        <Text accessibilityRole="header" style={s.title}>{card.title}</Text>
        <Text style={s.subtitle}>{kind === 'light' || kind === 'motion' ? t('Trạng thái realtime từ ESP32') : t('Số đo realtime · thống kê 24 giờ qua')}</Text>

        <Text style={s.label}>{kind === 'light' ? t('Trạng thái') : t('24 giờ qua')}</Text>
        <View style={s.boxes}>{infoBoxes(kind, state, report).map(([label, value]) => <InfoBox key={label} label={label} value={value} />)}</View>

        <Text style={s.about}>{ABOUT[kind]}</Text>

        <View style={{ gap: 16, marginTop: 8 }}>
          {kind === 'temperature' || kind === 'humidity' ? <>
            {report ? <SensorLineChart rows={report.series} field={kind} title={t('{0} 24 giờ (trung bình 15 phút)', card.title)} unit={card.unit} maxGapMs={report.bucketMs} aggregated /> : null}
            <Card><SensorQualityBadge quality={state.alerts.quality} settings={state.alerts.settings} stale={state.stale} /></Card>
          </> : null}
          {kind === 'light' ? <LedControls state={state} /> : null}
          {kind === 'motion' ? <StoreWatch /> : null}
        </View>
      </View>
    </ScrollView>

    {/* Hàng nút cố định ở đáy: ô vuông trắng (cảnh báo) + nút san hô lớn. */}
    <View style={[s.bottom, { paddingBottom: Math.max(insets.bottom, 14) }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('Mở cảnh báo')} onPress={() => navigation.navigate('Alerts')}
        style={({ pressed }) => [s.bottomSquare, { opacity: pressed ? 0.7 : 1 }]}>
        <Icon name="notifications" size={22} color={strong} />
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => navigation.navigate(cta.screen, cta.params)}
        style={({ pressed }) => [s.cta, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
        <Text style={s.ctaText}>{cta.label}</Text>
        <Icon name="arrow-forward" size={20} color="#FFFFFF" />
      </Pressable>
    </View>
  </View>;
}

const s = themed(() => ({
  hero: { height: 280, paddingTop: 16, paddingHorizontal: 22, justifyContent: 'flex-end', paddingBottom: 46, overflow: 'hidden' },
  heroArt: { position: 'absolute', right: -30, top: 40, opacity: 0.3 },
  back: { position: 'absolute', top: 16, left: 20, width: 40, height: 40, borderRadius: 13, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' },
  heroValue: { fontSize: 64, lineHeight: 72, fontFamily: f.bold, color: '#FFFFFF', letterSpacing: -2, fontVariant: ['tabular-nums'] },
  heroUnit: { fontSize: 26, fontFamily: f.medium, color: '#FFFFFFD9', letterSpacing: 0 },
  heroPill: { alignSelf: 'flex-start', backgroundColor: '#FFFFFF40', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, marginTop: 4 },
  heroPillText: { fontSize: 12, fontFamily: f.semibold, color: '#FFFFFF' },
  sheet: { marginTop: -28, backgroundColor: c.surface2, borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 22, gap: 4, minHeight: 400 },
  source: { fontSize: 13, fontFamily: f.medium, color: c.muted },
  title: { fontSize: 30, lineHeight: 38, fontFamily: f.bold, color: c.text, letterSpacing: -0.8 },
  subtitle: { fontSize: 14, fontFamily: f.regular, color: c.text, marginBottom: 14 },
  label: { fontSize: 15, fontFamily: f.semibold, color: c.text, marginBottom: 8 },
  boxes: { flexDirection: 'row', gap: 8 },
  box: { flex: 1, minWidth: 0, alignItems: 'center', gap: 4, paddingVertical: 12, paddingHorizontal: 4, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.sunken },
  boxLabel: { fontSize: 12, fontFamily: f.semibold, color: c.text },
  boxValue: { fontSize: 12, fontFamily: f.regular, color: c.muted, fontVariant: ['tabular-nums'] },
  about: { ...styles.body, fontSize: 13, color: c.muted, marginTop: 14 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingTop: 12, backgroundColor: c.surface2 },
  bottomSquare: { width: 58, height: 58, borderRadius: 18, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center',
    shadowColor: c.shadow, shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  cta: { flex: 1, height: 58, borderRadius: 18, backgroundColor: c.coral, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12,
    shadowColor: c.coral, shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 4 },
  ctaText: { fontSize: 18, fontFamily: f.semibold, color: '#FFFFFF' },
}));
