// Phong cách pastel mềm: nền xanh xám nhạt, thẻ trắng bo lớn bóng mềm, thẻ màu pastel
// (xanh ngọc, hồng, cam đào), tiêu đề đậm màu đen, nút chính màu san hô.
export const colors = {
  background: '#E7EDF7', // nền xanh xám nhạt
  card: '#FFFFFF',
  sheet: '#FFFFFF',
  text: '#141821', // mực gần đen của chữ
  navy: '#141821',
  muted: '#8C95A6',
  border: '#E3E9F3',
  hairline: '#EDF1F7',
  primary: '#141821', // biểu tượng chính
  deepBlue: '#141821',
  coral: '#F47C7C', // nút hành động chính
  coralSoft: '#FDE8E8',
  accent: '#4FB8C9', // xanh ngọc cho điểm nhấn nhỏ
  teal: '#8ED6E0', pink: '#F7B3C2', peach: '#FFC9AE', lavender: '#C8C3F4', sky: '#DCE6F5',
  green: '#1FA971',
  red: '#E5484D',
  amber: '#C2780B',
  blueSoft: '#E6F6F8', greenSoft: '#E8F7F0', redSoft: '#FDECEC', amberSoft: '#FCF3E3',
  lampOff: '#C9CED6',
  lip: '#E3E9F3',
};
// Chữ đặt thẳng trên nền chung (sáng): mực đậm, không cần bóng.
export const onPhoto = { color: '#141821' };
export const onPhotoMuted = { color: '#6F7889' };
// Dải màu ánh xà cừ cho thẻ chính (xanh băng → tím khói → hồng đào).
export const iridescent = ['#A6E1E9', '#8ED6E0', '#7ACBD8', '#6EC3D1'];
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
export const shadow = { shadowColor: '#5A6E96', shadowOpacity: 0.12, shadowRadius: 22, shadowOffset: { width: 0, height: 10 }, elevation: 3 };
