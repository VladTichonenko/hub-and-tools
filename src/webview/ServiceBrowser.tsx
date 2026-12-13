import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BackHandler, Linking, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HubWebHandoff } from '../../modules/hub-web-handoff';
import { PortalHeader } from '../components/PortalChrome';
import { type PartnerId, partners } from '../partners';
import { canvas, ink, mutedInk } from '../theme';
import { BrowserSkeleton } from './BrowserSkeleton';
import { getWebViewTarget, type WebViewTarget } from './config';
import { classifyDestination, demoPrefix, isGoogleSignInUrl } from './navigation';
import { WebPane } from './WebPane';
import type { NativeNavigation, NativePopupEvent, PaymentRecovery, WebPaneHandle, WebPaneProps } from './WebPane.types';

function BrowserPanel({
  target, reduceMotion, url, popupId, paneRef, onNavigate, onNativePopupEvent, onClosePopup, onOpenInBrowser,
}: {
  target: WebViewTarget;
  reduceMotion: boolean;
  url: string;
  popupId?: string;
  paneRef: RefObject<WebPaneHandle | null>;
  onNavigate: (url: string, popup: boolean) => boolean;
  onNativePopupEvent: (event: NativePopupEvent) => void;
  onClosePopup?: () => void;
  onOpenInBrowser?: () => void;
}) {
  const { demoOrigin, demoGatewayOrigin } = target.policy;
  const [progress, setProgress] = useState(popupId ? 1 : 0);
  const [loadError, setLoadError] = useState<{ message: string; recovery?: PaymentRecovery } | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [skeleton, setSkeleton] = useState<'waiting' | 'revealing' | 'hidden'>(
    Platform.OS === 'web' && !demoOrigin ? 'hidden' : 'waiting',
  );
  const { bottom } = useSafeAreaInsets();
  const error = loadError?.message ?? (timedOut ? 'Страница слишком долго отвечает.' : undefined);
  const closePayment = loadError?.recovery && onClosePopup;
  const forbiddenPayment = loadError?.recovery === 'payment-forbidden';
  const loading = !error && (skeleton === 'waiting' || progress < 1);
  const showSkeleton = !error && skeleton !== 'hidden';
  const waitingForRedirect = skeleton === 'waiting' && progress === 1;
  const progressWidth = Math.max(5, Math.min(progress * 100, 95));
  const hidePage = showSkeleton || Boolean(error);
  const nativeNavigation: NativeNavigation | undefined = HubWebHandoff
    ? {
      allowedNavigationOrigins: demoOrigin
        ? [demoOrigin, ...(demoGatewayOrigin ? [demoGatewayOrigin] : [])]
        : undefined,
      allowedNavigationPathPrefix: demoOrigin ? demoPrefix : undefined,
      preservePopupContext: !onClosePopup,
      nativePopupId: popupId,
    }
    : undefined;

  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setTimedOut(true), 20000);
    return () => clearTimeout(timer);
  }, [loading]);

  const updateProgress = useCallback((value: number) => {
    if (value === 0) {
      setLoadError(null);
      setTimedOut(false);
    }
    setProgress(Math.min(1, Math.max(0, value)));
  }, []);

  const revealPage = useCallback(() => {
    setTimedOut(false);
    setSkeleton((current) => current === 'waiting' ? 'revealing' : current);
  }, []);

  const finishReveal = useCallback(() => {
    setSkeleton((current) => current === 'revealing' ? 'hidden' : current);
  }, []);

  function retry() {
    setSkeleton('waiting');
    updateProgress(0);
    paneRef.current?.retry();
  }

  const showError: WebPaneProps['onError'] = (message, recovery) => setLoadError({ message, recovery });

  return (
    <View style={[styles.panel, { paddingBottom: bottom }]}>
      <View
        style={styles.panel}
        aria-hidden={hidePage}
        importantForAccessibility={hidePage ? 'no-hide-descendants' : 'auto'}
      >
        <WebPane
          ref={paneRef}
          initialUrl={url}
          paymentWindow={Boolean(onClosePopup)}
          demoOrigin={demoOrigin}
          nativeNavigation={nativeNavigation}
          getDestinationKind={(url) => classifyDestination(url, target.policy).kind}
          onNavigate={onNavigate}
          onNativePopupEvent={onNativePopupEvent}
          onProgress={updateProgress}
          onReady={revealPage}
          onError={showError}
        />
      </View>
      {showSkeleton ? (
        <BrowserSkeleton revealing={skeleton === 'revealing'} reduceMotion={reduceMotion} onRevealed={finishReveal} />
      ) : null}
      {loading ? (
        <View
          accessibilityRole="progressbar"
          accessibilityLabel="Загрузка страницы"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={waitingForRedirect ? undefined : Math.round(progress * 100)}
          pointerEvents="none"
          style={[styles.progressTrack, showSkeleton && styles.coveredProgressTrack]}
        >
          <View style={[styles.progressFill, { width: `${progressWidth}%` }]} />
        </View>
      ) : null}
      {error ? (
        <View style={styles.errorOverlay}>
          <Ionicons name="cloud-offline-outline" color="#aaa0de" size={36} />
          <Text accessibilityRole="header" style={styles.errorTitle}>
            {forbiddenPayment ? 'Платёжная страница недоступна' : 'Не удалось загрузить страницу'}
          </Text>
          <Text accessibilityRole="alert" style={styles.hint}>{error}</Text>
          <Pressable accessibilityRole="button" onPress={closePayment || retry} style={styles.retry}>
            <Text style={styles.retryLabel}>{closePayment ? 'Вернуться на сайт' : 'Повторить'}</Text>
          </Pressable>
          {forbiddenPayment && onOpenInBrowser ? (
            <Pressable accessibilityRole="button" onPress={onOpenInBrowser} style={styles.retry}>
              <Text style={styles.retryLabel}>Открыть сайт в браузере</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function BrowserNotice({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  if (!message) return null;
  return (
    <View style={styles.notice}>
      <Text accessibilityRole="alert" style={styles.noticeText}>{message}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Скрыть сообщение" onPress={onDismiss} style={styles.dismiss}>
        <Ionicons name="close" color={ink} size={20} />
      </Pressable>
    </View>
  );
}

type ServiceBrowserProps = { partnerId: PartnerId; onExit: () => void; reduceMotion: boolean };
type PaymentPopup = { url: string } | { id: string };
const blockedNotice = 'Не удалось открыть эту ссылку.';

export function ServiceBrowser({ partnerId, onExit, reduceMotion }: ServiceBrowserProps) {
  const partner = partners[partnerId];
  const [target] = useState(() => getWebViewTarget(partnerId));
  const [popup, setPopup] = useState<PaymentPopup | null>(null);
  const [notice, setNotice] = useState('');
  const mainPane = useRef<WebPaneHandle>(null);
  const popupPane = useRef<WebPaneHandle>(null);
  const currentPopup = useRef(popup);
  const browserUrl = target && !target.policy.demoOrigin && Platform.OS !== 'web' ? target.url : undefined;
  const active = useRef(false);
  const launching = useRef(false);

  useLayoutEffect(() => {
    currentPopup.current = popup;
  }, [popup]);

  const goBack = useCallback(() => {
    setNotice('');
    if (!mainPane.current?.goBack()) onExit();
  }, [onExit]);

  useFocusEffect(useCallback(() => {
    active.current = true;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      goBack();
      return true;
    });
    return () => {
      active.current = false;
      subscription.remove();
    };
  }, [goBack]));

  function closePopup() {
    setPopup(null);
    setNotice('');
  }

  async function openInBrowser() {
    if (!browserUrl) return;
    try {
      await Linking.openURL(browserUrl);
      setNotice('');
    } catch {
      setNotice('Не удалось открыть браузер. Попробуйте ещё раз.');
    }
  }

  function onNativePopupEvent({ nativePopupId, closedPopupId, blockedNavigation }: NativePopupEvent) {
    if (blockedNavigation) {
      setNotice(blockedNotice);
    } else if (closedPopupId) {
      setPopup((current) => current && 'id' in current && current.id === closedPopupId ? null : current);
    } else if (nativePopupId && active.current) {
      setNotice('');
      setPopup((current) => current ?? { id: nativePopupId });
    }
  }

  function navigate(url: string, newWindow: boolean, inPopup: boolean) {
    if (!target) return false;
    function dismissEmptyPopup() {
      if (inPopup && popup && 'id' in popup && currentPopup.current === popup && popupPane.current?.hasPage?.() === false) {
        setPopup((current) => current === popup ? null : current);
      }
    }

    if (browserUrl && isGoogleSignInUrl(url)) {
      dismissEmptyPopup();
      setNotice('Для входа через Google откройте сайт в браузере кнопкой с глобусом.');
      return false;
    }
    const destination = classifyDestination(url, target.policy);

    if (destination.kind === 'blocked') {
      setNotice(blockedNotice);
      return false;
    }
    if (destination.kind === 'page') {
      if (!newWindow) return true;
      setNotice('');
      if (inPopup) popupPane.current?.open(destination.url);
      else setPopup({ url: destination.url });
      return false;
    }
    if (launching.current) return false;
    launching.current = true;
    const { application, fallback } = destination;
    function stillInOriginalPane() {
      return active.current && (!inPopup || currentPopup.current === popup);
    }

    async function launchExternal() {
      try {
        if (!stillInOriginalPane()) return;
        setNotice('');
        if (application && Platform.OS !== 'web' && (!application.androidIntent || Platform.OS === 'android')) {
          const { url: appUrl, packageName } = application;
          if (HubWebHandoff) {
            if (await HubWebHandoff.open(appUrl, packageName ?? null)) {
              dismissEmptyPopup();
              return;
            }
          } else if (!packageName && !/^https:/i.test(appUrl)) {
            await Linking.openURL(appUrl);
            dismissEmptyPopup();
            return;
          }
        }
      } catch {
        // An unavailable native handler can still provide a valid web fallback.
      } finally {
        launching.current = false;
      }
      if (!stillInOriginalPane()) return;
      if (fallback) {
        if (inPopup) popupPane.current?.open(fallback);
        else if (newWindow) setPopup({ url: fallback });
        else mainPane.current?.open(fallback);
      } else {
        dismissEmptyPopup();
        setNotice('Не удалось открыть внешнее приложение.');
      }
    }
    // Android's WebView waits for the synchronous navigation decision before launching an app.
    setTimeout(() => { void launchExternal(); }, 0);
    return false;
  }

  return (
    <View style={styles.panel}>
      <PortalHeader
        title={partner.name}
        colors={partner.headerFill}
        back
        onPress={goBack}
        onOpenInBrowser={browserUrl ? openInBrowser : undefined}
      />
      <View style={styles.panel}>
        {target ? (
          <BrowserPanel
            target={target}
            reduceMotion={reduceMotion}
            url={target.url}
            paneRef={mainPane}
            onNavigate={(url, newWindow) => navigate(url, newWindow, false)}
            onNativePopupEvent={onNativePopupEvent}
          />
        ) : (
          <View style={styles.empty}>
            <Text style={styles.errorTitle}>Страница сервиса не настроена</Text>
            <Text style={styles.hint}>Проверь HTTPS-адрес сервиса в настройках проекта.</Text>
          </View>
        )}
        <BrowserNotice message={notice} onDismiss={() => setNotice('')} />
      </View>
      {popup && target ? (
        <Modal
          visible
          animationType={reduceMotion ? 'none' : 'slide'}
          statusBarTranslucent
          navigationBarTranslucent
          onRequestClose={() => {
            if (!popupPane.current?.goBack()) closePopup();
          }}
        >
          <View style={styles.panel}>
            <PortalHeader
              title="Платёжное окно"
              colors={partner.headerFill}
              back
              backLabel="Закрыть платёжное окно"
              onPress={closePopup}
              onOpenInBrowser={browserUrl ? openInBrowser : undefined}
            />
            <View style={styles.panel}>
              <BrowserPanel
                target={target}
                reduceMotion={reduceMotion}
                url={'url' in popup ? popup.url : 'about:blank'}
                popupId={'id' in popup ? popup.id : undefined}
                paneRef={popupPane}
                onNavigate={(url, newWindow) => navigate(url, newWindow, true)}
                onNativePopupEvent={onNativePopupEvent}
                onClosePopup={closePopup}
                onOpenInBrowser={browserUrl ? openInBrowser : undefined}
              />
              <BrowserNotice message={notice} onDismiss={() => setNotice('')} />
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flex: 1, backgroundColor: canvas },
  progressTrack: {
    position: 'absolute', zIndex: 2, top: 0, left: 0, right: 0, height: 3, backgroundColor: '#232645',
  },
  coveredProgressTrack: { opacity: 0 },
  progressFill: { height: '100%', backgroundColor: '#79cdeb' },
  errorOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: canvas, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12,
  },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12 },
  errorTitle: { color: ink, fontSize: 18, fontWeight: '600', textAlign: 'center' },
  hint: { color: mutedInk, fontSize: 15, textAlign: 'center' },
  retry: { backgroundColor: '#58468b', borderRadius: 10, paddingHorizontal: 19, paddingVertical: 12 },
  retryLabel: { color: ink, fontWeight: '600' },
  notice: {
    position: 'absolute', top: 8, left: 12, right: 12, zIndex: 3,
    flexDirection: 'row', alignItems: 'center', paddingLeft: 14, borderRadius: 10, backgroundColor: '#33294a',
  },
  noticeText: { flex: 1, color: ink, fontSize: 14, paddingVertical: 8 },
  dismiss: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
