import React, { useCallback, useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { Badge, Button, Card, FilterChip, Message, Row, styles } from '../components/Common';
import { useSmartStore } from '../hooks/SmartStoreContext';
import { useAuth } from '../hooks/AuthContext';
import { inventoryApi } from '../services/inventoryApi';
import { REASONS, expiryText, formatMoney, issueLabel, issueTone, reasonLabel, storageText } from '../utils/inventoryData';
import { MovementRow } from './InventoryScreen';
import ProductImage from '../components/ProductImage';
import { colors as c, fonts as f, themed } from '../constants/theme';
import { t } from '../i18n.js';

/** Chi tiết sản phẩm: tồn kho, hạn dùng, điều kiện bảo quản so với số đo hiện tại, phiếu nhập/xuất và lịch sử. */
export default function ProductScreen({ route, navigation }) {
  const id = route.params?.id;
  const { inventory } = useSmartStore();
  const { isAdmin } = useAuth();
  const [product, setProduct] = useState(null), [moves, setMoves] = useState([]);
  const [error, setError] = useState(null), [loading, setLoading] = useState(false);
  const [type, setType] = useState('out'), [reason, setReason] = useState('sale');
  const [quantity, setQuantity] = useState('1'), [note, setNote] = useState('');
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(null);

  const load = useCallback(async signal => {
    if (!id) return;
    setLoading(true);
    try {
      const [value, history] = await Promise.all([inventoryApi.get(id, signal), inventoryApi.movements({ productId: id, limit: 20 }, signal)]);
      setProduct(value); setMoves(history); setError(null);
    } catch (err) { if (!signal?.aborted) setError(err.message); } finally { if (!signal?.aborted) setLoading(false); }
  }, [id]);
  useEffect(() => { const controller = new AbortController(); void load(controller.signal); return () => controller.abort(); }, [load, inventory.revision]);
  useEffect(() => { setMessage(null); setProduct(null); setMoves([]); }, [id]);

  const pickType = value => { setType(value); setReason(REASONS[value][0]); };
  const submit = async () => {
    const amount = Number(quantity);
    if (!Number.isInteger(amount) || amount < 1) { setMessage(t('Số lượng phải là số nguyên dương.')); return; }
    setBusy(true); setMessage(null);
    try {
      const result = await inventoryApi.move(id, { type, reason, quantity: amount, note: note.trim() });
      setProduct(previous => ({ ...previous, ...result.product }));
      setMessage(t('Đã ghi phiếu: {0} {1} {2}. Còn {3}.', type === 'in' ? '+' : '−', amount, result.product.unit, result.product.quantity));
      setQuantity('1'); setNote('');
      inventory.bump(); void inventory.refresh();
    } catch (err) { setMessage(err.message); } finally { setBusy(false); }
  };
  const remove = () => Alert.alert(t('Xóa sản phẩm?'), t('Sản phẩm bị xóa khỏi kho. Lịch sử nhập/xuất vẫn được giữ lại.'), [
    { text: t('Hủy'), style: 'cancel' },
    { text: t('Xóa'), style: 'destructive', onPress: async () => {
      try { await inventoryApi.remove(id); inventory.bump(); void inventory.refresh(); navigation.navigate('Inventory'); }
      catch (err) { setMessage(err.message); }
    } },
  ]);

  if (!product) return <ScrollView style={styles.page} contentContainerStyle={styles.content}>
    <Message title={error ? t('Không tải được sản phẩm') : t('Đang tải…')} detail={error || undefined} loading={!error} error={!!error} onRetry={error ? () => void load() : undefined} />
  </ScrollView>;

  const env = inventory.summary?.environment;
  return <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView keyboardShouldPersistTaps="handled" style={styles.page} contentContainerStyle={[styles.content, { paddingTop: 12 }]}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={c.text} colors={[c.coral]} />}>
      {product.image ? <ProductImage image={product.image} size={220} radius={24} style={{ width: '100%' }} /> : null}
      <View>
        <Text style={s.pre}>{[product.sku, product.category].filter(Boolean).join(' · ') || t('Sản phẩm')}</Text>
        <Text accessibilityRole="header" style={s.title}>{product.name}</Text>
      </View>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          <Text style={s.qty}>{product.quantity}</Text><Text style={s.unit}>{product.unit}</Text>
        </View>
        {product.issues?.length ? <View style={styles.wrap}>{product.issues.map(issue => <Badge key={issue} label={issueLabel(issue)} tone={issueTone(issue)} />)}</View>
          : <Badge label={t('Bình thường')} tone="green" />}
        <Row label={t('Giá bán')} value={formatMoney(product.price)} />
        <Row label={t('Giá trị tồn')} value={formatMoney(product.price * product.quantity)} />
        <Row label={t('Tồn tối thiểu')} value={`${product.minQuantity} ${product.unit}`} />
        <Row label={t('Hạn sử dụng')} value={product.expiryDate ? `${new Date(product.expiryDate).toLocaleDateString('vi-VN')} · ${expiryText(product.expiryDate)}` : t('Không có hạn dùng')} />
        {product.note ? <Row label={t('Ghi chú')} value={product.note} /> : null}
      </Card>
      <Card>
        <Text style={styles.heading}>{t('Điều kiện bảo quản')}</Text>
        <Row label={t('Yêu cầu')} value={storageText(product.storage)} />
        <Row label={t('Trong cửa hàng (DHT22)')} value={env ? `${env.temperature ?? '--'} °C · ${env.humidity ?? '--'} %` : t('Chưa có số đo mới')} />
        <Text style={styles.body}>{t('Kho so điều kiện bảo quản với số đo DHT22 mới nhất (trong 5 phút) và gửi thông báo khi hàng bị ảnh hưởng.')}</Text>
      </Card>
      {isAdmin ? <Card>
        <Text style={styles.heading}>{t('Phiếu nhập/xuất')}</Text>
        <View style={styles.wrap}>
          <FilterChip title={t('Xuất kho')} selected={type === 'out'} onPress={() => pickType('out')} />
          <FilterChip title={t('Nhập kho')} selected={type === 'in'} onPress={() => pickType('in')} />
        </View>
        <View style={styles.wrap}>{REASONS[type].map(key => <FilterChip key={key} title={reasonLabel(key)} selected={reason === key} onPress={() => setReason(key)} />)}</View>
        <TextInput value={quantity} onChangeText={setQuantity} keyboardType="number-pad" accessibilityLabel={t('Số lượng')} placeholder={t('Số lượng')} placeholderTextColor={c.muted} style={s.input} />
        <TextInput value={note} onChangeText={setNote} maxLength={300} accessibilityLabel={t('Ghi chú (không bắt buộc)')} placeholder={t('Ghi chú (không bắt buộc)')} placeholderTextColor={c.muted} style={s.input} />
        <Button title={busy ? t('Đang lưu…') : type === 'in' ? t('Ghi phiếu nhập') : t('Ghi phiếu xuất')} icon={type === 'in' ? 'stock-in' : 'stock-out'} disabled={busy} onPress={submit} />
        {message ? <Text accessibilityLiveRegion="polite" style={styles.body}>{message}</Text> : null}
      </Card> : null}
      <View style={{ gap: 10 }}>
        <Text style={s.section}>{t('Lịch sử nhập/xuất')}</Text>
        {moves.length ? moves.map(move => <MovementRow key={String(move._id)} move={move} />) : <Text style={styles.body}>{t('Chưa có phiếu nhập/xuất')}</Text>}
      </View>
      {isAdmin ? <View style={{ gap: 10 }}>
        <Button title={t('Sửa sản phẩm')} icon="create" variant="secondary" onPress={() => navigation.navigate('ProductForm', { id })} />
        <Button title={t('Xóa sản phẩm')} icon="trash-outline" variant="danger" onPress={remove} />
      </View> : null}
    </ScrollView>
  </KeyboardAvoidingView>;
}

const s = themed(() => ({
  pre: { fontSize: 14, fontFamily: f.medium, color: c.muted },
  title: { fontSize: 28, lineHeight: 36, fontFamily: f.bold, color: c.text, letterSpacing: -0.8 },
  qty: { fontSize: 44, lineHeight: 50, fontFamily: f.bold, color: c.text, letterSpacing: -1.5, fontVariant: ['tabular-nums'] },
  unit: { fontSize: 18, fontFamily: f.medium, color: c.muted, marginBottom: 6 },
  section: { fontSize: 19, fontFamily: f.bold, color: c.text, letterSpacing: -0.3 },
  input: { borderWidth: 1, borderColor: c.border, borderRadius: 14, paddingHorizontal: 14, minHeight: 48, fontSize: 16, color: c.text, backgroundColor: c.background, fontFamily: f.regular },
}));
