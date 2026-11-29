import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import { GLView } from 'expo-gl';
import * as THREE from 'three';
import { Card, styles } from './Common';
import { createStoreScene } from '../three/storeScene';
import { ledToggleCommand } from '../utils/ledState';
import { useAuth } from '../hooks/AuthContext';
import { colors as c, fonts as f } from '../constants/theme';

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
      motion: reading?.motion === true, temperature: reading?.temperature, online });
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
        setMessage(!l.isAdmin ? 'Chỉ tài khoản admin được bật/tắt đèn.' : !l.controlReady ? 'Chưa có trạng thái mới từ ESP32; tạm khóa điều khiển.' : 'Đang chờ ESP32 xác nhận lệnh trước.');
        return;
      }
      setMessage(null);
      l.sendLedCommand(ledToggleCommand(l.ledState, key, !(l.ledState?.[key] === true)));
    },
  }), []);

  useEffect(() => () => { cancelAnimationFrame(frame.current); store.current?.dispose(); store.current = null; }, []);

  function onContextCreate(gl) {
    try {
      const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
      // three cần một "canvas" tối thiểu; expo-gl chỉ cung cấp context.
      const canvas = { width, height, style: {}, clientWidth: width, clientHeight: height,
        addEventListener() {}, removeEventListener() {}, getContext: () => gl };
      const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true });
      renderer.setPixelRatio(1); renderer.setSize(width, height, false); renderer.setClearColor(0x000000, 0);
      const scene = createStoreScene();
      scene.resize(width, height);
      store.current = scene;
      scene.update({ ledGreen: ledState?.ledGreen === true, ledRed: ledState?.ledRed === true,
        motion: reading?.motion === true, temperature: reading?.temperature, online });
      let last = Date.now();
      const loop = () => {
        frame.current = requestAnimationFrame(loop);
        const now = Date.now(); scene.tick(now - last); last = now;
        renderer.render(scene.scene, scene.camera); gl.endFrameEXP();
      };
      loop();
    } catch { setFailed(true); }
  }

  return <Card>
    <Text style={styles.heading}>Cửa hàng 3D</Text>
    {failed ? <Text style={styles.body}>Thiết bị này không hiển thị được mô hình 3D. Các điều khiển đèn bên dưới vẫn dùng bình thường.</Text>
      : <View style={s.stage} onLayout={e => { size.current = e.nativeEvent.layout; }} {...responder.panHandlers}
        accessibilityLabel="Mô hình 3D cửa hàng: đèn xanh, đèn đỏ, cảm biến chuyển động và nhiệt kế">
        <GLView style={StyleSheet.absoluteFill} onContextCreate={onContextCreate} />
      </View>}
    <Text style={[s.hint, message && { color: c.amber }]}>{message || (!online ? 'Chưa có dữ liệu mới từ ESP32: mô hình đang hiển thị đèn tắt.' : 'Kéo để xoay · Chạm vào bóng đèn để bật/tắt.')}</Text>
  </Card>;
}
const s = StyleSheet.create({
  stage: { height: 280, borderRadius: 18, overflow: 'hidden', backgroundColor: '#EEF1F6' },
  hint: { fontSize: 13, lineHeight: 19, fontFamily: f.regular, color: c.muted },
});
