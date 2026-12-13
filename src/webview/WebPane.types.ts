import type { Ref } from 'react';

export type WebPaneHandle = {
  goBack: () => boolean;
  hasPage?: () => boolean;
  open: (url: string) => void;
  retry: () => void;
};

export type NativeNavigation = {
  allowedNavigationOrigins?: string[];
  allowedNavigationPathPrefix?: string;
  preservePopupContext: boolean;
  nativePopupId?: string;
};

export type NativePopupEvent = {
  nativePopupId?: string;
  closedPopupId?: string;
  blockedNavigation?: boolean;
};

export type PaymentRecovery = 'close-payment' | 'payment-forbidden';

export type WebPaneProps = {
  ref: Ref<WebPaneHandle>;
  initialUrl: string;
  paymentWindow?: boolean;
  demoOrigin?: string;
  nativeNavigation?: NativeNavigation;
  getDestinationKind: (url: string) => 'page' | 'external' | 'blocked';
  onNavigate: (url: string, popup: boolean) => boolean;
  onNativePopupEvent: (event: NativePopupEvent) => void;
  onProgress: (progress: number) => void;
  onReady: () => void;
  onError: (message: string, recovery?: PaymentRecovery) => void;
};
