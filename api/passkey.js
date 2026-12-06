// Endpoint Passkey / Sidik Jari (WebAuthn ES256) tanpa dependensi eksternal
// GET    /api/passkey                         -> daftar perangkat sidik jari milik user aktif
// DELETE /api/passkey?id=<credential_id>      -> hapus perangkat sidik jari milik user aktif
// POST   /api/passkey?action=register-options -> buat tantangan pendaftaran sidik jari (wajib login)
// POST   /api/passkey?action=register-verify  -> verifikasi & simpan public key perangkat (wajib login)
// POST   /api/passkey?action=login-options    -> buat tantangan login sidik jari (publik)
// POST   /api/passkey?action=login-verify     -> verifikasi tanda tangan sidik jari & buat sesi 30 hari
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  getSession,
  createSessionToken,
  setSessionCookie,
  REMEMBER_TTL_SEC,
  SESSION_TTL_SEC,
  isSameOrigin,
  clientIp,
  rateLimit,
  resetRateLimit,
  noStore,
} from './_lib/auth.js';

const TABLE = 'auth_passkeys';
const CHALLENGE_COOKIE = 'hst_webauthn_ch';
const CHALLENGE_TTL_SEC = 300; // 5 menit
const LOCAL_FILE = path.join(process.cwd(), 'data', 'passkeys.json');
const UPSTREAM_TIMEOUT_MS = 10000;

let memoryFallback = null;

const b64u = (buf) => Buffer.from(buf).toString('base64url');
const fromB64u = (str) => Buffer.from(String(str || ''), 'base64url');
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest();

function safeEqual(a, b) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function getSecret() {
  const s = process.env.SESSION_SECRET || '';
  return s.length >= 32 ? s : null;
}

function getRpId(req) {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost')
    .split(',')[0]
    .trim();
  return host.replace(/:\d+$/, '').toLowerCase();
}

function getExpectedOrigin(req) {
  if (req.headers.origin) return req.headers.origin;
  const proto = req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production' ? 'https' : 'http';
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost').split(',')[0].trim();
  return `${proto}://${host}`;
}

function parseCookies(header) {
  return Object.fromEntries(
    String(header || '')
      .split(';')
      .map((part) => part.trim().split(/=(.*)/s))
      .filter(([k]) => k)
      .map(([k, v]) => [k, v ?? ''])
  );
}

function appendSetCookie(res, cookieValue) {
  const prev = typeof res.getHeader === 'function' ? res.getHeader('Set-Cookie') : undefined;
  if (!prev) {
    res.setHeader('Set-Cookie', cookieValue);
  } else if (Array.isArray(prev)) {
    res.setHeader('Set-Cookie', [...prev, cookieValue]);
  } else {
    res.setHeader('Set-Cookie', [prev, cookieValue]);
  }
}

function isHttps(req) {
  return req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production';
}

function setChallengeCookie(req, res, data) {
  const secret = getSecret();
  const payload = b64u(JSON.stringify({ ...data, exp: Math.floor(Date.now() / 1000) + CHALLENGE_TTL_SEC }));
  const sig = b64u(crypto.createHmac('sha256', secret).update(payload).digest());
  const flags = ['HttpOnly', 'SameSite=Strict', 'Path=/', `Max-Age=${CHALLENGE_TTL_SEC}`];
  if (isHttps(req)) flags.push('Secure');
  appendSetCookie(res, `${CHALLENGE_COOKIE}=${payload}.${sig}; ${flags.join('; ')}`);
}

function clearChallengeCookie(req, res) {
  const flags = ['HttpOnly', 'SameSite=Strict', 'Path=/', 'Max-Age=0'];
  if (isHttps(req)) flags.push('Secure');
  appendSetCookie(res, `${CHALLENGE_COOKIE}=; ${flags.join('; ')}`);
}

function readChallengeCookie(req) {
  const secret = getSecret();
  const raw = parseCookies(req.headers.cookie)[CHALLENGE_COOKIE];
  if (!secret || !raw) return null;
  const [payload, sig] = raw.split('.');
  if (!payload || !sig) return null;
  const expectedSig = b64u(crypto.createHmac('sha256', secret).update(payload).digest());
  if (!safeEqual(sig, expectedSig)) return null;
  try {
    const data = JSON.parse(fromB64u(payload).toString('utf8'));
    if (!data.exp || data.exp < Date.now() / 1000) return null;
    return data;
  } catch {
    return null;
  }
}

// ---------- Penyimpanan: Supabase + Fallback Lokal ----------

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '').trim();
  const key = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return url && key ? { url, key } : null;
}

async function sbRequest(cfg, endpoint, { method = 'GET', body, prefer } = {}) {
  const headers = {
    apikey: cfg.key,
    Authorization: `Bearer ${cfg.key}`,
    'Content-Type': 'application/json',
  };
  if (prefer) headers.Prefer = prefer;
  const res = await fetch(`${cfg.url}/rest/v1/${endpoint}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }
  return { ok: res.ok, status: res.status, data };
}

const isMissingTable = (r) => r?.status === 404 || r?.data?.code === 'PGRST205' || r?.data?.code === '42P01';

function readLocalList() {
  try {
    if (fs.existsSync(LOCAL_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_FILE, 'utf8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // abaikan
  }
  return memoryFallback || [];
}

function writeLocalList(list) {
  memoryFallback = list;
  try {
    fs.mkdirSync(path.dirname(LOCAL_FILE), { recursive: true });
    fs.writeFileSync(LOCAL_FILE, JSON.stringify(list, null, 2), 'utf8');
  } catch {
    // read-only FS fallback di memori
  }
}

async function storeListByUser(username) {
  const sb = getSupabaseConfig();
  if (sb) {
    const r = await sbRequest(
      sb,
      `${TABLE}?username=eq.${encodeURIComponent(username)}&select=credential_id,username,role,device_label,created_at,last_used_at&order=created_at.desc`
    );
    if (r.ok && Array.isArray(r.data)) return { storage: 'supabase', list: r.data };
    if (!isMissingTable(r)) console.error('[api/passkey list supabase]', r.status, r.data);
  }
  return {
    storage: 'local',
    list: readLocalList()
      .filter((item) => item.username === username)
      .map(({ public_key_spki, ...safe }) => safe),
  };
}

async function storeFindByCredentialId(credentialId) {
  const sb = getSupabaseConfig();
  if (sb) {
    const r = await sbRequest(sb, `${TABLE}?credential_id=eq.${encodeURIComponent(credentialId)}&select=*&limit=1`);
    if (r.ok && Array.isArray(r.data)) return { storage: 'supabase', item: r.data[0] || null };
    if (!isMissingTable(r)) console.error('[api/passkey find supabase]', r.status, r.data);
  }
  const found = readLocalList().find((item) => item.credential_id === credentialId) || null;
  return { storage: 'local', item: found };
}

async function storeSaveCredential(record) {
  const sb = getSupabaseConfig();
  if (sb) {
    const r = await sbRequest(sb, TABLE, {
      method: 'POST',
      body: record,
      prefer: 'return=representation',
    });
    if (r.ok) return { storage: 'supabase' };
    if (!isMissingTable(r)) {
      console.error('[api/passkey save supabase]', r.status, r.data);
      throw new Error('Gagal menyimpan passkey ke Supabase.');
    }
  }
  const list = readLocalList().filter((x) => x.credential_id !== record.credential_id);
  writeLocalList([record, ...list]);
  return { storage: 'local' };
}

async function storeUpdateUsage(credentialId, counter) {
  const now = new Date().toISOString();
  const sb = getSupabaseConfig();
  if (sb) {
    const r = await sbRequest(sb, `${TABLE}?credential_id=eq.${encodeURIComponent(credentialId)}`, {
      method: 'PATCH',
      body: { counter, last_used_at: now },
    });
    if (r.ok) return;
    if (!isMissingTable(r)) console.error('[api/passkey update supabase]', r.status, r.data);
  }
  const list = readLocalList().map((x) =>
    x.credential_id === credentialId ? { ...x, counter, last_used_at: now } : x
  );
  writeLocalList(list);
}

async function storeDeleteCredential(credentialId, username) {
  const sb = getSupabaseConfig();
  if (sb) {
    const r = await sbRequest(
      sb,
      `${TABLE}?credential_id=eq.${encodeURIComponent(credentialId)}&username=eq.${encodeURIComponent(username)}`,
      { method: 'DELETE', prefer: 'return=representation' }
    );
    if (r.ok && Array.isArray(r.data)) return { storage: 'supabase', deleted: r.data.length > 0 };
    if (!isMissingTable(r)) console.error('[api/passkey delete supabase]', r.status, r.data);
  }
  const list = readLocalList();
  const next = list.filter((x) => !(x.credential_id === credentialId && x.username === username));
  writeLocalList(next);
  return { storage: 'local', deleted: next.length < list.length };
}

// ---------- Verifikasi Struktur WebAuthn ----------

function verifyClientData(clientDataB64, expectedType, expectedChallenge, expectedOrigin) {
  let buf;
  let parsed;
  try {
    buf = fromB64u(clientDataB64);
    parsed = JSON.parse(buf.toString('utf8'));
  } catch {
    return { ok: false, error: 'clientDataJSON tidak valid.' };
  }
  if (parsed.type !== expectedType) return { ok: false, error: 'Tipe WebAuthn tidak cocok.' };
  if (!safeEqual(String(parsed.challenge || ''), expectedChallenge)) {
    return { ok: false, error: 'Tantangan sidik jari kedaluwarsa atau tidak cocok.' };
  }
  if (parsed.origin !== expectedOrigin) {
    return { ok: false, error: 'Origin perangkat tidak cocok.' };
  }
  return { ok: true, buf };
}

function parseAuthData(authDataB64, expectedRpId) {
  const buf = fromB64u(authDataB64);
  if (buf.length < 37) return { ok: false, error: 'authenticatorData terlalu pendek.' };
  const rpIdHash = buf.subarray(0, 32);
  const expectedHash = sha256(Buffer.from(expectedRpId, 'utf8'));
  if (!safeEqual(rpIdHash, expectedHash)) {
    return { ok: false, error: 'Domain (RP ID) passkey tidak cocok.' };
  }
  const flags = buf[32];
  const userPresent = Boolean(flags & 0x01);
  if (!userPresent) return { ok: false, error: 'Kehadiran pengguna tidak terverifikasi.' };
  const counter = buf.readUInt32BE(33);
  return { ok: true, buf, counter, flags };
}

// ---------- Handler Utama ----------

export default async function handler(req, res) {
  noStore(res);
  if (!getSecret()) {
    return res.status(503).json({ error: 'SESSION_SECRET belum dikonfigurasi di server.' });
  }

  const urlObj = new URL(req.url || '/api/passkey', 'http://localhost');
  const action = urlObj.searchParams.get('action') || '';

  // GET: daftar passkey milik pengguna aktif
  if (req.method === 'GET') {
    const session = getSession(req);
    if (!session) return res.status(401).json({ error: 'Sesi berakhir. Silakan masuk kembali.' });
    const { storage, list } = await storeListByUser(session.username);
    return res.status(200).json({ storage, passkeys: list });
  }

  // DELETE: hapus passkey milik pengguna aktif
  if (req.method === 'DELETE') {
    if (!isSameOrigin(req)) return res.status(403).json({ error: 'Permintaan ditolak.' });
    const session = getSession(req);
    if (!session) return res.status(401).json({ error: 'Sesi berakhir. Silakan masuk kembali.' });
    const id = urlObj.searchParams.get('id') || req.body?.credentialId || '';
    if (!id) return res.status(400).json({ error: 'ID perangkat tidak valid.' });
    const result = await storeDeleteCredential(id, session.username);
    if (!result.deleted) return res.status(404).json({ error: 'Perangkat sidik jari tidak ditemukan.' });
    return res.status(200).json({ ok: true, storage: result.storage });
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!isSameOrigin(req)) return res.status(403).json({ error: 'Permintaan ditolak.' });

  const rpId = getRpId(req);
  const expectedOrigin = getExpectedOrigin(req);

  // 1. Opsi pendaftaran sidik jari (wajib sudah login dengan password)
  if (action === 'register-options') {
    const session = getSession(req);
    if (!session) return res.status(401).json({ error: 'Silakan login terlebih dahulu untuk mendaftarkan sidik jari.' });

    const challenge = b64u(crypto.randomBytes(32));
    setChallengeCookie(req, res, { kind: 'register', ch: challenge, rpId, u: session.username });

    const { list } = await storeListByUser(session.username);

    return res.status(200).json({
      challenge,
      rp: { name: 'Dashboard HST — Murakata', id: rpId },
      user: {
        id: b64u(Buffer.from(`hst-user:${session.username}`, 'utf8')),
        name: session.username,
        displayName: `${session.username} (${session.role})`,
      },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }], // ES256 (ECDSA P-256)
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        residentKey: 'required',
        requireResidentKey: true,
        userVerification: 'required',
      },
      excludeCredentials: list.map((item) => ({ type: 'public-key', id: item.credential_id })),
      timeout: 60000,
      attestation: 'none',
    });
  }

  // 2. Verifikasi & simpan public key perangkat
  if (action === 'register-verify') {
    const session = getSession(req);
    if (!session) return res.status(401).json({ error: 'Sesi berakhir. Silakan masuk kembali.' });

    const chData = readChallengeCookie(req);
    clearChallengeCookie(req, res);
    if (!chData || chData.kind !== 'register' || chData.u !== session.username) {
      return res.status(400).json({ error: 'Sesi pendaftaran sidik jari kedaluwarsa. Silakan ulangi.' });
    }

    const { credentialId, clientDataJSON, authenticatorData, publicKeySpki, deviceLabel } = req.body || {};
    if (!credentialId || !clientDataJSON || !authenticatorData || !publicKeySpki) {
      return res.status(400).json({ error: 'Data sidik jari tidak lengkap.' });
    }

    const cd = verifyClientData(clientDataJSON, 'webauthn.create', chData.ch, expectedOrigin);
    if (!cd.ok) return res.status(400).json({ error: cd.error });

    const ad = parseAuthData(authenticatorData, chData.rpId);
    if (!ad.ok) return res.status(400).json({ error: ad.error });

    // Validasi bahwa publicKeySpki adalah kunci publik ECDSA (ES256) yang sah
    try {
      const pubKey = crypto.createPublicKey({ key: fromB64u(publicKeySpki), format: 'der', type: 'spki' });
      if (pubKey.asymmetricKeyType !== 'ec') {
        return res.status(400).json({ error: 'Algoritma kunci tidak didukung (hanya ES256).' });
      }
    } catch {
      return res.status(400).json({ error: 'Format kunci publik perangkat tidak valid.' });
    }

    const label = String(deviceLabel || 'Perangkat Sidik Jari').trim().slice(0, 80) || 'Perangkat Sidik Jari';
    const record = {
      credential_id: String(credentialId),
      username: session.username,
      role: session.role,
      public_key_spki: String(publicKeySpki),
      counter: ad.counter,
      device_label: label,
      created_at: new Date().toISOString(),
      last_used_at: null,
    };

    try {
      const saved = await storeSaveCredential(record);
      return res.status(201).json({
        ok: true,
        storage: saved.storage,
        passkey: {
          credential_id: record.credential_id,
          device_label: record.device_label,
          created_at: record.created_at,
        },
      });
    } catch (err) {
      return res.status(502).json({ error: err.message || 'Gagal menyimpan sidik jari.' });
    }
  }

  // 3. Opsi login sidik jari (publik — tanpa perlu ketik username)
  if (action === 'login-options') {
    const challenge = b64u(crypto.randomBytes(32));
    setChallengeCookie(req, res, { kind: 'login', ch: challenge, rpId });
    return res.status(200).json({
      challenge,
      rpId,
      userVerification: 'required',
      timeout: 60000,
    });
  }

  // 4. Verifikasi tanda tangan sidik jari & buat sesi login
  if (action === 'login-verify') {
    const rlKey = `passkey:${clientIp(req)}`;
    const limit = rateLimit(rlKey, 15, 15 * 60 * 1000);
    if (!limit.ok) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      return res.status(429).json({ error: 'Terlalu banyak percobaan. Coba beberapa menit lagi.' });
    }

    const chData = readChallengeCookie(req);
    clearChallengeCookie(req, res);
    if (!chData || chData.kind !== 'login') {
      return res.status(400).json({ error: 'Sesi verifikasi sidik jari kedaluwarsa. Silakan coba lagi.' });
    }

    const { credentialId, clientDataJSON, authenticatorData, signature, rememberMe = true } = req.body || {};
    if (!credentialId || !clientDataJSON || !authenticatorData || !signature) {
      return res.status(400).json({ error: 'Respons verifikasi sidik jari tidak lengkap.' });
    }

    const cd = verifyClientData(clientDataJSON, 'webauthn.get', chData.ch, expectedOrigin);
    if (!cd.ok) return res.status(400).json({ error: cd.error });

    const ad = parseAuthData(authenticatorData, chData.rpId);
    if (!ad.ok) return res.status(400).json({ error: ad.error });

    const { item } = await storeFindByCredentialId(String(credentialId));
    if (!item) {
      return res.status(401).json({
        error: 'Sidik jari belum terdaftar di server ini. Silakan login dengan password lalu daftarkan sidik jari Anda.',
      });
    }

    // Verifikasi tanda tangan kriptografi ES256: sign(authenticatorData || sha256(clientDataJSON))
    let verified = false;
    try {
      const pubKey = crypto.createPublicKey({ key: fromB64u(item.public_key_spki), format: 'der', type: 'spki' });
      const signedBytes = Buffer.concat([ad.buf, sha256(cd.buf)]);
      verified = crypto.verify('sha256', signedBytes, pubKey, fromB64u(signature));
    } catch {
      verified = false;
    }

    if (!verified) {
      return res.status(401).json({ error: 'Verifikasi sidik jari gagal.' });
    }

    // Cek anti-replay counter (bila perangkat mendukung counter > 0)
    const prevCounter = Number(item.counter || 0);
    if (prevCounter > 0 && ad.counter > 0 && ad.counter <= prevCounter) {
      return res.status(401).json({ error: 'Perangkat sidik jari ditolak (counter tidak valid).' });
    }

    await storeUpdateUsage(item.credential_id, ad.counter);
    resetRateLimit(rlKey);

    const user = { username: item.username, role: item.role || 'Viewer' };
    const ttlSec = rememberMe ? REMEMBER_TTL_SEC : SESSION_TTL_SEC;
    setSessionCookie(req, res, createSessionToken(user, ttlSec), ttlSec);
    return res.status(200).json({ user });
  }

  return res.status(400).json({ error: 'Parameter action tidak dikenal.' });
}
