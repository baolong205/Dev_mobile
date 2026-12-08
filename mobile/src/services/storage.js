import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// Lưu chuỗi nhỏ (phiên đăng nhập, tùy chọn giao diện): SecureStore trên điện thoại, localStorage trên web
// (expo-secure-store không có bản web).
const web = Platform.OS === 'web';
export const storage = {
  async getItemAsync(key) { return web ? globalThis.localStorage?.getItem(key) ?? null : SecureStore.getItemAsync(key); },
  async setItemAsync(key, value) { if (web) globalThis.localStorage?.setItem(key, value); else await SecureStore.setItemAsync(key, value); },
  async deleteItemAsync(key) { if (web) globalThis.localStorage?.removeItem(key); else await SecureStore.deleteItemAsync(key); },
};
