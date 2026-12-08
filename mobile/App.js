import React, { useEffect, useRef, useState } from 'react';
import { DefaultTheme, NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { SmartStoreProvider } from './src/hooks/SmartStoreContext';
import DashboardScreen from './src/screens/DashboardScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import StatsScreen from './src/screens/StatsScreen';
import StoreScreen from './src/screens/StoreScreen';
import SensorDetailScreen from './src/screens/SensorDetailScreen';
import BottomTabBar from './src/components/BottomTabBar';
import AlertScreen from './src/screens/AlertScreen';
import InventoryScreen from './src/screens/InventoryScreen';
import ProductScreen from './src/screens/ProductScreen';
import ProductFormScreen from './src/screens/ProductFormScreen';
import AlertNotice from './src/components/AlertNotice';
import { colors as c } from './src/constants/theme';
import { AuthProvider, useAuth } from './src/hooks/AuthContext';
import LoginScreen from './src/screens/LoginScreen';
import { ActivityIndicator, Platform, View } from 'react-native';
import AppBackground from './src/components/AppBackground';
import { onNotificationOpened } from './src/services/notifications';
import { useFonts } from 'expo-font';
import { BeVietnamPro_300Light } from '@expo-google-fonts/be-vietnam-pro/300Light';
import { BeVietnamPro_400Regular } from '@expo-google-fonts/be-vietnam-pro/400Regular';
import { BeVietnamPro_500Medium } from '@expo-google-fonts/be-vietnam-pro/500Medium';
import { BeVietnamPro_600SemiBold } from '@expo-google-fonts/be-vietnam-pro/600SemiBold';
import { BeVietnamPro_700Bold } from '@expo-google-fonts/be-vietnam-pro/700Bold';
import { t } from './src/i18n.js';
import { PreferencesProvider, usePreferences } from './src/hooks/PreferencesContext';
import TopBar from './src/components/TopBar';
import SideMenu from './src/components/SideMenu';
const SCREENS = ['Dashboard', 'Store', 'Stats', 'Inventory', 'Alerts', 'Settings'];
// Tên màn cũ trong thông báo đẩy của backend → màn mới (Lịch sử + Biểu đồ đã gộp vào Thống kê).
const LEGACY = { History: ['Stats', { view: 'history' }], Charts: ['Stats', { view: 'charts' }] };
const Tabs = createBottomTabNavigator();
const navigationRef = createNavigationContainerRef();
export default function App() {
  const [fontsLoaded, fontError] = useFonts({ BeVietnamPro_300Light, BeVietnamPro_400Regular, BeVietnamPro_500Medium, BeVietnamPro_600SemiBold, BeVietnamPro_700Bold });
  // Lỗi tải font: vẫn chạy với font hệ thống thay vì kẹt ở màn hình chờ.
  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: c.background }} />;
  return <SafeAreaProvider><PreferencesProvider><ThemedStatusBar /><AppBackground><AuthProvider><AuthGate /></AuthProvider></AppBackground></PreferencesProvider></SafeAreaProvider>;
}
function ThemedStatusBar() {
  usePreferences();
  return <StatusBar style={c.statusBar} />;
}
function AuthGate() {
  const { user, restoring } = useAuth();
  const { epoch } = usePreferences();
  if (restoring) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={c.primary} /></View>;
  if (!user) return <SafeAreaView style={{ flex: 1 }}><LoginScreen key={epoch} /></SafeAreaView>;
  // Chỉ mở socket/REST sau khi đã có token.
  return <MainApp key={user.id} />;
}
function MainApp() {
  const { epoch } = usePreferences();
  // Giữ vị trí màn hình khi đổi bộ màu/ngôn ngữ (giao diện dựng lại với key mới).
  const navState = useRef(undefined);
  const [route, setRoute] = useState({ name: 'Dashboard', params: undefined, canGoBack: false });
  const [menuOpen, setMenuOpen] = useState(false);
  const sync = () => {
    const current = navigationRef.getCurrentRoute();
    if (current) setRoute({ name: current.name, params: current.params, canGoBack: current.name !== 'Dashboard' && navigationRef.canGoBack() });
  };
  const navigate = (screen, params) => { if (navigationRef.isReady()) navigationRef.navigate(screen, params); };
  // Chạm thông báo hệ thống => mở đúng màn hình (data.screen do backend gửi).
  useEffect(() => onNotificationOpened(data => {
    // Thông báo kho: mở đúng sản phẩm hoặc đúng bộ lọc (bảo quản, hạn dùng…).
    const [screen, params] = data?.screen === 'Inventory' && data.productId ? ['Product', { id: String(data.productId) }]
      : data?.screen === 'Inventory' ? ['Inventory', { filter: data.filter || 'all', view: 'products' }]
      : LEGACY[data?.screen] || [SCREENS.includes(data?.screen) ? data.screen : 'Alerts'];
    const go = () => (navigationRef.isReady() ? navigationRef.navigate(screen, params) : setTimeout(go, 200));
    go();
  }), []);
  return <SmartStoreProvider>
    <SafeAreaView key={epoch} edges={['top', 'left', 'right']} style={{ flex: 1 }}>
      {/* Màn chi tiết cảm biến dùng toàn màn hình với nút quay lại riêng. */}
      {route.name !== 'SensorDetail' ? <TopBar routeName={route.name} canGoBack={route.canGoBack} onBack={() => navigationRef.goBack()}
        onMenu={() => setMenuOpen(true)} onNavigate={navigate} /> : null}
      <NavigationContainer ref={navigationRef} initialState={navState.current} onReady={sync}
        onStateChange={value => { navState.current = value; sync(); }}
        // Trên web các tab không hiện vẫn nằm chồng bên dưới: nền tab phải đục, không trong suốt như trên điện thoại.
        theme={{ ...DefaultTheme, colors: { ...DefaultTheme.colors, primary: c.primary, background: 'transparent', card: c.card, text: c.text, border: c.border } }}><Tabs.Navigator backBehavior="history" tabBar={props => <BottomTabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: Platform.OS === 'web' ? c.background : 'transparent' } }}>
        {/* 4 tab hiện trên thanh dưới; Cài đặt (mở từ thanh trên/menu) và Chi tiết cảm biến là màn ẩn. */}
        <Tabs.Screen name="Dashboard" component={DashboardScreen} options={{ title: t('Trang chủ') }} />
        <Tabs.Screen name="Store" component={StoreScreen} options={{ title: t('Cửa hàng') }} />
        <Tabs.Screen name="Stats" component={StatsScreen} options={{ title: t('Thống kê') }} />
        <Tabs.Screen name="Inventory" component={InventoryScreen} options={{ title: t('Kho') }} />
        <Tabs.Screen name="Alerts" component={AlertScreen} options={{ title: t('Cảnh báo') }} />
        <Tabs.Screen name="Settings" component={SettingsScreen} options={{ title: t('Cài đặt') }} />
        <Tabs.Screen name="SensorDetail" component={SensorDetailScreen} options={{ title: t('Chi tiết') }} />
        <Tabs.Screen name="Product" component={ProductScreen} options={{ title: t('Sản phẩm') }} />
        <Tabs.Screen name="ProductForm" component={ProductFormScreen} options={{ title: t('Sản phẩm') }} />
      </Tabs.Navigator></NavigationContainer>
      <SideMenu open={menuOpen} onClose={() => setMenuOpen(false)} onNavigate={navigate} current={route} />
      <AlertNotice onOpen={notice => {
        if (!navigationRef.isReady()) return false;
        navigationRef.navigate(['motion', 'deviceOffline'].includes(notice?.type) ? 'Dashboard' : 'Alerts'); return true;
      }} />
    </SafeAreaView>
  </SmartStoreProvider>;
}
