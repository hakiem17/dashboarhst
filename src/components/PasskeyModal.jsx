import React, { useState, useEffect, useCallback } from 'react';
import {
  Fingerprint,
  X,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Smartphone,
  Database,
} from 'lucide-react';
import {
  isPasskeySupported,
  guessDeviceLabel,
  registerPasskey,
  listPasskeys,
  deletePasskey,
} from '../lib/passkeyClient';

function formatWaktu(iso) {
  if (!iso) return 'Belum pernah dipakai';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function PasskeyModal({ isOpen, onClose, currentUser }) {
  const [supported, setSupported] = useState(true);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [storage, setStorage] = useState('local');
  const [passkeys, setPasskeys] = useState([]);
  const [deviceLabel, setDeviceLabel] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadList = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listPasskeys();
      setPasskeys(Array.isArray(data.passkeys) ? data.passkeys : []);
      setStorage(data.storage || 'local');
    } catch (err) {
      setError(err.message || 'Gagal memuat daftar sidik jari.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setSuccess('');
    setError('');
    setDeviceLabel(guessDeviceLabel());
    isPasskeySupported().then(setSupported);
    loadList();
  }, [isOpen, loadList]);

  if (!isOpen) return null;

  const handleRegister = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await registerPasskey(deviceLabel);
      setSuccess('Sidik jari perangkat ini berhasil didaftarkan! Berikutnya Anda bisa masuk cukup dengan sidik jari.');
      await loadList();
    } catch (err) {
      setError(err.message || 'Gagal mendaftarkan sidik jari.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (credentialId) => {
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await deletePasskey(credentialId);
      setSuccess('Perangkat sidik jari dihapus.');
      await loadList();
    } catch (err) {
      setError(err.message || 'Gagal menghapus perangkat sidik jari.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
      onClick={() => !busy && onClose()}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-emerald-700 to-teal-700 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <Fingerprint className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold">Login Sidik Jari / Face ID</h3>
              <p className="text-xs text-emerald-100">
                Akun: <strong>{currentUser?.username}</strong> ({currentUser?.role})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => !busy && onClose()}
            aria-label="Tutup pengaturan sidik jari"
            className="press min-h-11 min-w-11 flex items-center justify-center rounded-xl hover:bg-white/15 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
          {!supported && (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>
                Perangkat atau browser ini belum mendukung autentikasi biometrik (Touch ID / Face ID / Sidik Jari). Pastikan memakai Safari/Chrome terbaru pada perangkat yang memiliki sensor sidik jari atau Face ID.
              </p>
            </div>
          )}

          {success && (
            <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 font-semibold flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Form Daftarkan Perangkat Ini */}
          <form onSubmit={handleRegister} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-3">
            <label htmlFor="passkey-device-label" className="font-bold text-slate-700 dark:text-slate-200 block">
              Nama Perangkat Ini
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="passkey-device-label"
                type="text"
                value={deviceLabel}
                onChange={(e) => setDeviceLabel(e.target.value)}
                disabled={busy || !supported}
                placeholder="cth: MacBook Touch ID / iPad Pimpinan"
                className="flex-1 min-h-11 px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={busy || !supported}
                className="press min-h-11 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs inline-flex items-center justify-center gap-2 shadow transition disabled:opacity-50 shrink-0"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                <span>Daftarkan Sidik Jari</span>
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Setelah terdaftar, Anda bisa langsung klik <strong>Masuk dengan Sidik Jari</strong> di halaman login tanpa perlu mengetik username atau password lagi.
            </p>
          </form>

          {/* Daftar Perangkat Terdaftar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-slate-700 dark:text-slate-200">
                Perangkat Terdaftar ({passkeys.length})
              </h4>
              <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <Database className="w-3.5 h-3.5" />
                {storage === 'supabase' ? 'Supabase DB' : 'Lokal'}
              </span>
            </div>

            {loading ? (
              <div className="py-6 flex items-center justify-center gap-2 text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
                <span>Memuat daftar perangkat…</span>
              </div>
            ) : passkeys.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-dashed border-slate-300 dark:border-slate-800 text-center text-slate-500 dark:text-slate-400">
                Belum ada sidik jari terdaftar untuk akun ini. Klik <strong>Daftarkan Sidik Jari</strong> di atas.
              </div>
            ) : (
              <div className="space-y-2">
                {passkeys.map((item) => (
                  <div
                    key={item.credential_id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <Smartphone className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-white truncate">{item.device_label}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Terdaftar: {formatWaktu(item.created_at)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.credential_id)}
                      disabled={busy}
                      aria-label={`Hapus ${item.device_label}`}
                      className="press min-h-11 min-w-11 flex items-center justify-center rounded-xl text-slate-500 hover:text-rose-500 hover:bg-rose-500/10 transition shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
