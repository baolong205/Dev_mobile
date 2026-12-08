import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { View } from 'react-native';
import { storage as SecureStore } from '../services/storage';
import { applyTheme, PALETTES } from '../constants/theme';
import { LANGUAGES, setLanguage } from '../i18n.js';

const STORAGE_KEY = 'smartstore.preferences';
const DEFAULTS = { theme: 'light', language: 'vi' };
const Context = createContext({ ...DEFAULTS, epoch: 0, update: async () => {} });

const clean = value => ({
  theme: PALETTES[value?.theme] ? value.theme : DEFAULTS.theme,
  language: LANGUAGES.includes(value?.language) ? value.language : DEFAULTS.language,
});

/**
 * Bộ màu + ngôn ngữ của máy này. Đổi lựa chọn: áp dụng ngay vào `colors` và `t()`,
 * rồi tăng `epoch` để giao diện dựng lại (phiên đăng nhập và kết nối realtime vẫn giữ nguyên).
 */
export function PreferencesProvider({ children }) {
  const [prefs, setPrefs] = useState(DEFAULTS);
  const [ready, setReady] = useState(false);
  const [epoch, setEpoch] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      let stored = DEFAULTS;
      try { stored = clean(JSON.parse(await SecureStore.getItemAsync(STORAGE_KEY) || 'null')); } catch { /* dùng mặc định */ }
      if (!alive) return;
      applyTheme(stored.theme); setLanguage(stored.language);
      setPrefs(stored); setReady(true);
    })();
    return () => { alive = false; };
  }, []);

  const update = useCallback(async patch => {
    const next = clean({ ...prefs, ...patch });
    applyTheme(next.theme); setLanguage(next.language);
    setPrefs(next); setEpoch(value => value + 1);
    try { await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(next)); } catch { /* chỉ giữ trong phiên */ }
  }, [prefs]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: PALETTES.light.background }} />;
  return <Context.Provider value={{ ...prefs, epoch, update }}>{children}</Context.Provider>;
}
export const usePreferences = () => useContext(Context);
