import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card, FilterChip, Lamp, Toggle, styles } from './Common';
import { formatTime } from '../utils/formatSensor';
import { ledToggleCommand } from '../utils/ledState';
import { colors as c, fonts as f } from '../constants/theme';
import { useAuth } from '../hooks/AuthContext';

export default function LedControls({ state }) {
  const { ledState, controlReady, commandPending, commandMessage, sendLedCommand } = state;
  const { isAdmin } = useAuth();
  const disabled = !isAdmin || !controlReady || commandPending;
  const mode = ledState?.mode;
  // Giải thích vì sao đang khóa, để người dùng không tưởng nút bị hỏng.
  const note = !isAdmin ? 'Chỉ tài khoản admin được bật/tắt đèn.'
    : !ledState ? 'Đang chờ ESP32 gửi trạng thái đèn. Kiểm tra mạch đã bật và kết nối mạng.'
    : !controlReady ? 'ESP32 chưa gửi trạng thái mới trong 10 giây; tạm khóa để tránh điều khiển sai.'
    : commandPending ? 'Đang chờ ESP32 xác nhận lệnh…'
    : mode === 'manual' ? 'Bạn đang bật/tắt từng đèn. Chọn "Tự động" để đèn theo cảm biến chuyển động.'
    : 'Đèn đang tự bật theo cảm biến chuyển động. Gạt công tắc để điều khiển bằng tay.';
  return <Card>
    <Text style={styles.heading}>Đèn báo tại cửa hàng</Text>
    <View style={s.modes} accessibilityRole="radiogroup">
      <FilterChip title="Tự động" selected={mode === 'auto'} onPress={() => !disabled && mode !== 'auto' && sendLedCommand({ mode: 'auto' })} />
      <FilterChip title="Bằng tay" selected={mode === 'manual'} onPress={() => !disabled && mode !== 'manual' && sendLedCommand({ mode: 'manual' })} />
    </View>
    <Text style={[styles.body, !controlReady && ledState ? { color: c.amber } : null]}>{note}</Text>
    {[['ledGreen', 'Đèn xanh', 'green'], ['ledRed', 'Đèn đỏ', 'red']].map(([key, label, tone]) => <View key={key} style={s.row}>
      <Lamp tone={tone} on={ledState?.[key] === true} size={14} />
      <View style={{ flex: 1 }}>
        <Text style={styles.value}>{label}</Text>
        <Text style={[styles.body, { fontSize: 13 }]}>{!ledState ? 'Chưa rõ' : ledState[key] ? 'Đang sáng' : 'Đang tắt'}{ledState && !controlReady ? ' (trạng thái cũ)' : ''}</Text>
      </View>
      {/* Gạt được cả khi đang Tự động: lệnh tự chuyển sang Bằng tay và giữ nguyên đèn còn lại. */}
      <Toggle accessibilityLabel={`Bật tắt ${label.toLowerCase()}`} tone={tone} value={ledState?.[key] === true}
        disabled={disabled} onValueChange={value => sendLedCommand(ledToggleCommand(ledState, key, value))} />
    </View>)}
    {commandMessage ? <Text accessibilityLiveRegion="polite" style={[s.message, { color: commandPending ? c.text : c.muted }]}>{commandMessage}</Text> : null}
    <Text style={[styles.body, { fontSize: 12 }]}>Cập nhật {formatTime(ledState?.receivedAt)}</Text>
  </Card>;
}
const s = StyleSheet.create({
  modes: { flexDirection: 'row', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, borderTopWidth: 1, borderTopColor: c.hairline },
  message: { fontSize: 14, lineHeight: 21, fontFamily: f.medium },
});
