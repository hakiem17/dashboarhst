// POST /api/logout  ->  menghapus cookie sesi
import { clearSessionCookie, isSameOrigin, noStore } from './_lib/auth.js';

export default function handler(req, res) {
  noStore(res);
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!isSameOrigin(req)) return res.status(403).json({ error: 'Permintaan ditolak.' });
  clearSessionCookie(req, res);
  return res.status(200).json({ ok: true });
}
