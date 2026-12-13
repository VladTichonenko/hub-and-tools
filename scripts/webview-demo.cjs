const { randomUUID } = require('node:crypto');

const prefix = '/_hub/webview';
const names = { '1win': '1win', mostbet: 'Mostbet', 'pin-up': 'Pin-Up', aviator: 'Aviator' };
const failedRequests = new Map();
const runFormat = /^[a-f0-9-]{36}$/;
const sessionCookie = 'hub_popup_session';
const mapsUrl = 'https://www.google.com/maps/search/?api=1&query=Eiffel%20Tower';
const mapsIntent = mapsUrl.replace(/^https:/, 'intent:') +
  '#Intent;scheme=https;package=com.google.android.apps.maps;S.browser_fallback_url=';
const browserBridge = `
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (!link || window.parent === window) return;
    if (link.target === '_blank' || link.origin !== location.origin) {
      event.preventDefault();
      window.parent.postMessage({ type: 'hub-webview-link', url: link.href, popup: link.target === '_blank' }, location.origin);
    } else {
      window.parent.postMessage({ type: 'hub-webview-request', url: link.href }, location.origin);
    }
  });
  document.querySelectorAll('input[type=file]').forEach((input) => {
    input.addEventListener('change', () => {
      const file = input.files[0];
      input.nextElementSibling.textContent = file ? file.name + ' (' + file.size + ' bytes)' : '';
    });
  });
  const fallbackLink = document.querySelector('[data-intent-fallback]');
  if (fallbackLink) {
    const fallback = new URL(fallbackLink.dataset.intentFallback, location.href).href;
    fallbackLink.href = 'intent://handoff#Intent;scheme=hubtools-unavailable;S.browser_fallback_url='
      + encodeURIComponent(fallback) + ';end';
  }
  const mapsLink = document.querySelector('[data-maps-intent]');
  if (mapsLink) {
    const fallback = new URL(mapsLink.dataset.mapsIntent, location.href).href;
    mapsLink.href = ${JSON.stringify(mapsIntent)} + encodeURIComponent(fallback) + ';end';
  }
  const originLabel = document.querySelector('[data-demo-origin]');
  if (originLabel) originLabel.textContent = location.origin;
  const popupTests = document.querySelector('[data-native-popup-tests]');
  if (popupTests) {
    popupTests.hidden = window.parent !== window;
    const form = popupTests.querySelector('form[target=hubChallenge]');
    form.addEventListener('submit', (event) => {
      if (!window.open('about:blank', form.target)) {
        event.preventDefault();
        popupTests.querySelector('output').textContent = 'The native popup could not be opened.';
      }
    });
    window.addEventListener('message', (event) => {
      if (event.origin === location.origin && event.data === 'hub-test-challenge-complete') {
        popupTests.querySelector('output').textContent = 'Original page received the test result.';
      }
    });
  }
  document.querySelector('[data-return-to-site]')?.addEventListener('click', () => {
    if (!window.opener) return;
    window.opener.postMessage('hub-test-challenge-complete', location.origin);
    window.close();
  });
`;

function page(title, content, status = 200) {
  return `<!doctype html>
<html lang="en" data-status="${status}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <style>
    :root { color-scheme: dark; font: 16px system-ui, sans-serif; background: #0b0b25; color: #f6f4fc; }
    body { max-width: 560px; margin: 0 auto; padding: 22px 18px 28px; }
    main { border: 1px solid #4b436c; border-radius: 18px; padding: 18px; background: linear-gradient(145deg, #252444, #151732); }
    h1 { font-size: 1.45rem; margin: 0 0 10px; }
    p { color: #d1cce0; line-height: 1.5; margin: 0 0 14px; }
    a, button, label { display: block; padding: 12px; margin-top: 8px; border: 1px solid #605781;
      border-radius: 9px; color: #fff; background: #302b4e; font: inherit; text-decoration: none; box-sizing: border-box; }
    a:focus-visible, button:focus-visible, input:focus-visible { outline: 2px solid #87d5ee; }
    button { width: 100%; cursor: pointer; text-align: left; }
    h2 { font-size: 1.05rem; margin: 20px 0 8px; }
    iframe { display: block; width: 100%; height: 320px; border: 0; margin-top: 12px; }
    iframe[hidden] { display: none; }
    input[type=file] { width: 100%; margin-top: 8px; }
    output { display: block; color: #9ae1be; margin-top: 4px; overflow-wrap: anywhere; }
  </style>
</head>
<body><main><h1>${title}</h1>${content}</main><script>${browserBridge}</script></body></html>`;
}

function respond(response, status, body, headers = {}) {
  response.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', ...headers,
  });
  response.end(body);
}

async function popupChallenge(request, response, completePath, url) {
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 1024) return respond(response, 413, page('Invalid challenge payload', '', 413));
  }
  const token = new URLSearchParams(body).get('run');
  const cookie = (request.headers.cookie ?? '').split('; ').find((value) => value.startsWith(sessionCookie + '='));
  if (!token || !runFormat.test(token) || cookie !== `${sessionCookie}=${token}`) {
    return respond(response, 400, page('Challenge lost its POST or session cookie', '', 400));
  }
  const mode = url.searchParams.get('mode');
  if (mode !== 'blank' && mode !== 'post') return respond(response, 400, page('Unknown popup mode', '', 400));
  return respond(response, 200, page('Native 3D Secure test', `
    <p>The new window received the original POST and session cookie.</p>
    <form method="post" action="${completePath}"><button>Approve test challenge</button></form>`));
}

function redirect(response, path, status = 302) {
  response.writeHead(status, { Location: path, 'Cache-Control': 'no-store' });
  response.end();
}

function demoGatewayOrigin() {
  const value = process.env.EXPO_PUBLIC_WEBVIEW_DEMO_GATEWAY_ORIGIN?.trim();
  if (!value) return null;
  try {
    const gateway = new URL(value);
    if (['http:', 'https:'].includes(gateway.protocol) && !gateway.username && !gateway.password) return gateway.origin;
  } catch {
    return null;
  }
  return null;
}

function webviewDemo(metroMiddleware) {
  const gateway = demoGatewayOrigin();
  return (request, response, next) => {
    const url = new URL(request.url, 'http://localhost');
    if (!url.pathname.startsWith(prefix + '/')) return metroMiddleware(request, response, next);

    const [step, id, extra] = url.pathname.slice(prefix.length + 1).split('/');
    if (!Object.hasOwn(names, id) || extra !== undefined) {
      return respond(response, 404, page('Demo route not found', '', 404));
    }

    const path = (name) => `${prefix}/${name}/${id}`;
    const action = (target, text, attributes = '') => `<a href="${target}" ${attributes}>${text}</a>`;

    if (request.method === 'POST' && step === 'popup-challenge') {
      void popupChallenge(request, response, path('popup-complete'), url).catch(() => {
        if (!response.destroyed) respond(response, 400, page('Could not read challenge payload', '', 400));
      });
      return;
    }
    if (request.method === 'POST' && step === 'popup-complete') {
      request.resume();
      return redirect(response, path('popup-result'), 303);
    }

    if (request.method === 'POST' && step === 'challenge') {
      request.resume();
      return respond(response, 200, page('Simulated 3D Secure', `
        <p>Test challenge received as a POST. This flow uses no payment data.</p>
        <form method="post" action="${path('complete')}"><button>Approve test challenge</button></form>`));
    }
    if (request.method === 'POST' && step === 'complete') {
      request.resume();
      return redirect(response, path('receipt'), 303);
    }
    if (request.method !== 'GET') {
      return respond(response, 405, page('Unsupported request', '', 405));
    }

    switch (step) {
      case 'partner': {
        const token = randomUUID();
        const popupForm = (mode, target, label) => `
          <form method="post" action="${path('popup-challenge')}?mode=${mode}" target="${target}" rel="opener">
            <input type="hidden" name="run" value="${token}"><button>${label}</button>
          </form>`;
        return respond(response, 200, page(`${names[id]} · WebView demo`, `
          <p>Test sandbox for navigation, payment redirects and device handoffs.</p>
          ${gateway ? '<p>Origin <code data-demo-origin></code></p>' : ''}
          ${action(path('redirect'), 'Test HTTP redirect')}
          ${action(path('slow'), 'Test loading indicator')}
          ${action(path('payment'), 'Open payment window', 'target="_blank" rel="noopener"')}
          ${action(path('payment-relay'), 'Open payment redirect through opener', 'target="_blank" rel="opener"')}
          ${gateway ? action(path('gateway'), 'Redirect to a second gateway origin') : ''}
          ${action('mailto:demo@example.invalid', 'Open mail app')}
          ${action('hubtools-unavailable://handoff', 'Test missing app')}
          ${action(mapsUrl.replaceAll('&', '&amp;'), 'Open Maps via HTTPS')}
          ${action(path('maps-https-redirect'), 'Redirect to Maps via HTTPS')}
          ${action('#', 'Test Android intent fallback', `data-intent-fallback="${path('fallback')}"`)}
          ${action('#', 'Open Maps via Android intent', `data-maps-intent="${path('maps-fallback')}"`)}
          ${action('https://example.invalid/', 'Test blocked destination')}
          ${action(path('temporary-error') + '?run=' + randomUUID(), 'Test error and retry')}
          ${action(path('connection-error') + '?run=' + randomUUID(), 'Test connection error')}
          <section data-native-popup-tests>
            <h2>Native payment windows</h2>
            ${popupForm('post', '_blank', 'Open and POST directly')}
            ${popupForm('blank', 'hubChallenge', 'Open an empty window, then POST')}
            <output aria-live="polite"></output>
          </section>
          <h2>Verification files</h2>
          <label>Choose a file<input type="file" aria-label="Choose a file"><output></output></label>
          <label>Take a photo<input type="file" accept="image/*" capture="environment" aria-label="Take a photo"><output></output></label>`), {
          'Set-Cookie': `${sessionCookie}=${token}; Path=${prefix}/; HttpOnly; SameSite=Lax`,
        });
      }
      case 'slow': {
        const timer = setTimeout(() => respond(response, 200, page('Slow page loaded', '')), 2500);
        response.once('close', () => clearTimeout(timer));
        return;
      }
      case 'redirect':
        return redirect(response, path('redirected'));
      case 'redirected':
        return respond(response, 200, page('Redirect complete', '<p>The server completed the HTTP redirect.</p>'));
      case 'maps-https-redirect':
        return redirect(response, mapsUrl);
      case 'gateway':
        if (gateway) return redirect(response, gateway + path('gateway-payment'));
        return respond(response, 404, page('Second gateway origin is not configured', '', 404));
      case 'gateway-payment':
        return respond(response, 200, page('Second gateway origin', `
          <p>Gateway origin <code data-demo-origin></code></p>
          <form method="post" action="${path('challenge')}"><button>Continue to 3D Secure</button></form>`));
      case 'payment-relay':
        return respond(response, 200, page('Waiting for payment redirect', `
          <p>Пожалуйста, подождите, мы перенаправляем вас.</p>
          <script>
            if (window.opener || window.parent !== window) {
              setTimeout(() => window.location.replace(${JSON.stringify(path('payment'))}), 2800);
            }
          </script>`));
      case 'payment':
        return respond(response, 200, page('Test payment window', `
          <p>Start a simulated payment challenge in this window.</p>
          ${gateway ? action(path('gateway'), 'Open gateway in a new tab', 'target="_blank" rel="noopener"') : ''}
          ${action(path('gateway-denied'), 'Test gateway access denied')}
          <form method="post" action="${path('challenge')}"><button>Continue to 3D Secure</button></form>
          <form method="post" action="${path('challenge')}" target="hubEmbeddedChallenge">
            <button type="submit" onclick="document.querySelector('[name=hubEmbeddedChallenge]').hidden = false">Open 3D Secure in a frame</button>
          </form>
          <iframe name="hubEmbeddedChallenge" title="Embedded 3D Secure" hidden></iframe>`));
      case 'receipt':
        return respond(response, 200, page('Test payment complete', '<p>The sandbox returned to the payment result.</p>'));
      case 'gateway-denied':
        return respond(response, 403, page('Gateway access denied', ''));
      case 'popup-challenge':
        return respond(response, 405, page('Expected an original POST', '', 405));
      case 'popup-result':
        return respond(response, 200, page('Test payment complete', `
          <p>Payment window returned after HTTP 303.</p>
          <button data-return-to-site>Return result to original page</button>`));
      case 'fallback':
        return respond(response, 200, page('Intent fallback opened', '<p>The app was unavailable, so this page opened in the WebView.</p>'));
      case 'maps-fallback':
        return respond(response, 200, page('Maps fallback opened', '<p>No eligible Maps app handled the test intent.</p>'));
      case 'temporary-error':
      case 'connection-error': {
        const run = url.searchParams.get('run');
        if (!run || !runFormat.test(run)) return respond(response, 400, page('Missing test ID', '', 400));
        const attempts = failedRequests.get(run) ?? 0;
        if (attempts >= (step === 'connection-error' ? 2 : 1)) {
          return respond(response, 200, page('Retry succeeded', '<p>The second request reached the server.</p>'));
        }
        if (failedRequests.size >= 256) failedRequests.clear();
        failedRequests.set(run, attempts + 1);
        if (step === 'connection-error') return request.socket.destroy();
        return respond(response, 503, page('Temporary demo error', '', 503));
      }
      default:
        return respond(response, 404, page('Demo route not found', '', 404));
    }
  };
}

module.exports = { webviewDemo };
