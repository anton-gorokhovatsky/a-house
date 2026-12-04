export const loginAttemptPrefix = 'ahouse-jury-login/1/';

export async function loginAttemptTag(login, nonce = crypto.randomUUID().replaceAll('-', '')) {
  const email = login.toLowerCase() + '@jury.example.com';
  const input = new TextEncoder().encode(loginAttemptPrefix + nonce + ':' + email);
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', input));
  const digest = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return loginAttemptPrefix + nonce + '.' + digest;
}

export function loginAttemptNonce(tag) {
  if (typeof tag !== 'string' || !tag.startsWith(loginAttemptPrefix)) return null;
  const match = /^([a-f0-9]{32})\.[a-f0-9]{64}$/.exec(tag.slice(loginAttemptPrefix.length));
  return match?.[1] ?? null;
}
