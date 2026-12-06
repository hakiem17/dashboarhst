import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Sun,
  Moon,
  Bell,
  UserCircle,
  Sparkles,
  Menu,
  X,
  LogOut,
  Fingerprint
} from 'lucide-react';
import { hstInfo } from '../data/mockData';
import SegmentedControl from './SegmentedControl';
import PasskeyModal from './PasskeyModal';
import { TAHUN_TERSEDIA } from '../data/dataTahun';

const YEAR_OPTIONS = TAHUN_TERSEDIA.map((t) => ({ value: t, label: t }));

const INITIAL_NOTIFICATIONS = [
  { id: 1, text: 'Laporan realisasi APBD Q2 2026 telah diperbarui BPKPD', time: '10m lalu', unread: true },
  { id: 2, text: 'Pembaruan harga harian bahan pokok Pasar Keramat Barabai', time: '1 jam lalu', unread: true },
  { id: 3, text: 'Capaian indikator Misi RPJMD 2026 telah disinkronisasi', time: '3 jam lalu', unread: false }
];

const iconButton =
  'press touch-target rounded-xl text-zinc-500 dark:text-slate-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-slate-800/70 transition';

export default function Navbar({
  darkMode,
  setDarkMode,
  activeYear,
  setActiveYear,
  onOpenAiCopilot,
  toggleSidebar,
  sidebarOpen,
  onGoHome,
  currentUser,
  onLogout
}) {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showPasskeyModal, setShowPasskeyModal] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const notifRef = useRef(null);

  const hasUnread = notifications.some((n) => n.unread);

  // Tutup dropdown notifikasi saat menyentuh di luarnya
  useEffect(() => {
    if (!showNotifications) return undefined;
    const onPointerDown = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setShowNotifications(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [showNotifications]);

  const searchInput = (
    <div className="relative w-full">
      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400 dark:text-slate-400" />
      <input
        type="text"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        placeholder="Cari dataset, indikator, kecamatan, atau program HST..."
        aria-label="Cari data"
        className="w-full min-h-11 pl-11 pr-4 text-base lg:text-sm bg-white dark:bg-slate-900/80 border border-zinc-200 dark:border-slate-700/70 rounded-full text-zinc-900 dark:text-slate-200 placeholder-zinc-400 dark:placeholder-slate-400 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/40 transition"
      />
    </div>
  );

  return (
    <header className="sticky top-0 z-40 w-full glass-panel border-b border-zinc-200/80 dark:border-slate-800/80 transition-colors duration-200">
      <div className="px-3 sm:px-4 lg:px-6 h-16 flex items-center justify-between gap-2 sm:gap-3">

        {/* Kiri: tombol menu & merek */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={toggleSidebar}
            className={iconButton}
            aria-label={sidebarOpen ? 'Sembunyikan menu' : 'Tampilkan menu'}
            aria-expanded={sidebarOpen}
          >
            {sidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6 text-emerald-500 dark:text-emerald-400" />}
          </button>

          <button
            onClick={onGoHome}
            className="press flex items-center gap-3 text-left min-h-11 focus:outline-none group rounded-xl pr-2 hover:bg-zinc-100 dark:hover:bg-slate-800/50 transition"
            aria-label="Kembali ke Home"
          >
            <div className="relative shrink-0 flex items-center justify-center w-10 h-10 rounded-xl bg-emerald-950/80 border border-emerald-500/30 p-1 shadow-glow-green">
              <img
                src={hstInfo.logoUrl}
                alt="Logo HST"
                className="w-full h-full object-contain filter drop-shadow"
                onError={(e) => {
                  e.target.onerror = null;
                  e.target.src = "https://placehold.co/100x100/166534/ffffff?text=HST";
                }}
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base tracking-tight text-zinc-900 dark:text-white whitespace-nowrap">
                  Dashboard <span className="text-emerald-600 dark:text-emerald-400">HST</span>
                </span>
                <span className="hidden xl:inline-block px-2 py-0.5 text-xs font-bold rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 whitespace-nowrap">
                  {hstInfo.tagline}
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-slate-400 hidden md:block whitespace-nowrap">
                Kabupaten Hulu Sungai Tengah
              </p>
            </div>
          </button>
        </div>

        {/* Tengah: pencarian (lanskap) */}
        <div className="flex-1 max-w-md hidden lg:block">{searchInput}</div>

        {/* Kanan: alat */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            onClick={() => setShowSearch((v) => !v)}
            className={`${iconButton} lg:hidden`}
            aria-label="Cari data"
            aria-expanded={showSearch}
          >
            <Search className="w-5 h-5" />
          </button>

          <button
            onClick={onOpenAiCopilot}
            aria-label="Buka Murakata AI"
            className="press touch-target gap-2 px-3 lg:px-4 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-semibold shadow-md shadow-emerald-900/30 transition whitespace-nowrap"
          >
            <Sparkles className="w-5 h-5" />
            <span className="hidden lg:inline">Murakata AI</span>
          </button>

          {YEAR_OPTIONS.length > 1 ? (
            <SegmentedControl
              ariaLabel="Tahun data"
              options={YEAR_OPTIONS}
              value={activeYear}
              onChange={setActiveYear}
            />
          ) : (
            // Hanya satu tahun tersedia: tampilkan lencana, bukan kontrol yang tidak berfungsi
            <span
              className="inline-flex items-center min-h-11 px-4 rounded-xl bg-emerald-600/10 dark:bg-emerald-600/20 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm font-bold whitespace-nowrap"
              aria-label={`Data tahun ${activeYear}`}
            >
              Tahun {activeYear}
            </span>
          )}

          <button
            onClick={() => setDarkMode(!darkMode)}
            className={iconButton}
            aria-label={darkMode ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
          >
            {darkMode ? <Sun className="w-5 h-5 text-amber-500" /> : <Moon className="w-5 h-5 text-indigo-500" />}
          </button>

          {/* Notifikasi */}
          <div className="relative" ref={notifRef}>
            <button
              onClick={() => setShowNotifications((v) => !v)}
              className={`${iconButton} relative`}
              aria-label="Notifikasi"
              aria-expanded={showNotifications}
            >
              <Bell className="w-5 h-5" />
              {hasUnread && <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-emerald-500 rounded-full ring-2 ring-white dark:ring-slate-950" />}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-[min(22rem,calc(100vw-1.5rem))] bg-white dark:bg-slate-900 border border-zinc-200 dark:border-slate-800 rounded-2xl shadow-2xl z-50 p-3">
                <div className="flex items-center justify-between border-b border-zinc-100 dark:border-slate-800 pb-2 mb-2">
                  <h4 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                    <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> Notifikasi Data
                  </h4>
                  <button
                    onClick={() => setNotifications((list) => list.map((n) => ({ ...n, unread: false })))}
                    className="press min-h-11 px-2 text-xs text-emerald-700 dark:text-emerald-400 font-semibold rounded-lg"
                  >
                    Tandai dibaca
                  </button>
                </div>
                <div className="space-y-2">
                  {notifications.map((n) => (
                    <div key={n.id} className={`p-3 rounded-xl text-sm ${n.unread ? 'bg-emerald-50/70 dark:bg-slate-800/80 border border-emerald-500/20' : 'bg-zinc-50 dark:bg-slate-900/50'}`}>
                      <p className="text-zinc-800 dark:text-slate-200 font-medium leading-snug">{n.text}</p>
                      <span className="text-xs text-zinc-500 dark:text-slate-400 mt-1 block">{n.time}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Pengaturan Sidik Jari / Passkey */}
          <button
            type="button"
            onClick={() => setShowPasskeyModal(true)}
            aria-label="Atur login sidik jari"
            title="Daftarkan / Kelola Sidik Jari"
            className={iconButton}
          >
            <Fingerprint className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          </button>

          {/* Pengguna & keluar */}
          <div className="hidden xl:flex items-center gap-2 px-3 min-h-11 rounded-xl bg-emerald-600/10 dark:bg-emerald-600/20 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-sm font-medium">
            <UserCircle className="w-5 h-5" />
            <span>{currentUser?.username || 'User'}</span>
          </div>
          <button
            onClick={onLogout}
            aria-label="Keluar dari sistem"
            className="press touch-target rounded-xl text-zinc-500 dark:text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Baris pencarian untuk portrait */}
      {showSearch && (
        <div className="lg:hidden px-3 sm:px-4 pb-3">{searchInput}</div>
      )}

      <PasskeyModal
        isOpen={showPasskeyModal}
        onClose={() => setShowPasskeyModal(false)}
        currentUser={currentUser}
      />
    </header>
  );
}
