import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { useAuth } from '../hooks/AuthContext';
import { API_URL, CONFIG_ERROR } from '../constants/config';
import { LinearGradient } from 'expo-linear-gradient';
import Icon from '../components/Icon';
import Logo from '../components/Logo';
import { Button, Card, styles } from '../components/Common';
import { colors as c, fonts as f, iridescent, radius, themed } from '../constants/theme';
import { t } from '../i18n.js';

const ls = themed(() => ({ input: { borderWidth: 1, borderColor: c.border, borderRadius: radius.sm, paddingHorizontal: 14, minHeight: 48, fontSize: 16, color: c.text, backgroundColor: c.background, fontFamily: f.regular } }));

export default function LoginScreen() {
  const { login, notice } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const submit = async () => {
    if (!username.trim() || !password) { setError(t('Nhập tên đăng nhập và mật khẩu.')); return; }
    setBusy(true); setError(null);
    try { await login(username, password); }
    catch (err) { setError(err.message); setPassword(''); }
    finally { setBusy(false); }
  };
  const message = CONFIG_ERROR || error || notice;
  return <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={[styles.content, { flexGrow: 1, justifyContent: 'center' }]} keyboardShouldPersistTaps="handled">
      <LinearGradient colors={iridescent} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 28, padding: 22, minHeight: 170, justifyContent: 'space-between', overflow: 'hidden' }}>
        <LinearGradient pointerEvents="none" colors={c.sheen} start={{ x: 0, y: 0 }} end={{ x: 0.3, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Logo size={34} /><Text style={[styles.value, { fontFamily: f.semibold, fontSize: 16 }]}>SmartStore</Text>
        </View>
        <View style={{ gap: 4 }}>
          <Text style={[styles.title, { fontSize: 30, lineHeight: 36 }]}>{t('Chào mừng trở lại')}</Text>
          <Text style={[styles.body, { color: c.textSoft }]}>{t('Đăng nhập để xem tình trạng cửa hàng của bạn.')}</Text>
        </View>
      </LinearGradient>
      <Card>
        <Text style={styles.value}>{t('Tên đăng nhập')}</Text>
        <TextInput style={ls.input} value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false}
          autoComplete="username" textContentType="username" returnKeyType="next" editable={!busy} accessibilityLabel={t('Tên đăng nhập')} />
        <Text style={styles.value}>{t('Mật khẩu')}</Text>
        <TextInput style={ls.input} value={password} onChangeText={setPassword} secureTextEntry autoComplete="password"
          textContentType="password" returnKeyType="go" onSubmitEditing={submit} editable={!busy} accessibilityLabel={t('Mật khẩu')} />
        {message ? <Text accessibilityLiveRegion="polite" style={{ color: CONFIG_ERROR || error ? c.red : c.amber, lineHeight: 21 }}>{message}</Text> : null}
        <Button title={busy ? t('Đang đăng nhập…') : t('Đăng nhập')} icon="log-in-outline" disabled={busy || !!CONFIG_ERROR} onPress={submit} />
      </Card>
      <Text style={[styles.photoBody, { textAlign: 'center', fontSize: 12 }]}>Backend: {API_URL || t('chưa cấu hình')}</Text>
    </ScrollView>
  </KeyboardAvoidingView>;
}
