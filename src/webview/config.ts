import Constants from 'expo-constants';
import { Platform, TurboModuleRegistry, type TurboModule } from 'react-native';
import type { PartnerId } from '../partners';
import { androidPackage, demoPrefix, isConfigurableAppScheme, type NavigationPolicy, parseWebUrl } from './navigation';

const overrides: Record<PartnerId, string | undefined> = {
  '1win': process.env.EXPO_PUBLIC_WEBVIEW_1WIN,
  mostbet: process.env.EXPO_PUBLIC_WEBVIEW_MOSTBET,
  'pin-up': process.env.EXPO_PUBLIC_WEBVIEW_PIN_UP,
  aviator: process.env.EXPO_PUBLIC_WEBVIEW_AVIATOR,
};

const defaults: Record<PartnerId, string> = {
  '1win': 'https://1wmeoz.life/ru/casino?sub1=2omnm9k.1feb.4lc6a7&sub2=dopparam',
  mostbet: 'https://rtwwdmmb.com/casino/registration?cid=8518822687&pid=177725&sip=0&pr=PROMO101',
  'pin-up': 'https://pinup.africa/',
  aviator: 'https://demo.spribe.io/launch/aviator',
};

export type WebViewTarget = { url: string; policy: NavigationPolicy };

interface SourceCodeModule extends TurboModule {
  getConstants(): { scriptURL?: string };
}

function parseHosts(value: string | undefined) {
  const hosts = new Set<string>();
  for (const host of value?.split(',') ?? []) {
    const url = parseWebUrl('https://' + host.trim());
    if (url?.pathname === '/' && !url.search && !url.hash) hosts.add(url.host);
  }
  return hosts;
}

export function getWebViewTarget(partner: PartnerId): WebViewTarget | null {
  if (__DEV__ && process.env.EXPO_PUBLIC_WEBVIEW_DEMO === '1') {
    const demo = getDemoTarget(partner);
    if (demo) return demo;
  }

  const override = overrides[partner]?.trim();
  const start = parseWebUrl(override || defaults[partner]);
  if (start?.protocol !== 'https:') return null;

  const appLinkHosts = parseHosts(process.env.EXPO_PUBLIC_WEBVIEW_APP_LINK_HOSTS);
  const schemeList: string = process.env.EXPO_PUBLIC_WEBVIEW_APP_SCHEMES ?? '';
  const appSchemes = new Set(schemeList.toLowerCase().split(',').map((scheme) => scheme.trim()).filter(isConfigurableAppScheme));
  const packageList: string = process.env.EXPO_PUBLIC_WEBVIEW_INTENT_PACKAGES ?? '';
  const intentPackages = new Set(
    packageList.split(',').map((name) => name.trim())
      .filter((name) => androidPackage.test(name)),
  );
  appLinkHosts.delete(start.host);
  return { url: start.href, policy: { appLinkHosts, appSchemes, intentPackages } };
}

function getDemoTarget(partner: PartnerId): WebViewTarget | null {
  const host = Constants.expoConfig?.hostUri;
  const metroUrl = Platform.OS === 'web'
    ? parseWebUrl(globalThis.location?.origin ?? '')
    : parseWebUrl(Constants.manifest2?.launchAsset?.url ?? '')
      ?? parseWebUrl(TurboModuleRegistry.get<SourceCodeModule>('SourceCode')?.getConstants().scriptURL ?? '')
      ?? (host ? parseWebUrl(`http://${host}`) : null);
  const demoOrigin = metroUrl?.origin;
  if (!demoOrigin) return null;
  const gateway = Platform.OS === 'web' ? undefined : process.env.EXPO_PUBLIC_WEBVIEW_DEMO_GATEWAY_ORIGIN?.trim();
  const demoGatewayOrigin = gateway ? parseWebUrl(gateway)?.origin : undefined;
  return {
    url: demoOrigin + demoPrefix + 'partner/' + partner,
    policy: {
      demoOrigin,
      demoGatewayOrigin,
      appLinkHosts: new Set(['www.google.com']),
      appSchemes: new Set(),
      intentPackages: new Set(['com.google.android.apps.maps']),
    },
  };
}
