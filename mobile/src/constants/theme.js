// Bốn bộ màu: Sáng (pastel gốc), Tối, Xám, Xanh. `colors` là một đối tượng dùng chung;
// applyTheme() ghi đè giá trị của nó, rồi App dựng lại cây giao diện để mọi màn đọc màu mới.
// Không import React Native ở đây để test Node vẫn dùng được.
const light = {
  background: '#E7EDF7', // nền xanh xám nhạt
  card: '#FFFFFF',
  sheet: '#FFFFFF',
  surface2: '#F4F7FC', // nền tấm dưới ở màn chi tiết
  sunken: '#EEF1F6', // ô lõm (khung 3D, hộp số liệu)
  text: '#141821', // mực gần đen của chữ
  textSoft: '#59606B',
  navy: '#141821',
  muted: '#8C95A6',
  border: '#E3E9F3',
  hairline: '#EDF1F7',
  cardEdge: '#FFFFFF', // viền sáng mảnh quanh nút tròn
  glass: '#FFFFFFB3', // viên thuốc mờ đặt trên thẻ
  primary: '#141821',
  deepBlue: '#141821',
  coral: '#F47C7C', // nút hành động chính
  coralSoft: '#FDE8E8',
  onCoral: '#FFFFFF',
  accent: '#4FB8C9',
  teal: '#8ED6E0', pink: '#F7B3C2', peach: '#FFC9AE', lavender: '#C8C3F4', sky: '#DCE6F5',
  green: '#1FA971',
  red: '#E5484D',
  amber: '#C2780B',
  blueSoft: '#E6F6F8', greenSoft: '#E8F7F0', redSoft: '#FDECEC', amberSoft: '#FCF3E3',
  lampOff: '#C9CED6',
  trackOff: '#E3E6EB',
  lip: '#E3E9F3',
  shadow: '#5A6E96',
  bgGradient: ['#EEF3FA', '#E7EDF7', '#DFE7F3'],
  ring: '#C9D5EA', dotA: '#F4A3A3', dotB: '#8ED6E0',
  sheen: ['#FFFFFFB8', '#FFFFFF00'],
  // Menu bên trái: nền đậm, chữ sáng, điểm nhấn vàng.
  drawer: '#1B2A4A', drawerCard: '#24365C', drawerText: '#F3F5FA', drawerMuted: '#A8B3C7', gold: '#E3B34C',
  statusBar: 'dark',
  iridescent: ['#A6E1E9', '#8ED6E0', '#7ACBD8', '#6EC3D1'],
};
const dark = {
  ...light,
  background: '#0E1014', card: '#191C23', sheet: '#191C23', surface2: '#14171D', sunken: '#20242D',
  text: '#ECEFF4', textSoft: '#B4BBC8', navy: '#ECEFF4', muted: '#8A93A3', border: '#2A2F3A', hairline: '#232833',
  cardEdge: '#2A2F3A', glass: '#00000055', primary: '#ECEFF4', deepBlue: '#ECEFF4',
  coral: '#3B82F6', coralSoft: '#1C2A45', accent: '#38BDF8', sky: '#25324A',
  green: '#34D399', red: '#F87171', amber: '#FBBF24',
  blueSoft: '#152A33', greenSoft: '#12302A', redSoft: '#3A1D21', amberSoft: '#3A2E14',
  lampOff: '#3A3F4B', trackOff: '#3A3F4B', lip: '#2A2F3A', shadow: '#000000',
  bgGradient: ['#12151B', '#0E1014', '#0B0C10'], ring: '#262B36', dotA: '#3B82F655', dotB: '#38BDF855',
  sheen: ['#FFFFFF14', '#FFFFFF00'],
  drawer: '#121419', drawerCard: '#1C2028', drawerText: '#ECEFF4', drawerMuted: '#8A93A3', gold: '#60A5FA',
  statusBar: 'light',
};
const gray = {
  ...light,
  background: '#E8E9ED', surface2: '#F3F4F6', sunken: '#ECEDF0',
  text: '#23262D', textSoft: '#555A63', navy: '#23262D', muted: '#8B9099', border: '#DCDEE3', hairline: '#E8E9ED',
  primary: '#23262D', deepBlue: '#23262D',
  coral: '#5F6B7C', coralSoft: '#E4E7EC', accent: '#7A8698', sky: '#E2E4E9',
  blueSoft: '#ECEEF2', lampOff: '#C6C9CF', shadow: '#4A4F59',
  bgGradient: ['#F0F1F4', '#E8E9ED', '#E0E2E7'], ring: '#CDD0D6', dotA: '#A9B0BC', dotB: '#C3C8D0',
  drawer: '#2E3138', drawerCard: '#3A3E46', drawerText: '#F2F3F5', drawerMuted: '#A6ABB4', gold: '#C9CDD4',
  iridescent: ['#C9CED6', '#B8BEC8', '#A9B0BC', '#9AA2AF'],
};
const green = {
  ...light,
  background: '#EEEFE6', surface2: '#F6F7F1', sunken: '#ECEEE4',
  text: '#16352A', textSoft: '#4B5F55', navy: '#16352A', muted: '#7F8D84', border: '#DFE3D6', hairline: '#E8EBE0',
  primary: '#16352A', deepBlue: '#16352A',
  coral: '#1F6B4A', coralSoft: '#DCEDE3', accent: '#C9A24A', sky: '#E3EBDF',
  blueSoft: '#EEF3E6', lampOff: '#C8CEC3', shadow: '#40584A',
  bgGradient: ['#F4F5EE', '#EEEFE6', '#E6E8DC'], ring: '#D2D8C6', dotA: '#D7B96B', dotB: '#8CC2A3',
  drawer: '#1C4634', drawerCard: '#245640', drawerText: '#F3F6F1', drawerMuted: '#A9C2B4', gold: '#E3B34C',
  iridescent: ['#BFE0CC', '#A6D4B8', '#8CC2A3', '#79B593'],
};
export const PALETTES = { light, dark, gray, green };
export const THEMES = ['light', 'dark', 'gray', 'green'];

export const colors = { ...light };
// Chữ đặt thẳng trên nền chung: mực đậm, không cần bóng.
export const onPhoto = { color: light.text };
export const onPhotoMuted = { color: '#6F7889' };
// Dải màu ánh xà cừ cho thẻ chính.
export const iridescent = [...light.iridescent];
export const fonts = {
  light: 'BeVietnamPro_300Light',
  regular: 'BeVietnamPro_400Regular',
  medium: 'BeVietnamPro_500Medium',
  semibold: 'BeVietnamPro_600SemiBold',
  bold: 'BeVietnamPro_700Bold',
};
export const spacing = { xs: 6, sm: 12, md: 16, lg: 20, xl: 24 };
export const radius = { sm: 14, md: 20, lg: 26, pill: 999 };
export const typography = { caption: 12, body: 15, heading: 17, title: 26, measurement: 48 };
// Bóng rất mềm, chỉ dùng cho thẻ nổi (thẻ chính, tấm danh sách).
export const shadow = { shadowColor: light.shadow, shadowOpacity: 0.12, shadowRadius: 22, shadowOffset: { width: 0, height: 10 }, elevation: 3 };

let version = 0;
let current = 'light';
export const getTheme = () => current;
export function applyTheme(name) {
  current = PALETTES[name] ? name : 'light';
  const p = PALETTES[current];
  Object.assign(colors, p);
  onPhoto.color = p.text;
  onPhotoMuted.color = current === 'dark' ? '#9AA3B2' : p.textSoft;
  iridescent.splice(0, iridescent.length, ...p.iridescent);
  shadow.shadowColor = p.shadow;
  shadow.shadowOpacity = current === 'dark' ? 0.35 : 0.12;
  version++;
}

/**
 * Thay cho StyleSheet.create ở cấp module: dựng lại bảng style khi bộ màu đổi.
 * `const s = themed(() => ({ card: { backgroundColor: colors.card } }))`, dùng `s.card` như cũ.
 */
export function themed(build) {
  let built = -1, cache = null;
  const get = () => { if (built !== version) { cache = build(); built = version; } return cache; };
  return new Proxy({}, {
    get: (_, key) => get()[key],
    has: (_, key) => key in get(),
    ownKeys: () => Reflect.ownKeys(get()),
    getOwnPropertyDescriptor: (_, key) => { const d = Object.getOwnPropertyDescriptor(get(), key); return d && { ...d, configurable: true }; },
  });
}
