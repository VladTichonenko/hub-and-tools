import { URL } from 'react-native-url-polyfill';

export const demoPrefix = '/_hub/webview/';

export type NavigationPolicy = {
  demoOrigin?: string;
  demoGatewayOrigin?: string;
  appLinkHosts: ReadonlySet<string>;
  appSchemes: ReadonlySet<string>;
  intentPackages: ReadonlySet<string>;
};

type ApplicationDestination = { url: string; androidIntent?: true; packageName?: string };

type Destination =
  | { kind: 'page'; url: string }
  | { kind: 'external'; application: ApplicationDestination | null; fallback?: string }
  | { kind: 'blocked' };

const bankSchemes = new Set([
  'alfabank', 'sberbankonline', 'sberpay', 'tinkoffbank', 'tbank', 'sbp', 'yoomoney', 'qiwi', 'mirpay',
]);

const paymentIntentPackages = new Map([
  ['ozon', 'ru.ozon.app.android'],
  ['ozonplatiqr', 'ru.ozon.app.android'],
  ['bank100000000273', 'ru.ozon.app.android'],
]);

const browserSchemes = new Set(['about', 'blob', 'content', 'data', 'file', 'http', 'https', 'intent', 'javascript', 'view-source']);

const invalidCharacters = /[\u0000-\u0020\u007f\\]/;
export const androidPackage = /^[a-zA-Z][\w]*(?:\.[a-zA-Z][\w]*)+$/;

export function isConfigurableAppScheme(scheme: string) {
  return /^[a-z][a-z\d+.-]*$/.test(scheme) && !browserSchemes.has(scheme);
}

export function parseWebUrl(value: string) {
  if (invalidCharacters.test(value)) return null;
  try {
    const url = new URL(value);
    if (
      (url.protocol === 'https:' || url.protocol === 'http:') &&
      url.hostname &&
      !url.username &&
      !url.password
    ) return url;
  } catch {
    return null;
  }
  return null;
}

export function isGoogleSignInUrl(value: string) {
  const url = parseWebUrl(value);
  return url?.origin === 'https://accounts.google.com' &&
    /^(?:\/o\/oauth2(?:\/|$)|\/(?:v\d+\/)?signin(?:\/|$)|\/gsi\/select(?:\/|$)|\/ServiceLogin(?:\/|$))/i.test(url.pathname);
}

function canLoad(url: URL, policy: NavigationPolicy) {
  return !policy.demoOrigin || (
    (url.origin === policy.demoOrigin || url.origin === policy.demoGatewayOrigin) &&
    url.pathname.startsWith(demoPrefix)
  );
}

function isExternalScheme(scheme: string, policy: NavigationPolicy) {
  return bankSchemes.has(scheme)
    || paymentIntentPackages.has(scheme)
    || policy.appSchemes.has(scheme)
    || /^bank\d{12}$/.test(scheme)
    || Boolean(policy.demoOrigin && (scheme === 'hubtools-unavailable' || scheme === 'mailto'));
}

function intentDestination(value: string, policy: NavigationPolicy): Destination {
  const match = /^intent:(\/\/[^#]+)#Intent;(.+);end$/i.exec(value);
  if (!match) return { kind: 'blocked' };

  const [, path, parameters] = match;
  const fields = parameters.split(';');
  const schemeFields = fields.filter((field) => field.startsWith('scheme='));
  const fallbackFields = fields.filter((field) => field.startsWith('S.browser_fallback_url='));
  const packageFields = fields.filter((field) => field.startsWith('package='));
  if (schemeFields.length !== 1 || fallbackFields.length > 1 || packageFields.length > 1) {
    return { kind: 'blocked' };
  }

  // Only the data URI and a package trusted by configuration are passed to the OS.
  const scheme = schemeFields[0].slice('scheme='.length).toLowerCase();
  const data = scheme + ':' + path;
  const appLink = scheme === 'https' ? parseWebUrl(data) : null;
  const allowed = isExternalScheme(scheme, policy)
    || Boolean(appLink && policy.appLinkHosts.has(appLink.host));
  if (!allowed) return { kind: 'blocked' };

  const requestedPackage = packageFields[0]?.slice('package='.length);
  if (requestedPackage !== undefined && !androidPackage.test(requestedPackage)) return { kind: 'blocked' };
  const trustedPackage = !requestedPackage
    || requestedPackage === paymentIntentPackages.get(scheme)
    || policy.intentPackages.has(requestedPackage);

  let fallback: string | undefined;
  if (fallbackFields.length) {
    try {
      const decoded = decodeURIComponent(fallbackFields[0].slice('S.browser_fallback_url='.length));
      const url = parseWebUrl(decoded);
      if (url && canLoad(url, policy) && !policy.appLinkHosts.has(url.host)) fallback = url.href;
    } catch {
      // A malformed fallback must not prevent a valid app link from opening.
    }
  }
  return {
    kind: 'external',
    application: trustedPackage ? { url: data, androidIntent: true, packageName: requestedPackage } : null,
    fallback,
  };
}

export function classifyDestination(value: string, policy: NavigationPolicy): Destination {
  if (invalidCharacters.test(value)) return { kind: 'blocked' };

  const url = parseWebUrl(value);
  if (url) {
    if (url.protocol === 'https:' && policy.appLinkHosts.has(url.host)) {
      return { kind: 'external', application: { url: url.href } };
    }
    return canLoad(url, policy) ? { kind: 'page', url: url.href } : { kind: 'blocked' };
  }

  const scheme = /^([a-z][a-z\d+.-]*):/i.exec(value)?.[1].toLowerCase();
  if (scheme === 'intent') return intentDestination(value, policy);
  if (scheme && isExternalScheme(scheme, policy)) return { kind: 'external', application: { url: value } };
  return { kind: 'blocked' };
}
