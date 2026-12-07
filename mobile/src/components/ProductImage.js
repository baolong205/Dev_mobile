import React, { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import Icon from './Icon';
import { API_URL } from '../constants/config.js';
import { colors as c } from '../constants/theme';

/** Đường dẫn ảnh do backend phục vụ ở /media (ví dụ "products/sua-tuoi.jpg"). */
export const mediaUri = file => (file ? `${API_URL}/media/${file}` : null);

/**
 * Ảnh sản phẩm bo góc. Chưa có ảnh hoặc tải lỗi thì hiện biểu tượng hộp hàng trên nền màu `tone`.
 */
export default function ProductImage({ image, size = 46, radius = 14, tone, iconColor, style }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [image]);
  const box = { width: size, height: size, borderRadius: radius, overflow: 'hidden', backgroundColor: tone || c.coralSoft,
    alignItems: 'center', justifyContent: 'center' };
  if (!image || failed) return <View style={[box, style]}><Icon name="package" size={Math.round(size * 0.48)} color={iconColor || c.coral} /></View>;
  return <View style={[box, style]}>
    <Image source={{ uri: mediaUri(`products/${image}`) }} onError={() => setFailed(true)} resizeMode="cover" style={{ width: '100%', height: '100%' }}
      accessibilityIgnoresInvertColors />
  </View>;
}
