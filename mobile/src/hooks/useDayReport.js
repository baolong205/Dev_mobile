import { useEffect, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { api } from '../services/apiService';
import { timeRange } from '../utils/timeRange';

const REFRESH_MS = 60000;

/** Báo cáo 24 giờ qua (/api/sensors/report); chỉ tải khi màn hình đang mở, tự làm mới mỗi phút. */
export function useDayReport(revision = 0) {
  const focused = useIsFocused();
  const [report, setReport] = useState(null), [error, setError] = useState(null), [tick, setTick] = useState(0);
  useEffect(() => {
    if (!focused) return undefined;
    const timer = setInterval(() => setTick(value => value + 1), REFRESH_MS);
    return () => clearInterval(timer);
  }, [focused]);
  useEffect(() => {
    if (!focused) return undefined;
    const controller = new AbortController();
    api.report(timeRange('day'), controller.signal)
      .then(value => { if (!controller.signal.aborted) { setReport(value); setError(null); } })
      .catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [focused, tick, revision]);
  return { report, error };
}
