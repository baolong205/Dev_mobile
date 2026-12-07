import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, TextInput, View } from 'react-native';
import Icon from '../components/Icon';
import ProductImage from '../components/ProductImage';
import HomeTabs from '../components/HomeTabs';
import { Badge, Button, FilterChip, Message, styles } from '../components/Common';
import { useSmartStore } from '../hooks/SmartStoreContext';
import { useAuth } from '../hooks/AuthContext';
import { inventoryApi } from '../services/inventoryApi';
import { FILTERS, expiryText, formatMoney, issueLabel, issueTone, reasonLabel } from '../utils/inventoryData';
import { colors as c, fonts as f, shadow, themed } from '../constants/theme';
import { t } from '../i18n.js';

const time = value => new Date(value).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });

/** Kho hàng: tóm tắt, tìm kiếm + lọc sản phẩm, và sổ nhập/xuất. */
export default function InventoryScreen({ route, navigation }) {
  const { inventory } = useSmartStore();
  const { isAdmin } = useAuth();
  const [view, setView] = useState('products');
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [rows, setRows] = useState(null), [moves, setMoves] = useState(null);
  const [error, setError] = useState(null), [loading, setLoading] = useState(false);

  // Menu bên / thông báo mở thẳng một bộ lọc hoặc sổ nhập/xuất.
  useEffect(() => {
    const { filter: wanted, view: wantedView } = route.params || {};
    if (FILTERS.some(([key]) => key === wanted)) setFilter(wanted);
    if (wantedView === 'movements' || wantedView === 'products') setView(wantedView);
  }, [route.params?.filter, route.params?.view]);
  // Giữ tham số khớp với lựa chọn trên màn để menu bên tô đúng dòng.
  useEffect(() => { navigation.setParams({ filter, view }); }, [filter, view, navigation]);

  const load = useCallback(async signal => {
    setLoading(true);
    try {
      if (view === 'products') setRows((await inventoryApi.list({ filter, q: q.trim() || undefined }, signal)).data);
      else setMoves(await inventoryApi.movements({ limit: 50 }, signal));
      setError(null);
    } catch (err) { if (!signal?.aborted) setError(err.message); } finally { if (!signal?.aborted) setLoading(false); }
  }, [view, filter, q]);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => void load(controller.signal), q ? 300 : 0); // chờ gõ xong mới tìm
    return () => { clearTimeout(timer); controller.abort(); };
  }, [load, inventory.revision, q]);

  const summary = inventory.summary;
  const header = <View style={{ gap: 14 }}>
    <View>
      <Text style={s.pre}>{t('Quản lý kho')}</Text>
      <Text accessibilityRole="header" style={s.title}>{t('Kho hàng')}</Text>
    </View>
    <View style={s.tiles}>
      <Tile label={t('Sản phẩm')} value={summary ? String(summary.total) : '--'} detail={summary ? t('{0} đơn vị · {1}', summary.units, formatMoney(summary.value)) : ''} />
      <Tile label={t('Sắp hết hàng')} value={summary ? String(summary.low) : '--'} tone={summary?.low ? 'amber' : null} onPress={() => { setView('products'); setFilter('low'); }} />
      <Tile label={t('Hạn sử dụng')} value={summary ? String(summary.expiring) : '--'} tone={summary?.expiring ? 'amber' : null} onPress={() => { setView('products'); setFilter('expiring'); }} />
      <Tile label={t('Bảo quản')} value={summary ? String(summary.risk) : '--'} tone={summary?.risk ? 'red' : null}
        detail={summary?.environment ? `${summary.environment.temperature ?? '--'} °C · ${summary.environment.humidity ?? '--'} %` : t('Chưa có số đo mới')}
        onPress={() => { setView('products'); setFilter('risk'); }} />
    </View>
    <HomeTabs items={[{ key: 'products', label: t('Sản phẩm') }, { key: 'movements', label: t('Nhập/Xuất') }]} value={view} onChange={setView} />
    {view === 'products' ? <>
      <View style={s.search}>
        <Icon name="search" size={18} color={c.muted} />
        <TextInput value={q} onChangeText={setQ} placeholder={t('Tìm theo tên, mã, nhóm hàng')} placeholderTextColor={c.muted}
          style={s.searchInput} accessibilityLabel={t('Tìm sản phẩm')} autoCorrect={false} returnKeyType="search" />
      </View>
      <View style={styles.wrap}>{FILTERS.map(([key, label]) => <FilterChip key={key} title={t(label)} selected={filter === key} onPress={() => setFilter(key)} />)}</View>
      {isAdmin ? <Button title={t('Thêm sản phẩm')} icon="add" onPress={() => navigation.navigate('ProductForm', { id: undefined })} /> : null}
    </> : null}
    {error ? <Message title={t('Chưa tải được kho hàng')} detail={error} error onRetry={() => void load()} /> : null}
  </View>;

  const empty = loading ? null : <Message title={view === 'products' ? (filter === 'all' && !q ? t('Kho chưa có sản phẩm') : t('Không có sản phẩm phù hợp')) : t('Chưa có phiếu nhập/xuất')}
    detail={view === 'products' && filter === 'all' && !q && isAdmin ? t('Bấm "Thêm sản phẩm" để tạo sản phẩm đầu tiên.') : undefined} />;

  return <FlatList style={styles.page} contentContainerStyle={[styles.content, { gap: 12, paddingTop: 12 }]}
    data={view === 'products' ? rows || [] : moves || []} keyExtractor={item => String(item._id)} ListHeaderComponent={header} ListEmptyComponent={empty}
    refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { void inventory.refresh(); void load(); }} tintColor={c.text} colors={[c.coral]} />}
    renderItem={({ item }) => view === 'products'
      ? <ProductRow product={item} onPress={() => navigation.navigate('Product', { id: String(item._id) })} />
      : <MovementRow move={item} onPress={() => navigation.navigate('Product', { id: String(item.productId) })} />} />;
}

function Tile({ label, value, detail, tone, onPress }) {
  const ink = tone === 'red' ? c.red : tone === 'amber' ? c.amber : c.text;
  return <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined}
    style={({ pressed }) => [s.tile, tone && { backgroundColor: tone === 'red' ? c.redSoft : c.amberSoft }, { opacity: pressed ? 0.75 : 1 }]}>
    <Text style={s.tileLabel} numberOfLines={1}>{label}</Text>
    <Text style={[s.tileValue, { color: ink }]}>{value}</Text>
    {detail ? <Text style={s.tileDetail} numberOfLines={1}>{detail}</Text> : null}
  </Pressable>;
}

export function ProductRow({ product, onPress }) {
  const sub = [product.sku, product.category].filter(Boolean).join(' · ');
  const danger = product.issues?.some(i => issueTone(i) === 'red');
  return <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.row, { opacity: pressed ? 0.8 : 1 }]}>
    <View>
      <ProductImage image={product.image} size={58} radius={16}
        tone={product.issues?.length ? (danger ? c.redSoft : c.amberSoft) : undefined} iconColor={danger ? c.red : product.issues?.length ? c.amber : c.coral} />
      {product.issues?.length ? <View style={[s.flag, { backgroundColor: danger ? c.red : c.amber }]} /> : null}
    </View>
    <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
      <Text style={s.rowTitle} numberOfLines={1}>{product.name}</Text>
      {sub ? <Text style={s.rowSub} numberOfLines={1}>{sub}</Text> : null}
      {product.expiryDate ? <Text style={s.rowSub} numberOfLines={1}>{expiryText(product.expiryDate)}</Text> : null}
      {product.issues?.length ? <View style={styles.wrap}>{product.issues.map(issue => <Badge key={issue} label={issueLabel(issue)} tone={issueTone(issue)} />)}</View> : null}
    </View>
    <View style={{ alignItems: 'flex-end' }}>
      <Text style={s.qty}>{product.quantity}</Text>
      <Text style={s.rowSub}>{product.unit}</Text>
    </View>
  </Pressable>;
}

export function MovementRow({ move, onPress }) {
  const incoming = move.type === 'in';
  return <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.row, { opacity: pressed ? 0.8 : 1 }]}>
    <View style={[s.rowIcon, { backgroundColor: incoming ? c.greenSoft : c.redSoft }]}>
      <Icon name={incoming ? 'stock-in' : 'stock-out'} size={20} color={incoming ? c.green : c.red} />
    </View>
    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
      <Text style={s.rowTitle} numberOfLines={1}>{move.productName}</Text>
      <Text style={s.rowSub} numberOfLines={1}>{reasonLabel(move.reason)} · {time(move.createdAt)}{move.user ? ` · ${move.user}` : ''}</Text>
      {move.note ? <Text style={s.rowSub} numberOfLines={2}>{move.note}</Text> : null}
    </View>
    <View style={{ alignItems: 'flex-end' }}>
      <Text style={[s.qty, { color: incoming ? c.green : c.red }]}>{incoming ? '+' : '−'}{move.quantity}</Text>
      <Text style={s.rowSub}>{t('Còn {0}', move.balance)}</Text>
    </View>
  </Pressable>;
}

const s = themed(() => ({
  pre: { fontSize: 14, fontFamily: f.medium, color: c.muted },
  title: { fontSize: 32, lineHeight: 40, fontFamily: f.bold, color: c.text, letterSpacing: -1 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexGrow: 1, flexBasis: '45%', backgroundColor: c.card, borderRadius: 20, padding: 14, gap: 2, ...shadow, shadowOpacity: shadow.shadowOpacity * 0.6 },
  tileLabel: { fontSize: 13, fontFamily: f.medium, color: c.muted },
  tileValue: { fontSize: 28, lineHeight: 34, fontFamily: f.bold, letterSpacing: -0.6 },
  tileDetail: { fontSize: 12, fontFamily: f.regular, color: c.muted },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.card, borderRadius: 16, paddingHorizontal: 14, borderWidth: 1, borderColor: c.border },
  searchInput: { flex: 1, minHeight: 46, fontSize: 15, fontFamily: f.regular, color: c.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.card, borderRadius: 20, padding: 14 },
  rowIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: c.coralSoft, alignItems: 'center', justifyContent: 'center' },
  flag: { position: 'absolute', top: -3, right: -3, width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: c.card },
  rowTitle: { fontSize: 16, fontFamily: f.semibold, color: c.text },
  rowSub: { fontSize: 12, fontFamily: f.regular, color: c.muted },
  qty: { fontSize: 22, fontFamily: f.bold, color: c.text, fontVariant: ['tabular-nums'] },
}));
