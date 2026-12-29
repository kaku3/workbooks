const encoder = new TextEncoder();
let keys;
let keysUntil = 0;

export function randomToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function digest(value) {
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

function decode(value) {
  return Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0));
}

async function publicKey(kid) {
  if (!keys || Date.now() >= keysUntil || !keys.some(key => key.kid === kid)) {
    const response = await fetch('https://www.googleapis.com/oauth2/v3/certs');
    if (!response.ok) throw new Error('google_keys_unavailable');
    keys = (await response.json()).keys;
    keysUntil = Date.now() + 300_000;
  }
  const jwk = keys.find(key => key.kid === kid && key.kty === 'RSA' && key.alg === 'RS256');
  if (!jwk) throw new Error('google_key_missing');
  return crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
}

export async function googleToken(env, redirectUri, code, nonce) {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri, grant_type: 'authorization_code' }),
  });
  if (!response.ok) throw new Error('google_token_unavailable');
  const { id_token: token } = await response.json();
  const parts = token?.split('.');
  if (parts?.length !== 3) throw new Error('google_token_invalid');
  const decoder = new TextDecoder();
  const { alg, kid } = JSON.parse(decoder.decode(decode(parts[0])));
  if (alg !== 'RS256' || typeof kid !== 'string') throw new Error('google_token_invalid');
  const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', await publicKey(kid), decode(parts[2]),
    encoder.encode(parts.slice(0, 2).join('.')));
  const claims = JSON.parse(decoder.decode(decode(parts[1])));
  const now = Math.floor(Date.now() / 1000);
  if (!valid || !['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss) ||
      claims.aud !== env.GOOGLE_CLIENT_ID || (claims.azp !== undefined && claims.azp !== env.GOOGLE_CLIENT_ID) ||
      !Number.isFinite(claims.exp) || claims.exp <= now || !Number.isFinite(claims.iat) || claims.iat > now + 60 ||
      claims.nonce !== nonce || typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 255) {
    throw new Error('google_token_invalid');
  }
  return claims.sub;
}
