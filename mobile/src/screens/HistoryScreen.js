import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';
import { api } from '../services/apiService';
import { mergeHistory, formatNumber, formatTime } from '../utils/formatSensor';
import { Badge, Button, Card, FilterChip, Message, PageHeader, styles } from '../components/Common';
import PeriodSelector from '../components/PeriodSelector';
import { timeRange } from '../utils/timeRange';
import { colors as c } from '../constants/theme';
import { t } from '../i18n.js';
export default function HistoryScreen({ embedded = false }) {
  const [period, setPeriod] = useState('day'), [kind, setKind] = useState('sensors');
  const range = useRef(timeRange());
  const [rows, setRows] = useState([]); const [page, setPage] = useState(0);
  const [pages, setPages] = useState(0); const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [failedPage, setFailedPage] = useState(1);
  const mounted = useRef(false); const requestId = useRef(0); const active = useRef(null);
  const load = useCallback(async (target = 1) => {
    if (target > 1 && active.current) return;
    active.current?.abort(); const controller = new AbortController(); active.current = controller;
    const id = ++requestId.current; setBusy(true); setRefreshing(target === 1); setError(null);
    try {
      if (target === 1) range.current = timeRange(period);
      const result = await (kind === 'motion' ? api.motion : api.history)(target, controller.signal, range.current);
      if (!mounted.current || id !== requestId.current) return;
      setRows(current => mergeHistory(target === 1 ? [] : current, result.data));
      setPage(result.page); setPages(result.totalPages); setTotal(result.total);
    } catch (err) { if (mounted.current && id === requestId.current) { setError(err.message); setFailedPage(target); } }
    finally { if (mounted.current && id === requestId.current) { active.current = null; setBusy(false); setRefreshing(false); } }
  }, [period, kind]);
  useEffect(() => { mounted.current = true; void load(1); return () => { mounted.current = false; active.current?.abort(); }; }, [load]);
  return <FlatList style={styles.page} contentContainerStyle={styles.content} data={rows} keyExtractor={item => item._id}
    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(1)} tintColor={c.primary} />}
    ListHeaderComponent={<View style={{ gap: 16 }}>{embedded ? <Text style={styles.photoBody}>{t('{0} {1} trong khoảng đã chọn', total, kind === 'motion' ? t('lượt chuyển động') : t('bản ghi'))}</Text> : <PageHeader title={t('Lịch sử cảm biến')} icon="time-outline" subtitle={t('{0} {1} trong khoảng đã chọn', total, kind === 'motion' ? t('lượt chuyển động') : t('bản ghi'))} />}
      <PeriodSelector value={period} onChange={setPeriod} />
      <View style={styles.wrap}><FilterChip title={t('Tất cả số đo')} selected={kind === 'sensors'} onPress={() => setKind('sensors')} /><FilterChip title={t('Lượt chuyển động PIR')} selected={kind === 'motion'} onPress={() => setKind('motion')} /></View>
      <Text style={styles.photoBody}>{t('20 bản ghi mỗi trang · Kéo xuống để làm mới. Lượt PIR chỉ tính false → true cùng phiên, không tính trạng thái true ban đầu hoặc sau gián đoạn.')}</Text>
      {error ? <Message title={t('Không tải được lịch sử')} detail={error} error onRetry={() => load(failedPage)} /> : null}</View>}
    ListEmptyComponent={busy ? <Message title={t('Đang tải lịch sử')} loading /> : !error ? <Message title={t('Chưa có lịch sử')} detail={t('Không có bản ghi nào trong cơ sở dữ liệu.')} /> : null}
    renderItem={({ item }) => <Card><Text style={styles.heading}>{formatTime(item.receivedAt)}</Text>
      <Text style={styles.value}>{t('Nhiệt độ')} {formatNumber(item.temperature)} {t('°C · Độ ẩm')} {formatNumber(item.humidity)} %</Text>
      <Badge label={item.motion ? t('Phát hiện chuyển động') : t('Không có chuyển động')} tone={item.motion ? 'green' : 'gray'} />
      <Text style={styles.body}>LED xanh: {item.ledGreen ? t('Bật') : t('Tắt')} {t('· LED đỏ:')} {item.ledRed ? t('Bật') : t('Tắt')}</Text>
    </Card>}
    ListFooterComponent={page < pages ? <Button title={busy ? t('Đang tải…') : t('Tải thêm bản ghi')} disabled={busy} onPress={() => load(page + 1)} /> : rows.length ? <Text style={[styles.body, { textAlign: 'center' }]}>{t('Đã tải hết lịch sử tại lần truy vấn này.')}</Text> : null}
    initialNumToRender={10} windowSize={7} />;
}