// Pustaka autentikasi untuk fungsi serverless (/api/*).
// Berkas berawalan "_" tidak dijadikan endpoint oleh Vercel.
//
// Konfigurasi (environment server, bukan VITE_*):
//   SESSION_SECRET : rahasia penanda tangan sesi, minimal 32 karakter
//   AUTH_USERS     : JSON array [{ "username", "passwordHash", "role" }]
// Buat keduanya dengan:  node scripts/auth-setup.js
import crypto from 'node:crypto';

export const COOKIE_NAME = 'hst_session';
export const SESSION_TTL_SEC = 8 * 60 * 60; // 8 jam
export const REMEMBER_TTL_SEC = 30 * 24 * 60 * 60; // 30 hari

const b64u = (buf) => Buffer.from(buf).toString('base64url');

const safeEqual = (a, b) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// ---------- Konfigurasi ----------

const getSecret = () => {
  const secret = process.env.SESSION_SECRET || '';
  return secret.length >= 32 ? secret : null;
};

const getUsers = () => {
  try {
    const users = JSON.parse(process.env.AUTH_USERS || '[]');
    return Array.isArray(users) ? users : [];
  } catch {
    return [];
  }
};

export const authConfigured = () => Boolean(getSecret()) && getUsers().length > 0;

// ---------- Kata sandi (scrypt) ----------

export const hashPassword = (password) => {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 32);
  return `scrypt$${b64u(salt)}$${b64u(hash)}`;
};

const verifyHash = (password, stored) => {
  const [scheme, salt, hash] = String(stored || '').split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64url');
  const actual = crypto.scryptSync(password, Buffer.from(salt, 'base64url'), expected.length);
  return crypto.timingSafeEqual(actual, expected);
};

// Hash pembanding agar waktu respons sama baik username ada maupun tidak.
const DUMMY_HASH = hashPassword('tidak-dipakai');

// Mengembalikan { username, role } bila cocok, selain itu null.
export const verifyCredentials = (username, password) => {
  const name = String(username || '').toLowerCase().trim();
  const user = getUsers().find((u) => String(u.username).toLowerCase() === name);
  const ok = verifyHash(String(password || ''), user ? user.passwordHash : DUMMY_HASH);
  return user && ok ? { username: String(user.username).toLowerCase(), role: user.role || 'Viewer' } : null;
};

// ---------- Sesi (cookie bertanda tangan HMAC) ----------

const sign = (payload, secret) => b64u(crypto.createHmac('sha256', secret).update(payload).digest());

export const createSessionToken = (user, ttlSec = SESSION_TTL_SEC) => {
  const secret = getSecret();
  const payload = b64u(JSON.stringify({ u: user.username, r: user.role, exp: Math.floor(Date.now() / 1000) + ttlSec }));
  return `${payload}.${sign(payload, secret)}`;
};

const parseCookies = (header) =>
  Object.fromEntries(
    String(header || '')
      .split(';')
      .map((part) => part.trim().split(/=(.*)/s))
      .filter(([k]) => k)
      .map(([k, v]) => [k, v ?? ''])
  );

// Mengembalikan { username, role } bila sesi sah dan belum kedaluwarsa, selain itu null.
export const getSession = (req) => {
  const secret = getSecret();
  const token = parseCookies(req.headers.cookie)[COOKIE_NAME];
  if (!secret || !token) return null;
  const [payload, signature] = token.split('.');
  if (!payload || !signature || !safeEqual(signature, sign(payload, secret))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (!data.exp || data.exp < Date.now() / 1000) return null;
    return { username: data.u, role: data.r };
  } catch {
    return null;
  }
};

const isHttps = (req) => req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production';

export const setSessionCookie = (req, res, token, ttlSec = SESSION_TTL_SEC) => {
  const flags = ['HttpOnly', 'SameSite=Strict', 'Path=/', `Max-Age=${ttlSec}`];
  if (isHttps(req)) flags.push('Secure');
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=${token}; ${flags.join('; ')}`);
};

export const clearSessionCookie = (req, res) => {
  const flags = ['HttpOnly', 'SameSite=Strict', 'Path=/', 'Max-Age=0'];
  if (isHttps(req)) flags.push('Secure');
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; ${flags.join('; ')}`);
};

// ---------- Perlindungan permintaan ----------

// Permintaan yang mengubah data hanya diterima dari halaman situs ini sendiri.
export const isSameOrigin = (req) => {
  const origin = req.headers.origin;
  if (!origin) return true; // bukan permintaan lintas-situs dari browser
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
};

export const clientIp = (req) =>
  String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();

// Pembatas laju sederhana di memori. Pada serverless tiap instance punya hitungan sendiri,
// jadi ini hanya lapisan dasar; untuk perlindungan penuh gunakan Vercel Firewall (rate limit).
const buckets = new Map();

export const rateLimit = (key, max, windowMs) => {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.reset <= now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return { ok: true, retryAfterSec: 0 };
  }
  bucket.count += 1;
  if (buckets.size > 5000) for (const [k, b] of buckets) if (b.reset <= now) buckets.delete(k);
  return bucket.count <= max
    ? { ok: true, retryAfterSec: 0 }
    : { ok: false, retryAfterSec: Math.ceil((bucket.reset - now) / 1000) };
};

export const resetRateLimit = (key) => buckets.delete(key);

export const noStore = (res) => res.setHeader('Cache-Control', 'no-store');
