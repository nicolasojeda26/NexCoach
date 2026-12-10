// Lógica pura de Mercado Pago (sin Firebase) para poder testearla.
const crypto = require('crypto');

const MP_API = 'https://api.mercadopago.com';

// "coachId|paymentId" -> { coachId, paymentId }
function parseExternalReference(ref) {
  if (typeof ref !== 'string') return null;
  const [coachId, paymentId] = ref.split('|');
  if (!coachId || !paymentId) return null;
  return { coachId, paymentId };
}

// Valida la firma x-signature que manda Mercado Pago en cada notificación.
// Formato: "ts=1704908010,v1=618c8534..."  ->  HMAC-SHA256 de "id:{dataId};request-id:{xRequestId};ts:{ts};"
function isValidSignature({ signatureHeader, requestId, dataId, secret }) {
  if (!secret) return true; // sin secreto configurado no se valida (igual se re-consulta el pago a MP)
  if (!signatureHeader || !dataId) return false;
  const parts = {};
  String(signatureHeader).split(',').forEach(p => {
    const [k, v] = p.split('=').map(x => (x || '').trim());
    if (k) parts[k] = v;
  });
  if (!parts.ts || !parts.v1) return false;
  let manifest = `id:${String(dataId).toLowerCase()};`;
  if (requestId) manifest += `request-id:${requestId};`;
  manifest += `ts:${parts.ts};`;
  const expected = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(parts.v1, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function buildPreference({ coachId, paymentId, payment, coachName, appUrl, notificationUrl }) {
  return {
    items: [{
      id: paymentId,
      title: `Cuota ${payment.monthPeriod}${coachName ? ` - Prof. ${coachName}` : ''}`,
      quantity: 1,
      unit_price: Number(payment.amount),
      currency_id: 'ARS'
    }],
    external_reference: `${coachId}|${paymentId}`,
    notification_url: notificationUrl,
    back_urls: {
      success: `${appUrl}/?mp=ok`,
      pending: `${appUrl}/?mp=pending`,
      failure: `${appUrl}/?mp=error`
    },
    auto_return: 'approved',
    statement_descriptor: 'CUOTA ENTRENAMIENTO'
  };
}

// Fecha YYYY-MM-DD en hora de Argentina.
function argentinaDate(iso) {
  const d = iso ? new Date(iso) : new Date();
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(d);
}

async function mpFetch(path, token, options = {}) {
  const res = await fetch(`${MP_API}${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(options.headers || {}) }
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`Mercado Pago respondió ${res.status}: ${body.message || 'error'}`);
    err.status = res.status;
    throw err;
  }
  return body;
}

// ---------------------------------------------------------------- OAuth (vincular la cuenta del profe)
const AUTH_HOST = 'https://auth.mercadopago.com';

const base64url = (buf) => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// PKCE (S256): verifier aleatorio de 64 caracteres y su challenge.
function createPkce() {
  const verifier = base64url(crypto.randomBytes(48));
  const challenge = base64url(crypto.createHash('sha256').update(verifier).digest());
  return { verifier, challenge };
}

function buildAuthUrl({ clientId, redirectUri, state, challenge }) {
  const q = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    platform_id: 'mp',
    state,
    redirect_uri: redirectUri
  });
  if (challenge) {
    q.set('code_challenge', challenge);
    q.set('code_challenge_method', 'S256');
  }
  return `${AUTH_HOST}/authorization?${q.toString()}`;
}

async function oauthToken(body) {
  const res = await fetch(`${MP_API}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    const err = new Error(`Mercado Pago OAuth ${res.status}: ${data.message || data.error || 'error'}`);
    err.status = res.status;
    throw err;
  }
  return data; // { access_token, refresh_token, expires_in, user_id, public_key?, live_mode }
}

const exchangeCode = ({ clientId, clientSecret, code, redirectUri, verifier }) => oauthToken({
  client_id: clientId, client_secret: clientSecret, grant_type: 'authorization_code', code, redirect_uri: redirectUri,
  ...(verifier ? { code_verifier: verifier } : {})
});

const refreshAccessToken = ({ clientId, clientSecret, refreshToken }) => oauthToken({
  client_id: clientId, client_secret: clientSecret, grant_type: 'refresh_token', refresh_token: refreshToken
});

// Datos a guardar a partir de la respuesta de /oauth/token.
function tokenRecord(data, now = Date.now()) {
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || null,
    expiresAt: now + (Number(data.expires_in) || 15552000) * 1000,
    mpUserId: data.user_id != null ? String(data.user_id) : null,
    publicKey: data.public_key || null,
    liveMode: data.live_mode !== false
  };
}

// Renovar si vence en menos de 30 días (el token dura 180).
const needsRefresh = (rec, now = Date.now()) => !rec?.expiresAt || rec.expiresAt - now < 30 * 864e5;

module.exports = {
  parseExternalReference, isValidSignature, buildPreference, argentinaDate, mpFetch,
  createPkce, buildAuthUrl, exchangeCode, refreshAccessToken, tokenRecord, needsRefresh
};
