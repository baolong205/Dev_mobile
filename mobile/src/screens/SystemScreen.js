import React, { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text } from 'react-native';
import Constants from 'expo-constants';
import { api } from '../services/apiService';
import { API_URL } from '../constants/config';
import { useSmartStore } from '../hooks/SmartStoreContext';
import { Button, Card, PageHeader, Row, styles } from '../components/Common';
import { useAuth } from '../hooks/AuthContext';
import ConnectionStatus from '../components/ConnectionStatus';
import NotificationSettings from '../components/NotificationSettings';
import AppearanceSettings from '../components/AppearanceSettings';
import { formatNumber, formatTime } from '../utils/formatSensor';
import { t } from '../i18n.js';
export default function SystemScreen() {
  const auth = useAuth();
  const state = useSmartStore(); const [stats, setStats] = useState(null); const [statsError, setStatsError] = useState(null);
  useEffect(() => {
    const controller = new AbortController(); let alive = true;
    api.stats(controller.signal).then(value => { if (alive) { setStats(value); setStatsError(null); } }).catch(err => { if (alive) setStatsError(err.message); });
    return () => { alive = false; controller.abort(); };
  }, [state.statusTime]);
  return <ScrollView style={styles.page} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={state.refreshing} onRefresh={state.refresh} />}>
    <PageHeader title={t('Cài đặt SmartStore')} icon="settings-outline" subtitle={t('Thông tin kết nối và hệ thống IoT tại cửa hàng.')} />
    <AppearanceSettings />
    <Card><Text style={styles.heading}>{t('Tài khoản')}</Text>
      <Row label={t('Đăng nhập với')} value={auth.user?.username || '--'} />
      <Row label={t('Vai trò')} value={auth.isAdmin ? t('Quản trị (admin)') : t('Chỉ xem (viewer)')} />
      {!auth.isAdmin ? <Text style={styles.body}>{t('Tài khoản chỉ xem không thể điều khiển LED hay thay đổi cấu hình.')}</Text> : null}
      <Button title={t('Đăng xuất')} icon="log-out-outline" variant="danger" onPress={auth.logout} />
    </Card>
    <NotificationSettings />
    <ConnectionStatus state={state} />
    <Card><Text style={styles.heading}>{t('Thông tin kết nối')}</Text>
      <Row label="Backend HTTP" value={state.backendReachable === null ? t('Chưa xác định') : state.backendReachable ? t('Có phản hồi') : t('Không truy cập được')} />
      <Row label={t('Địa chỉ Backend')} value={API_URL || t('Chưa cấu hình')} />
      <Row label="ESP32" value={state.stale || !state.reading ? t('Chưa có dữ liệu mới') : t('Đang gửi dữ liệu')} />
      <Row label={t('Lần nhận dữ liệu cuối')} value={formatTime(state.reading?.receivedAt)} />
      <Row label={t('Cập nhật trạng thái')} value={formatTime(state.statusTime)} />
      <Row label={t('Phiên bản ứng dụng')} value={Constants.expoConfig?.version || '1.0.0'} />
    </Card>
    <Card><Text style={styles.heading}>{t('Thiết bị tại cửa hàng')}</Text>
      <Row label="DHT22" value={t('Nhiệt độ & độ ẩm')} /><Row label="PIR" value={t('Phát hiện chuyển động')} />
      <Row label="LED xanh" value="GPIO25" /><Row label={t('LED đỏ')} value="GPIO26" />
      <Text style={styles.body}>{t('Ứng dụng giữ nguyên số đo. Trạng thái kiểm định và chất lượng dữ liệu được hiển thị trên Trang chủ và Cảnh báo.')}</Text>
    </Card>
    <Card><Text style={styles.heading}>{t('Thống kê MongoDB')}</Text>
      {stats ? <><Row label={t('Tổng bản ghi')} value={String(stats.total ?? '--')} /><Row label={t('Nhiệt độ trung bình')} value={`${formatNumber(stats.temperature?.average)} °C`} /><Row label={t('Độ ẩm trung bình')} value={`${formatNumber(stats.humidity?.average)} %`} /></> : <Text style={styles.body}>{statsError || t('Đang tải thống kê…')}</Text>}
      {stats && statsError ? <Text style={styles.body}>{t('Thống kê cũ:')} {statsError}</Text> : null}
      <Text style={styles.body}>{t('Thống kê tại lần tải gần nhất, bỏ qua giá trị null; không chứng minh độ chính xác cảm biến.')}</Text>
    </Card>
  </ScrollView>;
}