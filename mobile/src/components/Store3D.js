import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import { GLView } from 'expo-gl';
import * as THREE from 'three';
import { Card, styles } from './Common';
import { createStoreScene } from '../three/storeScene';
import { ledToggleCommand } from '../utils/ledState';
import { useAuth } from '../hooks/AuthContext';
import { colors as c, fonts as f, themed } from '../constants/theme';
import { t } from '../i18n.js';

/**
 * Expo Go cũ gắn context WebGL 2 thật (gl.supportsWebGL2) vào lớp WebGLRenderingContext, nên three ≥ r163
 * tưởng là WebGL 1 và từ chối. Chỉ khi máy xác nhận có WebGL 2, tạm che lớp đó trong lúc three kiểm tra
 * (chỉ kiểm tra lúc khởi tạo), rồi trả lại ngay. Máy chỉ có WebGL 1 vẫn báo lỗi như bình thường.
 */
function createRenderer(canvas, gl) {
  const options = { canvas, context: gl, antialias: true, alpha: true };
  const original = globalThis.WebGLRenderingContext;
  if (!gl.supportsWebGL2 || typeof original !== 'function' || !(gl instanceof original)) return new THREE.WebGLRenderer(options);
  globalThis.WebGLRenderingContext = function WebGL1Placeholder() {};
  try { return new THREE.WebGLRenderer(options); } finally { globalThis.WebGLRenderingContext = original; }
}

/** Mô hình cửa hàng 3D: kéo để xoay, chạm bóng đèn để bật/tắt; dùng cùng cảnh với trang web. */
export default function Store3D({ state }) {
  const { reading, ledState, controlReady, commandPending, sendLedCommand } = state;
  const { isAdmin } = useAuth();
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState(null);
  const store = useRef(null), size = useRef({ width: 1, height: 1 }), frame = useRef(null);
  const responderMoved = useRef(0), lastDelta = useRef({ x: 0, y: 0 });

  // Đẩy trạng thái thật vào mô hình mỗi khi dữ liệu đổi.
  const online = Boolean(controlReady && ledState);
  useEffect(() => {
    store.current?.update({ ledGreen: ledState?.ledGreen === true, ledRed: ledState?.ledRed === true,
      motion: reading?.motion === true, temperature: reading?.temperature, humidity: reading?.humidity, online });
  }, [ledState, reading, online]);

  // Giữ hàm mới nhất cho PanResponder (được tạo một lần).
  const latest = useRef({});
  latest.current = { ledState, canControl: isAdmin && controlReady && !commandPending, isAdmin, controlReady, sendLedCommand };

  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { responderMoved.current = 0; lastDelta.current = { x: 0, y: 0 }; },
    onPanResponderMove: (_e, g) => {
      const dx = g.dx - lastDelta.current.x, dy = g.dy - lastDelta.current.y;
      lastDelta.current = { x: g.dx, y: g.dy }; responderMoved.current += Math.abs(dx) + Math.abs(dy);
      store.current?.rotate(dx, dy);
    },
    onPanResponderRelease: e => {
      if (responderMoved.current > 8 || !store.current) return;
      const { locationX, locationY } = e.nativeEvent;
      const key = store.current.pick(locationX, locationY, size.current.width, size.current.height);
      if (!key) return;
      const l = latest.current;
      if (!l.canControl) {
        setMessage(!l.isAdmin ? t('Chỉ tài khoản admin được bật/tắt đèn.') : !l.controlReady ? t('Chưa có trạng thái mới từ ESP32; tạm khóa điều khiển.') : t('Đang chờ ESP32 xác nhận lệnh trước.'));
        return;
      }
      setMessage(null);
      l.sendLedCommand(ledToggleCommand(l.ledState, key, !(l.ledState?.[key] === true)));
    },
  }), []);

  useEffect(() => () => { cancelAnimationFrame(frame.current); store.current?.dispose(); store.current = null; }, []);

  // Ghi lỗi thật ra log Metro và hiện trên thẻ để biết vì sao máy này không vẽ được.
  function report(error) {
    const text = error?.message || String(error);
    console.warn('[Store3D] Không vẽ được mô hình 3D:', text);
    setFailed(text);
  }
  function onContextCreate(gl) {
    console.log('[Store3D] GL context', { webgl2: gl.supportsWebGL2, width: gl.drawingBufferWidth, height: gl.drawingBufferHeight });
    try {
      const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
      // three cần một "canvas" tối thiểu; expo-gl chỉ cung cấp context.
      const canvas = { width, height, style: {}, clientWidth: width, clientHeight: height,
        addEventListener() {}, removeEventListener() {}, getContext: () => gl };
      const renderer = createRenderer(canvas, gl);
      renderer.setPixelRatio(1); renderer.setSize(width, height, false); renderer.setClearColor(0x000000, 0);
      const scene = createStoreScene();
      scene.resize(width, height);
      store.current = scene;
      scene.update({ ledGreen: ledState?.ledGreen === true, ledRed: ledState?.ledRed === true,
        motion: reading?.motion === true, temperature: reading?.temperature, humidity: reading?.humidity, online });
      let last = Date.now();
      const loop = () => {
        const now = Date.now(); scene.tick(now - last); last = now;
        try { renderer.render(scene.scene, scene.camera); gl.endFrameEXP(); }
        catch (error) { report(error); return; }
        frame.current = requestAnimationFrame(loop);
      };
      loop();
    } catch (error) { report(error); }
  }

  return <Card>
    <Text style={styles.heading}>{t('Cửa hàng 3D')}</Text>
    {failed ? <View style={{ gap: 4 }}>
      <Text style={styles.body}>{t('Thiết bị này không hiển thị được mô hình 3D. Các điều khiển đèn bên dưới vẫn dùng bình thường.')}</Text>
      <Text selectable style={[styles.body, { fontSize: 12 }]}>{t('Chi tiết lỗi:')} {String(failed)}</Text>
    </View>
      : <View style={s.stage} onLayout={e => { size.current = e.nativeEvent.layout; }} {...responder.panHandlers}
        accessibilityLabel={t('Mô hình 3D cửa hàng: đèn xanh, đèn đỏ, cảm biến chuyển động, nhiệt kế và màn hình nhiệt độ, độ ẩm')}>
        <GLView style={StyleSheet.absoluteFill} onContextCreate={onContextCreate} />
      </View>}
    <Text style={[s.hint, message && { color: c.amber }]}>{message || (!online ? t('Chưa có dữ liệu mới từ ESP32: mô hình đang hiển thị đèn tắt.') : t('Kéo để xoay · Chạm vào bóng đèn để bật/tắt.'))}</Text>
  </Card>;
}
const s = themed(() => ({
  stage: { height: 280, borderRadius: 18, overflow: 'hidden', backgroundColor: c.sunken },
  hint: { fontSize: 13, lineHeight: 19, fontFamily: f.regular, color: c.muted },
}));
