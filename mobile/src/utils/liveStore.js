import { t } from '../i18n.js';
export function mapSignals({ connection, system, stale, reading, controlReady, ledState }) {
  const live = Boolean(connection === 'connected' && system?.mqtt?.connected && system.mqtt.subscribed && reading && !stale);
  const led = controlReady && ledState && (!live || Date.parse(ledState.receivedAt) >= Date.parse(reading.receivedAt)) ? ledState : live ? reading : null;
  return { motion: live ? reading.motion : null, ledGreen: led?.ledGreen ?? null, ledRed: led?.ledRed ?? null };
}

export function describeCommand(payload) {
  for (const [key, name] of [['ledGreen', 'LED xanh'], ['ledRed', t('LED đỏ')]]) {
    if (typeof payload[key] === 'boolean') return `${payload[key] ? t('bật') : t('tắt')} ${name}`;
  }
  return t('chuyển sang {0}', payload.mode === 'auto' ? t('tự động') : t('thủ công'));
}