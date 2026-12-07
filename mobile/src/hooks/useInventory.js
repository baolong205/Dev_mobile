import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { inventoryApi } from '../services/inventoryApi';
import { getSocket } from '../services/socketService';

/**
 * Tóm tắt kho dùng chung (chuông, menu, Trang chủ). `revision` tăng mỗi khi backend báo kho đổi,
 * để các màn danh sách/chi tiết tự tải lại.
 */
export function useInventory() {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState(null);
  const [revision, setRevision] = useState(0);
  const alive = useRef(true);
  const refresh = useCallback(async () => {
    try { const value = await inventoryApi.summary(); if (alive.current) { setSummary(value); setError(null); } }
    catch (err) { if (alive.current) setError(err.message); }
  }, []);
  useEffect(() => {
    alive.current = true;
    const socket = getSocket();
    const changed = () => { setRevision(value => value + 1); void refresh(); };
    socket?.on('inventory:changed', changed); socket?.on('connect', refresh);
    void refresh();
    // Môi trường thay đổi liên tục nên tóm tắt bảo quản cũng cần làm mới định kỳ.
    const timer = setInterval(() => void refresh(), 60000);
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') void refresh(); });
    return () => { alive.current = false; clearInterval(timer); subscription.remove(); socket?.off('inventory:changed', changed); socket?.off('connect', refresh); };
  }, [refresh]);
  return { summary, error, revision, refresh, bump: () => setRevision(value => value + 1) };
}
