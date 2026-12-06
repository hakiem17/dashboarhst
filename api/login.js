// POST /api/login  { username, password }  ->  { user } + cookie sesi HttpOnly
import {
  authConfigured,
  verifyCredentials,
  createSessionToken,
  setSessionCookie,
  SESSION_TTL_SEC,
  REMEMBER_TTL_SEC,
  isSameOrigin,
  clientIp,
  rateLimit,
  resetRateLimit,
  noStore,
} from './_lib/auth.js';

const MAX_ATTEMPTS = 10;
const WINDOW_MS = 15 * 60 * 1000;

export default function handler(req, res) {
  noStore(res);
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!isSameOrigin(req)) return res.status(403).json({ error: 'Permintaan ditolak.' });
  if (!authConfigured()) {
    console.error('Auth belum dikonfigurasi: set SESSION_SECRET (>=32 karakter) dan AUTH_USERS.');
    return res.status(503).json({ error: 'Autentikasi belum dikonfigurasi di server.' });
  }

  const key = `login:${clientIp(req)}`;
  const limit = rateLimit(key, MAX_ATTEMPTS, WINDOW_MS);
  if (!limit.ok) {
    res.setHeader('Retry-After', String(limit.retryAfterSec));
    return res.status(429).json({ error: 'Terlalu banyak percobaan masuk. Coba lagi beberapa menit lagi.' });
  }

  const { username, password, rememberMe } = req.body || {};
  const user = verifyCredentials(username, password);
  if (!user) return res.status(401).json({ error: 'Username atau password salah.' });

  const ttlSec = rememberMe ? REMEMBER_TTL_SEC : SESSION_TTL_SEC;
  resetRateLimit(key);
  setSessionCookie(req, res, createSessionToken(user, ttlSec), ttlSec);
  return res.status(200).json({ user });
}
