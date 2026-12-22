import { type ComponentType, type Ref, useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import WebViewBase, { type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';

import type { ThemeId } from '@/data/models';

import { HOUSE3D_HTML } from './house3d.generated';

// Kiểu lớp của react-native-webview chưa khớp với kiểu React 19 nên khai báo lại gọn.
type WebViewHandle = { injectJavaScript: (script: string) => void };
const WebView = WebViewBase as unknown as ComponentType<
  WebViewProps & { ref?: Ref<WebViewHandle> }
>;

/** Trạng thái một khung tranh gửi sang cảnh 3D. */
export type SlotState = {
  s: 'hung' | 'pending' | 'next' | 'empty';
  /** Khoá ảnh thu nhỏ, vd "forest/1" (từ level.image). */
  img: string;
};

export type RoomState = {
  label: string;
  locked: boolean;
  lit: boolean;
  current: boolean;
  slots: SlotState[];
};

export type House3DState = {
  focus: ThemeId | null;
  rooms: Partial<Record<ThemeId, RoomState>>;
};

export type House3DMessage =
  | { type: 'ready' }
  | { type: 'room'; id: ThemeId }
  | { type: 'frame'; id: ThemeId; i: number }
  | { type: 'error'; msg: string };

/** "images/themes/forest/1.webp" → "forest/1": khoá ảnh thu nhỏ nhúng trong cảnh 3D. */
export function thumbKey(image: string): string {
  return image.replace('images/themes/', '').replace(/\.[a-z]+$/, '');
}

/**
 * Ngôi nhà 3D (three.js r128) chạy offline trong WebView, D-038.
 * App gửi trạng thái phòng/tranh vào; cảnh gửi lại phòng được chọn và khung tranh được chạm.
 */
export function House3DView({
  state,
  onMessage,
  loadingText,
  errorText,
}: {
  state: House3DState;
  onMessage: (m: House3DMessage) => void;
  loadingText: string;
  errorText: string;
}) {
  const ref = useRef<WebViewHandle>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const push = useCallback((s: House3DState) => {
    ref.current?.injectJavaScript(
      `window.__house && window.__house.set(${JSON.stringify(s)}); true;`,
    );
  }, []);

  useEffect(() => {
    if (ready) push(state);
  }, [ready, state, push]);

  const handle = (e: WebViewMessageEvent) => {
    let m: House3DMessage;
    try {
      m = JSON.parse(e.nativeEvent.data) as House3DMessage;
    } catch {
      return;
    }
    if (m.type === 'ready') setReady(true);
    if (m.type === 'error') setFailed(true);
    onMessage(m);
  };

  return (
    <View style={styles.fill} testID="house-3d-wrap">
      <WebView
        ref={ref}
        testID="house-3d"
        source={{ html: HOUSE3D_HTML }}
        originWhitelist={['*']}
        onMessage={handle}
        javaScriptEnabled
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        setBuiltInZoomControls={false}
        androidLayerType="hardware"
        style={styles.web}
        onError={() => setFailed(true)}
        onRenderProcessGone={() => setFailed(true)}
      />
      {!ready || failed ? (
        <View style={styles.cover} pointerEvents="none">
          <Text style={styles.note}>{failed ? errorText : loadingText}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  web: { flex: 1, backgroundColor: '#16263A' },
  cover: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#16263A',
    padding: 24,
  },
  note: { color: '#C5CFD8', fontSize: 14, textAlign: 'center' },
});
