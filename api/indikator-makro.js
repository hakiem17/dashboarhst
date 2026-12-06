// CRUD API untuk 8 Indikator Makro (Target & Realisasi per Tahun)
// GET    /api/indikator-makro             -> semua data + katalog 8 indikator (login apapun)
// POST   /api/indikator-makro             -> tambah / upsert data (khusus Administrator)
// PUT    /api/indikator-makro             -> ubah data berdasarkan id atau (kode, tahun) (khusus Administrator)
// DELETE /api/indikator-makro?id=<id>     -> hapus baris berdasarkan id (khusus Administrator)
//
// Penyimpanan:
//   - Otomatis memakai Supabase PostgreSQL (tabel public.indikator_makro_tahunan) bila SUPABASE_URL & SUPABASE_SECRET_KEY ada dan tabel sudah dibuat.
//   - Fallback otomatis ke file lokal data/indikator-makro.json bila tabel Supabase belum dibuat.
import fs from 'node:fs';
import path from 'node:path';
import { getSession, isSameOrigin, noStore } from './_lib/auth.js';
import { INDIKATOR_MAKRO_CATALOG, VALID_KODE_SET, buildSeedRows } from './_lib/indikatorMakroCatalog.js';

const TABLE = 'indikator_makro_tahunan';
const LOCAL_FILE = path.join(process.cwd(), 'data', 'indikator-makro.json');
const UPSTREAM_TIMEOUT_MS = 10000;

let memoryFallbackRows = null;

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
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { message: text };
  }
  return { ok: res.ok, status: res.status, data: json };
}

function isMissingTable(res) {
  const code = res?.data?.code || '';
  return res?.status === 404 || code === 'PGRST205' || code === '42P01';
}

// ---------- Penyimpanan Lokal (Fallback) ----------

function readLocalRows() {
  try {
    if (fs.existsSync(LOCAL_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_FILE, 'utf8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // pakai seed
  }
  if (!memoryFallbackRows) {
    memoryFallbackRows = buildSeedRows();
    writeLocalRows(memoryFallbackRows);
  }
  return memoryFallbackRows;
}

function writeLocalRows(rows) {
  memoryFallbackRows = rows;
  try {
    fs.mkdirSync(path.dirname(LOCAL_FILE), { recursive: true });
    fs.writeFileSync(LOCAL_FILE, JSON.stringify(rows, null, 2), 'utf8');
  } catch {
    // Di serverless read-only FS, tetap tersimpan di memoryFallbackRows selama instance aktif
  }
}

// ---------- Validasi & Normalisasi Input ----------

function parseNullableNumber(val, fieldName) {
  if (val === null || val === undefined || val === '') return { ok: true, value: null };
  const normalized = typeof val === 'string' ? val.trim().replace(',', '.') : val;
  const num = Number(normalized);
  if (!Number.isFinite(num)) {
    return { ok: false, error: `${fieldName} harus berupa angka yang valid.` };
  }
  return { ok: true, value: Math.round(num * 1000) / 1000 };
}

function validatePayload(body, { partial = false } = {}) {
  const kode = String(body?.kode || '').trim();
  if (!partial || body?.kode !== undefined) {
    if (!VALID_KODE_SET.has(kode)) {
      return { ok: false, error: 'Kode indikator tidak valid.' };
    }
  }

  let tahun;
  if (!partial || body?.tahun !== undefined) {
    tahun = Number.parseInt(String(body?.tahun ?? ''), 10);
    if (!Number.isInteger(tahun) || tahun < 2000 || tahun > 2100) {
      return { ok: false, error: 'Tahun harus berupa angka antara 2000 hingga 2100.' };
    }
  }

  const targetRes = parseNullableNumber(body?.target, 'Target');
  if (!targetRes.ok) return targetRes;

  const realRes = parseNullableNumber(body?.realisasi, 'Realisasi');
  if (!realRes.ok) return realRes;

  if (targetRes.value === null && realRes.value === null) {
    return { ok: false, error: 'Minimal salah satu nilai Target atau Realisasi harus diisi.' };
  }

  const catalog = INDIKATOR_MAKRO_CATALOG.find((c) => c.kode === kode);
  const sumber = String(body?.sumber ?? catalog?.sumberDefault ?? 'BPS Kabupaten HST')
    .trim()
    .slice(0, 120);
  const catatan = String(body?.catatan ?? '')
    .trim()
    .slice(0, 300);

  return {
    ok: true,
    record: {
      kode,
      tahun,
      target: targetRes.value,
      realisasi: realRes.value,
      sumber: sumber || catalog?.sumberDefault || 'BPS Kabupaten HST',
      catatan,
    },
  };
}

function normalizeRow(r) {
  return {
    id: Number(r.id),
    kode: String(r.kode),
    tahun: Number(r.tahun),
    target: r.target === null || r.target === undefined ? null : Number(r.target),
    realisasi: r.realisasi === null || r.realisasi === undefined ? null : Number(r.realisasi),
    sumber: String(r.sumber || ''),
    catatan: String(r.catatan || ''),
    updated_by: String(r.updated_by || 'admin'),
    updated_at: r.updated_at || null,
  };
}

function sortRows(rows) {
  const orderMap = new Map(INDIKATOR_MAKRO_CATALOG.map((c) => [c.kode, c.no]));
  return [...rows].sort((a, b) => {
    const oa = orderMap.get(a.kode) ?? 99;
    const ob = orderMap.get(b.kode) ?? 99;
    if (oa !== ob) return oa - ob;
    return a.tahun - b.tahun;
  });
}

// ---------- Handler Utama ----------

export default async function handler(req, res) {
  noStore(res);
  const session = getSession(req);
  if (!session) return res.status(401).json({ error: 'Sesi berakhir. Silakan masuk kembali.' });

  const sb = getSupabaseConfig();

  // ===== GET: Baca seluruh data 8 Indikator Makro =====
  if (req.method === 'GET') {
    if (sb) {
      const r = await sbRequest(sb, `${TABLE}?select=*&order=tahun.asc`);
      if (r.ok && Array.isArray(r.data)) {
        let rows = r.data.map(normalizeRow);
        // Auto-seed bila tabel sudah dibuat tapi masih kosong
        if (rows.length === 0) {
          const seedPayload = buildSeedRows().map(({ id, ...rest }) => rest);
          const ins = await sbRequest(sb, TABLE, {
            method: 'POST',
            body: seedPayload,
            prefer: 'return=representation',
          });
          if (ins.ok && Array.isArray(ins.data)) {
            rows = ins.data.map(normalizeRow);
          }
        }
        return res.status(200).json({
          storage: 'supabase',
          catalog: INDIKATOR_MAKRO_CATALOG,
          rows: sortRows(rows),
        });
      }
      if (!isMissingTable(r)) {
        console.error('[api/indikator-makro GET supabase]', r.status, r.data);
      }
    }

    const rows = sortRows(readLocalRows().map(normalizeRow));
    return res.status(200).json({
      storage: 'local',
      catalog: INDIKATOR_MAKRO_CATALOG,
      rows,
    });
  }

  // ===== Mutasi (POST / PUT / DELETE): Khusus Administrator =====
  if (!isSameOrigin(req)) return res.status(403).json({ error: 'Permintaan ditolak.' });
  if (session.role !== 'Administrator') {
    return res.status(403).json({ error: 'Hanya Administrator yang dapat mengubah data indikator makro.' });
  }

  // ===== POST: Tambah data tahun baru =====
  if (req.method === 'POST') {
    const check = validatePayload(req.body);
    if (!check.ok) return res.status(400).json({ error: check.error });

    const payload = {
      ...check.record,
      updated_by: session.username,
      updated_at: new Date().toISOString(),
    };

    if (sb) {
      const r = await sbRequest(sb, TABLE, {
        method: 'POST',
        body: payload,
        prefer: 'return=representation',
      });
      if (r.ok && Array.isArray(r.data) && r.data[0]) {
        return res.status(201).json({ storage: 'supabase', row: normalizeRow(r.data[0]) });
      }
      if (r.status === 409 || r.data?.code === '23505') {
        return res.status(409).json({
          error: `Data indikator untuk tahun ${payload.tahun} sudah ada. Gunakan Edit untuk memperbarui.`,
        });
      }
      if (!isMissingTable(r)) {
        console.error('[api/indikator-makro POST supabase]', r.status, r.data);
        return res.status(502).json({ error: 'Gagal menyimpan ke database Supabase.' });
      }
    }

    const rows = readLocalRows().map(normalizeRow);
    if (rows.some((r) => r.kode === payload.kode && r.tahun === payload.tahun)) {
      return res.status(409).json({
        error: `Data indikator untuk tahun ${payload.tahun} sudah ada. Gunakan Edit untuk memperbarui.`,
      });
    }
    const nextId = rows.reduce((max, r) => Math.max(max, r.id), 0) + 1;
    const created = normalizeRow({ id: nextId, ...payload });
    writeLocalRows(sortRows([...rows, created]));
    return res.status(201).json({ storage: 'local', row: created });
  }

  // ===== PUT: Perbarui data (Target / Realisasi / Sumber / Catatan) =====
  if (req.method === 'PUT') {
    const id = Number.parseInt(String(req.body?.id ?? ''), 10);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID data tidak valid.' });
    }
    const check = validatePayload(req.body);
    if (!check.ok) return res.status(400).json({ error: check.error });

    const payload = {
      ...check.record,
      updated_by: session.username,
      updated_at: new Date().toISOString(),
    };

    if (sb) {
      const r = await sbRequest(sb, `${TABLE}?id=eq.${id}`, {
        method: 'PATCH',
        body: payload,
        prefer: 'return=representation',
      });
      if (r.ok && Array.isArray(r.data)) {
        if (!r.data[0]) return res.status(404).json({ error: 'Data tidak ditemukan.' });
        return res.status(200).json({ storage: 'supabase', row: normalizeRow(r.data[0]) });
      }
      if (r.status === 409 || r.data?.code === '23505') {
        return res.status(409).json({
          error: `Kombinasi indikator & tahun ${payload.tahun} sudah terdaftar pada baris lain.`,
        });
      }
      if (!isMissingTable(r)) {
        console.error('[api/indikator-makro PUT supabase]', r.status, r.data);
        return res.status(502).json({ error: 'Gagal memperbarui data di Supabase.' });
      }
    }

    const rows = readLocalRows().map(normalizeRow);
    const idx = rows.findIndex((r) => r.id === id);
    if (idx < 0) return res.status(404).json({ error: 'Data tidak ditemukan.' });

    const duplicate = rows.some((r) => r.id !== id && r.kode === payload.kode && r.tahun === payload.tahun);
    if (duplicate) {
      return res.status(409).json({
        error: `Kombinasi indikator & tahun ${payload.tahun} sudah terdaftar pada baris lain.`,
      });
    }

    const updated = normalizeRow({ id, ...payload });
    rows[idx] = updated;
    writeLocalRows(sortRows(rows));
    return res.status(200).json({ storage: 'local', row: updated });
  }

  // ===== DELETE: Hapus baris data =====
  if (req.method === 'DELETE') {
    const urlObj = new URL(req.url || '/api/indikator-makro', 'http://localhost');
    const rawId = urlObj.searchParams.get('id') ?? req.body?.id;
    const id = Number.parseInt(String(rawId ?? ''), 10);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID data yang akan dihapus tidak valid.' });
    }

    if (sb) {
      const r = await sbRequest(sb, `${TABLE}?id=eq.${id}`, {
        method: 'DELETE',
        prefer: 'return=representation',
      });
      if (r.ok && Array.isArray(r.data)) {
        if (!r.data[0]) return res.status(404).json({ error: 'Data tidak ditemukan.' });
        return res.status(200).json({ storage: 'supabase', deletedId: id });
      }
      if (!isMissingTable(r)) {
        console.error('[api/indikator-makro DELETE supabase]', r.status, r.data);
        return res.status(502).json({ error: 'Gagal menghapus data di Supabase.' });
      }
    }

    const rows = readLocalRows().map(normalizeRow);
    const next = rows.filter((r) => r.id !== id);
    if (next.length === rows.length) {
      return res.status(404).json({ error: 'Data tidak ditemukan.' });
    }
    writeLocalRows(next);
    return res.status(200).json({ storage: 'local', deletedId: id });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
