import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Button, Card, Message, styles } from '../components/Common';
import { useSmartStore } from '../hooks/SmartStoreContext';
import { useAuth } from '../hooks/AuthContext';
import { inventoryApi } from '../services/inventoryApi';
import ProductImage from '../components/ProductImage';
import { productForm, productPayload } from '../utils/inventoryData';
import { colors as c, fonts as f, themed } from '../constants/theme';
import { t } from '../i18n.js';

/** Thêm / sửa sản phẩm. Khi sửa không có ô số lượng: tồn kho chỉ đổi qua phiếu nhập/xuất. */
export default function ProductFormScreen({ route, navigation }) {
  const id = route.params?.id;
  const { inventory } = useSmartStore();
  const { isAdmin } = useAuth();
  const [form, setForm] = useState(id ? null : productForm());
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(null);
  const [images, setImages] = useState([]);
  useEffect(() => {
    const controller = new AbortController();
    inventoryApi.images(controller.signal).then(setImages).catch(() => setImages([]));
    return () => controller.abort();
  }, []);

  useEffect(() => {
    setMessage(null);
    if (!id) { setForm(productForm()); return; }
    setForm(null);
    const controller = new AbortController();
    inventoryApi.get(id, controller.signal).then(value => setForm(productForm(value))).catch(err => { if (!controller.signal.aborted) setMessage(err.message); });
    return () => controller.abort();
  }, [id]);

  if (!isAdmin) return <ScrollView style={styles.page} contentContainerStyle={styles.content}><Message title={t('Chỉ tài khoản admin được sửa kho.')} /></ScrollView>;
  if (!form) return <ScrollView style={styles.page} contentContainerStyle={styles.content}><Message title={message ? t('Không tải được sản phẩm') : t('Đang tải…')} detail={message || undefined} loading={!message} error={!!message} /></ScrollView>;

  const set = key => value => setForm(previous => ({ ...previous, [key]: value }));
  const field = (key, label, props = {}) => <View style={{ gap: 6, flex: props.half ? 1 : undefined }}>
    <Text style={styles.body}>{label}</Text>
    <TextInput value={form[key]} onChangeText={set(key)} accessibilityLabel={label} placeholderTextColor={c.muted} style={s.input} {...props} />
  </View>;
  const save = async () => {
    setBusy(true); setMessage(null);
    try {
      const payload = productPayload(form, { editing: !!id });
      const saved = id ? await inventoryApi.update(id, payload) : await inventoryApi.create(payload);
      inventory.bump(); void inventory.refresh();
      navigation.navigate('Product', { id: String(saved._id) });
    } catch (err) { setMessage(err.message); } finally { setBusy(false); }
  };

  return <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView keyboardShouldPersistTaps="handled" style={styles.page} contentContainerStyle={[styles.content, { paddingTop: 12 }]}>
      <Text accessibilityRole="header" style={s.title}>{id ? t('Sửa sản phẩm') : t('Thêm sản phẩm')}</Text>
      <Card>
        <Text style={styles.heading}>{t('Thông tin')}</Text>
        {field('name', t('Tên sản phẩm'), { maxLength: 80, placeholder: t('Ví dụ: Sữa tươi 1L') })}
        <View style={s.pair}>{field('sku', t('Mã sản phẩm'), { maxLength: 40, autoCapitalize: 'characters', half: true })}{field('category', t('Nhóm hàng'), { maxLength: 40, half: true })}</View>
        <View style={s.pair}>{field('unit', t('Đơn vị'), { maxLength: 16, half: true })}{field('price', t('Giá bán (đ)'), { keyboardType: 'decimal-pad', half: true })}</View>
      </Card>
      <Card>
        <Text style={styles.heading}>{t('Tồn kho & hạn dùng')}</Text>
        <View style={s.pair}>
          {id ? null : field('quantity', t('Số lượng ban đầu'), { keyboardType: 'number-pad', half: true })}
          {field('minQuantity', t('Tồn tối thiểu'), { keyboardType: 'number-pad', half: true })}
        </View>
        {field('expiryDate', t('Hạn sử dụng (YYYY-MM-DD, để trống nếu không có)'), { placeholder: '2027-01-31', maxLength: 10, keyboardType: Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'default' })}
        {id ? <Text style={styles.body}>{t('Số lượng tồn thay đổi qua phiếu nhập/xuất ở trang sản phẩm.')}</Text> : null}
      </Card>
      <Card>
        <Text style={styles.heading}>{t('Điều kiện bảo quản')}</Text>
        <Text style={styles.body}>{t('Để trống nếu không yêu cầu. Kho sẽ cảnh báo khi số đo DHT22 vượt các giới hạn này.')}</Text>
        <View style={s.pair}>{field('tempMin', t('Nhiệt độ thấp nhất (°C)'), { keyboardType: 'numbers-and-punctuation', half: true })}{field('tempMax', t('Nhiệt độ cao nhất (°C)'), { keyboardType: 'numbers-and-punctuation', half: true })}</View>
        {field('humidityMax', t('Độ ẩm cao nhất (%)'), { keyboardType: 'decimal-pad' })}
      </Card>
      <Card>
        <Text style={styles.heading}>{t('Ảnh sản phẩm')}</Text>
        {images.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 2 }}>
          {[null, ...images].map(name => {
            const selected = (form.image || null) === name;
            return <Pressable key={name || 'none'} onPress={() => setForm(previous => ({ ...previous, image: name }))} accessibilityRole="button"
              accessibilityState={{ selected }} accessibilityLabel={name ? t('Chọn ảnh {0}', name) : t('Không dùng ảnh')}
              style={[s.thumb, selected && { borderColor: c.coral }]}>
              <ProductImage image={name} size={64} radius={12} />
            </Pressable>;
          })}
        </ScrollView> : <Text style={styles.body}>{t('Chưa có ảnh trên máy chủ. Chạy "node scripts/fetchImages.js" trong thư mục backend để tải ảnh.')}</Text>}
      </Card>
      <Card>
        {field('note', t('Ghi chú'), { maxLength: 300, multiline: true })}
        <Button title={busy ? t('Đang lưu…') : t('Lưu sản phẩm')} disabled={busy} onPress={save} />
        {message ? <Text accessibilityLiveRegion="polite" style={[styles.body, { color: c.red }]}>{message}</Text> : null}
      </Card>
    </ScrollView>
  </KeyboardAvoidingView>;
}

const s = themed(() => ({
  thumb: { borderRadius: 15, borderWidth: 3, borderColor: 'transparent' },
  title: { fontSize: 28, lineHeight: 36, fontFamily: f.bold, color: c.text, letterSpacing: -0.8 },
  pair: { flexDirection: 'row', gap: 10 },
  input: { borderWidth: 1, borderColor: c.border, borderRadius: 14, paddingHorizontal: 14, minHeight: 48, fontSize: 16, color: c.text, backgroundColor: c.background, fontFamily: f.regular },
}));
