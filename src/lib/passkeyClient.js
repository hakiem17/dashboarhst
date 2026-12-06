// Helper WebAuthn / Passkey (Touch ID, Face ID, Sidik Jari Android, Windows Hello)

function toB64u(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromB64u(base64url) {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4);
  const b64 = (base64url + pad).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

export async function isPasskeySupported() {
  if (typeof window === 'undefined' || !window.PublicKeyCredential || !navigator.credentials) {
    return false;
  }
  try {
    if (typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
    return true;
  } catch {
    return false;
  }
}

export function guessDeviceLabel() {
  const ua = navigator.userAgent || '';
  if (/iPad/i.test(ua)) return 'iPad (Touch ID / Face ID)';
  if (/iPhone/i.test(ua)) return 'iPhone (Face ID / Touch ID)';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac (Touch ID)';
  if (/Android/i.test(ua)) return 'Android (Sidik Jari)';
  if (/Windows/i.test(ua)) return 'Windows Hello';
  return 'Perangkat Biometrik';
}

function mapWebAuthnError(err) {
  if (!err) return 'Gagal memverifikasi sidik jari.';
  if (err.name === 'NotAllowedError') {
    return 'Verifikasi sidik jari dibatalkan atau belum ada sidik jari yang terdaftar di perangkat ini.';
  }
  if (err.name === 'InvalidStateError') {
    return 'Sidik jari pada perangkat ini sudah pernah didaftarkan.';
  }
  if (err.name === 'SecurityError') {
    return 'Sidik jari hanya bisa dipakai di localhost atau domain HTTPS resmi.';
  }
  return err.message || 'Gagal memproses autentikasi sidik jari.';
}

export async function registerPasskey(customLabel) {
  const optRes = await fetch('/api/passkey?action=register-options', { method: 'POST' });
  const options = await optRes.json().catch(() => ({}));
  if (!optRes.ok) throw new Error(options.error || 'Gagal memulai pendaftaran sidik jari.');

  let credential;
  try {
    credential = await navigator.credentials.create({
      publicKey: {
        ...options,
        challenge: fromB64u(options.challenge),
        user: {
          ...options.user,
          id: fromB64u(options.user.id),
        },
        excludeCredentials: (options.excludeCredentials || []).map((c) => ({
          ...c,
          id: fromB64u(c.id),
        })),
      },
    });
  } catch (err) {
    throw new Error(mapWebAuthnError(err));
  }

  if (!credential || !credential.response) {
    throw new Error('Perangkat tidak mengembalikan data sidik jari.');
  }

  const resp = credential.response;
  if (typeof resp.getPublicKey !== 'function' || typeof resp.getAuthenticatorData !== 'function') {
    throw new Error('Browser ini belum mendukung pendaftaran passkey modern. Gunakan Safari/Chrome terbaru.');
  }

  const spki = resp.getPublicKey();
  const authData = resp.getAuthenticatorData();
  if (!spki || !authData) {
    throw new Error('Kunci publik sidik jari tidak tersedia dari perangkat.');
  }

  const verifyRes = await fetch('/api/passkey?action=register-verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      credentialId: toB64u(credential.rawId),
      clientDataJSON: toB64u(resp.clientDataJSON),
      authenticatorData: toB64u(authData),
      publicKeySpki: toB64u(spki),
      deviceLabel: customLabel || guessDeviceLabel(),
    }),
  });
  const data = await verifyRes.json().catch(() => ({}));
  if (!verifyRes.ok) throw new Error(data.error || 'Gagal menyimpan pendaftaran sidik jari.');
  return data;
}

export async function loginWithPasskey({ rememberMe = true } = {}) {
  const optRes = await fetch('/api/passkey?action=login-options', { method: 'POST' });
  const options = await optRes.json().catch(() => ({}));
  if (!optRes.ok) throw new Error(options.error || 'Gagal memulai login sidik jari.');

  let assertion;
  try {
    assertion = await navigator.credentials.get({
      publicKey: {
        challenge: fromB64u(options.challenge),
        rpId: options.rpId,
        userVerification: options.userVerification || 'required',
        timeout: options.timeout || 60000,
      },
    });
  } catch (err) {
    throw new Error(mapWebAuthnError(err));
  }

  if (!assertion || !assertion.response) {
    throw new Error('Verifikasi sidik jari dibatalkan.');
  }

  const resp = assertion.response;
  const verifyRes = await fetch('/api/passkey?action=login-verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      credentialId: toB64u(assertion.rawId),
      clientDataJSON: toB64u(resp.clientDataJSON),
      authenticatorData: toB64u(resp.authenticatorData),
      signature: toB64u(resp.signature),
      rememberMe,
    }),
  });
  const data = await verifyRes.json().catch(() => ({}));
  if (!verifyRes.ok) throw new Error(data.error || 'Login sidik jari gagal.');
  return data.user;
}

export async function listPasskeys() {
  const res = await fetch('/api/passkey');
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Gagal memuat daftar perangkat sidik jari.');
  return data;
}

export async function deletePasskey(credentialId) {
  const res = await fetch(`/api/passkey?id=${encodeURIComponent(credentialId)}`, { method: 'DELETE' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Gagal menghapus perangkat sidik jari.');
  return data;
}
