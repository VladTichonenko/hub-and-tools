import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { canvas } from '../theme';
import type { NativePopupEvent, PaymentRecovery, WebPaneProps } from './WebPane.types';

const readyMessage = 'hub:payment-ready:';
const waitingMessage = 'hub:payment-redirect:';

function paymentReadinessScript(probeId: number) {
  return String.raw`
    (() => {
      const deadline = Date.now() + 18000;
      const redirectMessage = /пожалуйста[\s,]+подождите|перенаправляем\s+вас|please\s+wait|waiting\s+for\s+(?:a\s+)?(?:payment\s+)?redirect|redirecting(?:\s+you)?/i;
      let reportedRedirect = false;

      function check() {
        const body = document.body;
        const text = body ? body.innerText.trim() : '';
        const hasContent = body && (text || body.querySelector('iframe, img, svg, canvas, video'));
        const hasControls = body && Array.from(
          body.querySelectorAll('iframe, form, a[href], button, input:not([type=hidden]), select, textarea')
        ).some((element) => {
          const bounds = element.getBoundingClientRect();
          return bounds.width > 0 && bounds.height > 0;
        });
        const redirecting = !hasControls && text.length < 380 && redirectMessage.test(text);
        const bridge = window.ReactNativeWebView;
        if (bridge) {
          if (redirecting && !reportedRedirect) {
            bridge.postMessage(${JSON.stringify(waitingMessage + probeId)});
            reportedRedirect = true;
          } else if (!redirecting && (hasContent || hasControls)) {
            bridge.postMessage(${JSON.stringify(readyMessage + probeId)});
            return;
          }
        }
        if (Date.now() < deadline) setTimeout(check, 120);
      }

      requestAnimationFrame(check);
    })();
    true;
  `;
}

export function WebPane({
  ref, initialUrl, paymentWindow, nativeNavigation, getDestinationKind, onNavigate, onNativePopupEvent, onProgress, onReady, onError,
}: WebPaneProps) {
  const view = useRef<WebView<object>>(null);
  const canGoBack = useRef(false);
  const goingBack = useRef(false);
  const currentUrl = useRef(initialUrl);
  const loadError = useRef<{ url: string; message: string; recovery?: PaymentRecovery } | null>(null);
  const rendererFailed = useRef(false);
  const readinessProbe = useRef<{ id: number; url: string; fallback: ReturnType<typeof setTimeout> } | null>(null);
  const nextProbe = useRef(0);
  const [source, setSource] = useState({ uri: initialUrl });
  const [instance, setInstance] = useState(0);
  const isPage = (url: string) => getDestinationKind(url) === 'page';
  const isExternalScheme = (url: string) => !/^https?:/i.test(url) && getDestinationKind(url) === 'external';

  useEffect(() => () => clearTimeout(readinessProbe.current?.fallback), []);

  function clearReadinessProbe() {
    clearTimeout(readinessProbe.current?.fallback);
    readinessProbe.current = null;
  }

  useImperativeHandle(ref, () => ({
    goBack() {
      if (!canGoBack.current || !view.current) return false;
      goingBack.current = true;
      view.current.goBack();
      return true;
    },
    hasPage() {
      return isPage(currentUrl.current);
    },
    open(url) {
      goingBack.current = false;
      if (source.uri !== url) {
        setSource({ uri: url });
      } else if (currentUrl.current !== url) {
        // A repeated fallback may match the source prop while browser history shows another page.
        view.current?.injectJavaScript(`window.location.assign(${JSON.stringify(url)}); true;`);
      }
    },
    retry() {
      goingBack.current = false;
      loadError.current = null;
      clearReadinessProbe();
      if (rendererFailed.current) {
        rendererFailed.current = false;
        canGoBack.current = false;
        setSource({ uri: currentUrl.current });
        setInstance((value) => value + 1);
      } else {
        view.current?.reload();
      }
    },
  }));

  function onRendererFailure() {
    clearReadinessProbe();
    rendererFailed.current = true;
    canGoBack.current = false;
    if (nativeNavigation?.nativePopupId) {
      onError('Платёжное окно перестало отвечать. Вернитесь на страницу сервиса и проверьте состояние операции.', 'close-payment');
    } else {
      onError('Веб-страница перестала отвечать.');
    }
  }

  function rememberError(url: string, message: string, recovery?: PaymentRecovery) {
    clearReadinessProbe();
    loadError.current = { url, message, recovery };
    onError(message, recovery);
  }

  return (
    <WebView<object>
      key={instance}
      ref={view}
      source={nativeNavigation?.nativePopupId && source.uri === initialUrl ? undefined : source}
      nativeConfig={nativeNavigation ? { props: nativeNavigation } : undefined}
      style={{ flex: 1, backgroundColor: canvas }}
      // Let the navigation handler decide whether the URL stays here or is handed off.
      originWhitelist={['*']}
      mixedContentMode="never"
      allowFileAccess={false}
      // Gateway links requesting another tab continue in the existing Android payment window.
      setSupportMultipleWindows={!paymentWindow}
      javaScriptCanOpenWindowsAutomatically={false}
      thirdPartyCookiesEnabled
      sharedCookiesEnabled
      allowsInlineMediaPlayback
      allowsLinkPreview={false}
      autoManageStatusBarEnabled={false}
      onShouldStartLoadWithRequest={({ url, isTopFrame }) => {
        if (url === 'about:blank') return true;
        if (isTopFrame === false) return isPage(url);
        if (goingBack.current) return isPage(url) || isExternalScheme(url);
        return onNavigate(url, false);
      }}
      onOpenWindow={({ nativeEvent }) => {
        const event: typeof nativeEvent & NativePopupEvent = nativeEvent;
        if (event.nativePopupId || event.closedPopupId || event.blockedNavigation) {
          onNativePopupEvent(event);
        } else if (event.targetUrl && event.targetUrl !== 'about:blank') {
          onNavigate(event.targetUrl, true);
        }
      }}
      onNavigationStateChange={(state) => { canGoBack.current = state.canGoBack; }}
      onLoadStart={({ nativeEvent }) => {
        if (nativeEvent.url === 'about:blank') return;
        if (!isPage(nativeEvent.url)) {
          if (!goingBack.current || !isExternalScheme(nativeEvent.url)) view.current?.stopLoading();
          return;
        }
        clearReadinessProbe();
        currentUrl.current = nativeEvent.url;
        canGoBack.current = nativeEvent.canGoBack;
        const pendingError = loadError.current;
        if (pendingError?.url !== nativeEvent.url) loadError.current = null;
        onProgress(0);
        if (pendingError?.url === nativeEvent.url) onError(pendingError.message, pendingError.recovery);
      }}
      onLoadProgress={({ nativeEvent }) => {
        canGoBack.current = nativeEvent.canGoBack;
        if (nativeEvent.progress > 0) onProgress(nativeEvent.progress);
      }}
      onLoad={({ nativeEvent: { url } }) => {
        if (!isPage(url) || url !== currentUrl.current || loadError.current?.url === url) return;
        if (!paymentWindow) {
          onReady();
          return;
        }
        clearReadinessProbe();
        const id = ++nextProbe.current;
        // A gateway with no script bridge still opens after its native load event.
        const fallback = setTimeout(() => {
          readinessProbe.current = null;
          onReady();
        }, 1500);
        readinessProbe.current = { id, url, fallback };
        view.current?.injectJavaScript(paymentReadinessScript(id));
      }}
      // Adopted WKWebView popups inherit the message bridge from their opener.
      onMessage={paymentWindow || nativeNavigation?.preservePopupContext ? ({ nativeEvent }) => {
        const probe = readinessProbe.current;
        if (!probe || nativeEvent.url !== probe.url) return;
        if (nativeEvent.data === waitingMessage + probe.id) {
          clearTimeout(probe.fallback);
        } else if (nativeEvent.data === readyMessage + probe.id) {
          clearReadinessProbe();
          onReady();
        }
      } : undefined}
      onLoadEnd={({ nativeEvent }) => {
        // Android Chromium can leave a failed external URI in the native back stack.
        if (goingBack.current && !isPage(nativeEvent.url) && nativeEvent.canGoBack) {
          view.current?.goBack();
          return;
        }
        goingBack.current = false;
        onProgress(1);
      }}
      onHttpError={({ nativeEvent }) => {
        if (!isPage(nativeEvent.url)) return;
        if (paymentWindow && nativeEvent.statusCode === 403) {
          rememberError(nativeEvent.url, 'Платёжный шлюз отклонил запрос (HTTP 403).', 'payment-forbidden');
          return;
        }
        // The native main-frame error can arrive before its loading-start event.
        rememberError(nativeEvent.url, `Сервер ответил ошибкой HTTP ${nativeEvent.statusCode}.`);
      }}
      onError={(event) => {
        const { nativeEvent } = event;
        if (isPage(nativeEvent.url)) {
          rememberError(nativeEvent.url, 'Проверь подключение к интернету и попробуй ещё раз.');
        }
        else event.preventDefault();
      }}
      onContentProcessDidTerminate={onRendererFailure}
      onRenderProcessGone={onRendererFailure}
      renderError={() => <View />}
    />
  );
}
