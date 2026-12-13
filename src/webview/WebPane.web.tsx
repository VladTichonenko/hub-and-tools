import { useEffect, useImperativeHandle, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { canvas, ink, mutedInk } from '../theme';
import { demoPrefix, parseWebUrl } from './navigation';
import type { WebPaneProps } from './WebPane.types';

export function WebPane({ ref, initialUrl, demoOrigin, paymentWindow, onNavigate, onProgress, onReady, onError }: WebPaneProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const history = useRef<string[]>([]);
  const goingBack = useRef(false);
  const requestedUrl = useRef(initialUrl);

  useImperativeHandle(ref, () => ({
    goBack() {
      const win = frame.current?.contentWindow;
      if (!win || history.current.length < 2) return false;
      goingBack.current = true;
      win.history.back();
      return true;
    },
    open(url) {
      if (!frame.current) return;
      onProgress(0);
      requestedUrl.current = url;
      frame.current.src = url;
    },
    retry() {
      if (!frame.current) return;
      if (frame.current.contentDocument) frame.current.contentWindow?.location.reload();
      else frame.current.src = requestedUrl.current;
    },
  }));

  useEffect(() => {
    if (!demoOrigin) {
      onProgress(1);
      onReady();
      return;
    }
    function receive(event: MessageEvent) {
      if (event.origin !== demoOrigin || event.source !== frame.current?.contentWindow) return;
      if (typeof event.data?.url !== 'string') return;
      if (event.data.type === 'hub-webview-link') {
        onNavigate(event.data.url, event.data.popup === true);
      } else if (event.data.type === 'hub-webview-request') {
        const url = parseWebUrl(event.data.url);
        if (url?.origin === demoOrigin && url.pathname.startsWith(demoPrefix)) {
          requestedUrl.current = url.href;
        }
      }
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [demoOrigin, onNavigate, onProgress, onReady]);

  function onLoad() {
    const document = frame.current?.contentDocument;
    if (!document) {
      onError('Не удалось открыть демо-страницу.');
      return;
    }
    const url = document.URL;
    if (url === 'about:blank') return;
    requestedUrl.current = url;
    if (goingBack.current) {
      history.current.pop();
      goingBack.current = false;
    }
    if (history.current.at(-1) !== url) history.current.push(url);
    const status = Number(document.documentElement.dataset.status);
    onProgress(1);
    if (status >= 400) {
      onError(`Сервер ответил ошибкой HTTP ${status}.`);
    } else if (!paymentWindow || !parseWebUrl(url)?.pathname.startsWith(demoPrefix + 'payment-relay/')) {
      onReady();
    }
  }

  if (!demoOrigin) {
    return (
      <View style={styles.fallback}>
        <Text style={styles.help}>Для встроенного просмотра открой приложение на Android или iOS.</Text>
        <a href={initialUrl} target="_blank" rel="noopener noreferrer" style={styles.external}>
          Открыть сайт в новой вкладке
        </a>
      </View>
    );
  }

  return (
    <iframe
      ref={frame}
      src={initialUrl}
      title="WebView demo"
      sandbox="allow-forms allow-scripts allow-same-origin"
      onLoad={onLoad}
      onError={() => onError('Не удалось открыть демо-страницу.')}
      style={styles.frame}
    />
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, width: '100%', borderWidth: 0, backgroundColor: canvas },
  fallback: { flex: 1, padding: 24, gap: 12 },
  help: { color: mutedInk, fontSize: 15 },
  external: { color: ink, textDecorationLine: 'underline' },
});
