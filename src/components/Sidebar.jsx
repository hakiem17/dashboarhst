import React, { useState, useEffect, useRef } from 'react';
import {
  Home,
  MapPin,
  PhoneCall,
  TrendingUp,
  Layers,
  Map,
  PieChart,
  ChevronDown,
  ChevronUp,
  X,
  ShieldCheck,
  ShoppingBag,
  Newspaper
} from 'lucide-react';

// `short` = label singkat untuk rail (lanskap). Badge ditampilkan sebagai titik di rail.
const MENU_ITEMS = [
  { id: 'home', label: 'Home', short: 'Home', icon: Home, type: 'link' },
  { id: 'profil', label: 'Profil Daerah HST', short: 'Profil', icon: MapPin, type: 'link' },
  {
    id: 'strategis-parent',
    label: 'Data Strategis',
    short: 'Strategis',
    icon: TrendingUp,
    type: 'parent',
    subItems: [
      { id: 'strategis', label: 'Indikator Makro' },
      { id: 'misi-1', label: 'Misi 1 — Perubahan Sosial Masyarakat' },
      { id: 'misi-2', label: 'Misi 2 — Perubahan Perekonomian Daerah' },
      { id: 'misi-3', label: 'Misi 3 — Infrastruktur Pelayanan Publik' },
      { id: 'misi-4', label: 'Misi 4 — Tata Kelola Pemerintahan' }
    ]
  },
  {
    id: 'sektoral-parent',
    label: 'Data Sektoral',
    short: 'Sektoral',
    icon: Layers,
    type: 'parent',
    subItems: [{ id: 'sektoral', label: 'Profil Sektoral OPD' }]
  },
  { id: 'peta', label: 'Peta Administrasi', short: 'Peta', icon: Map, type: 'link', badge: 'GIS' },
  {
    id: 'tpid-parent',
    label: 'Harga Pangan & TPID',
    short: 'Pangan',
    icon: ShoppingBag,
    type: 'parent',
    subItems: [
      { id: 'tpid-harga', label: 'Harga Harian Bapokting' },
      { id: 'tpid-inflasi', label: 'Tren Inflasi Daerah' }
    ]
  },
  {
    id: 'apbd-parent',
    label: 'APBD Tahun Berjalan',
    short: 'APBD',
    icon: PieChart,
    type: 'parent',
    subItems: [
      { id: 'apbd-ringkasan', label: 'Ringkasan APBD' },
      { id: 'apbd-belanja', label: 'Realisasi Belanja OPD' },
      { id: 'apbd-pendapatan', label: 'Realisasi Pendapatan OPD' }
    ]
  },
  { id: '112', label: 'Pengaduan & 112', short: '112', icon: PhoneCall, type: 'link', badge: 'Live' },
  { id: 'berita', label: 'Pemantauan Berita', short: 'Berita', icon: Newspaper, type: 'link', badge: 'Live' }
];

const isParentActive = (item, activeTab) => item.subItems.some((sub) => sub.id === activeTab);

export default function Sidebar({ activeTab, setActiveTab, sidebarOpen, setSidebarOpen, isRail }) {
  // Kelompok yang terbuka di laci (default sama seperti sebelumnya)
  const [openGroups, setOpenGroups] = useState({
    'strategis-parent': true,
    'sektoral-parent': false,
    'tpid-parent': false,
    'apbd-parent': true
  });
  // Panel sub-menu yang melayang di sebelah rail
  const [flyoutId, setFlyoutId] = useState(null);
  const railRef = useRef(null);

  // Tutup flyout saat menyentuh di luar rail/panelnya, atau saat bukan mode rail
  useEffect(() => {
    if (!flyoutId) return undefined;
    const onPointerDown = (e) => {
      if (railRef.current && !railRef.current.contains(e.target)) setFlyoutId(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [flyoutId]);

  useEffect(() => {
    if (!isRail) setFlyoutId(null);
  }, [isRail]);

  const goTo = (id) => {
    setActiveTab(id);
    setFlyoutId(null);
    setSidebarOpen(false);
  };

  const flyoutItem = MENU_ITEMS.find((item) => item.id === flyoutId);

  return (
    <>
      {/* ===== RAIL (lanskap, ≥1024px) ===== */}
      {isRail && (
        <aside
          ref={railRef}
          className="relative shrink-0 w-[84px] bg-white dark:bg-slate-950/95 border-r border-zinc-200 dark:border-slate-800/80 flex flex-col z-20"
          aria-label="Navigasi utama"
        >
          <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-1.5">
            {MENU_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.type === 'link' ? activeTab === item.id : isParentActive(item, activeTab);
              const flyoutOpen = flyoutId === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => (item.type === 'link' ? goTo(item.id) : setFlyoutId(flyoutOpen ? null : item.id))}
                  aria-label={item.badge ? `${item.label} (${item.badge})` : item.label}
                  aria-current={active ? 'page' : undefined}
                  aria-expanded={item.type === 'parent' ? flyoutOpen : undefined}
                  className={`press relative w-full min-h-[4.25rem] flex flex-col items-center justify-center gap-1 rounded-2xl px-1 py-2 transition-colors ${
                    active
                      ? 'bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-lg shadow-emerald-950/40'
                      : flyoutOpen
                        ? 'bg-zinc-100 dark:bg-slate-800 text-zinc-900 dark:text-white'
                        : 'text-zinc-600 dark:text-slate-300 hover:bg-zinc-100 dark:hover:bg-slate-900'
                  }`}
                >
                  <span className="relative">
                    <Icon className="w-6 h-6" />
                    {item.badge && (
                      <span
                        className={`absolute -top-1 -right-1.5 w-2.5 h-2.5 rounded-full ring-2 ${
                          item.badge === 'Live' ? 'bg-red-500 animate-pulse' : 'bg-emerald-400'
                        } ${active ? 'ring-emerald-700' : 'ring-white dark:ring-slate-950'}`}
                      />
                    )}
                  </span>
                  <span className="text-xs font-semibold leading-tight">{item.short}</span>
                </button>
              );
            })}
          </nav>

          <div className="shrink-0 flex justify-center py-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true">
            <ShieldCheck className="w-5 h-5" />
          </div>

          {/* Panel sub-menu */}
          {flyoutItem && flyoutItem.type === 'parent' && (
            <div className="absolute left-full top-0 h-full w-80 bg-white dark:bg-slate-950 border-r border-zinc-200 dark:border-slate-800 shadow-2xl p-4 overflow-y-auto">
              <h3 className="px-2 pb-3 text-sm font-extrabold text-zinc-900 dark:text-white flex items-center gap-2">
                <flyoutItem.icon className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                {flyoutItem.label}
              </h3>
              <div className="space-y-1.5">
                {flyoutItem.subItems.map((sub) => {
                  const selected = activeTab === sub.id;
                  return (
                    <button
                      key={sub.id}
                      onClick={() => goTo(sub.id)}
                      aria-current={selected ? 'page' : undefined}
                      className={`press w-full text-left min-h-12 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                        selected
                          ? 'bg-gradient-to-r from-emerald-600 to-teal-700 text-white shadow'
                          : 'text-zinc-700 dark:text-slate-200 hover:bg-zinc-100 dark:hover:bg-slate-900'
                      }`}
                    >
                      {sub.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      )}

      {/* ===== LATAR LACI ===== */}
      <div
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
        className={`fixed inset-x-0 bottom-0 top-16 bg-slate-950/70 backdrop-blur-sm z-30 transition-opacity duration-300 ${
          sidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* ===== LACI (portrait, atau menu berlabel penuh di lanskap) ===== */}
      <aside
        aria-label="Menu lengkap"
        aria-hidden={!sidebarOpen}
        className={`fixed top-16 left-0 h-[calc(100vh-4rem)] w-80 max-w-[85vw] bg-white dark:bg-slate-950 border-r border-zinc-200 dark:border-slate-800/80 z-40 shadow-2xl transition-[transform,visibility] duration-300 ${
          sidebarOpen ? 'translate-x-0 visible' : '-translate-x-full invisible'
        }`}
      >
        <div className="flex flex-col h-full">
          <div className="px-4 pt-3 pb-1 flex items-center justify-between">
            <p className="text-xs font-bold tracking-wider text-zinc-500 dark:text-slate-400 uppercase">
              Menu Utama Dashboard HST
            </p>
            <button
              onClick={() => setSidebarOpen(false)}
              className="press touch-target rounded-xl text-zinc-500 dark:text-slate-400 hover:bg-zinc-100 dark:hover:bg-slate-800 transition"
              aria-label="Tutup menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="flex-1 px-3 space-y-1 overflow-y-auto py-2">
            {MENU_ITEMS.map((item) => {
              const Icon = item.icon;

              if (item.type === 'link') {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => goTo(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`press w-full min-h-12 flex items-center justify-between px-4 rounded-xl text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-700 text-white shadow-lg shadow-emerald-950/40'
                        : 'text-zinc-700 dark:text-slate-200 hover:bg-zinc-100 dark:hover:bg-slate-900/80'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className={`w-5 h-5 ${active ? 'text-white' : 'text-zinc-500 dark:text-slate-400'}`} />
                      {item.label}
                    </span>
                    {item.badge && (
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-full uppercase tracking-wider border ${
                          active
                            ? 'bg-white/20 text-white border-white/30'
                            : 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              }

              const subActive = isParentActive(item, activeTab);
              const open = openGroups[item.id];
              return (
                <div key={item.id} className="space-y-1">
                  <button
                    onClick={() => setOpenGroups((g) => ({ ...g, [item.id]: !g[item.id] }))}
                    aria-expanded={open}
                    className={`press w-full min-h-12 flex items-center justify-between px-4 rounded-xl text-sm font-semibold transition-colors ${
                      subActive
                        ? 'text-zinc-900 dark:text-white bg-zinc-100 dark:bg-slate-900/60'
                        : 'text-zinc-700 dark:text-slate-200 hover:bg-zinc-100 dark:hover:bg-slate-900/80'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className={`w-5 h-5 ${subActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-500 dark:text-slate-400'}`} />
                      {item.label}
                    </span>
                    {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>

                  {open && (
                    <div className="pl-6 space-y-1">
                      {item.subItems.map((sub) => {
                        const selected = activeTab === sub.id;
                        return (
                          <button
                            key={sub.id}
                            onClick={() => goTo(sub.id)}
                            aria-current={selected ? 'page' : undefined}
                            className={`press w-full text-left min-h-11 px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                              selected
                                ? 'bg-gradient-to-r from-emerald-600 to-teal-700 text-white font-bold shadow'
                                : 'text-zinc-600 dark:text-slate-300 hover:bg-zinc-100 dark:hover:bg-slate-900/60'
                            }`}
                          >
                            {sub.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <div className="p-4 m-3 rounded-2xl bg-gradient-to-br from-emerald-50 to-white dark:from-emerald-950/60 dark:to-slate-900 border border-emerald-200 dark:border-emerald-500/20 text-center shrink-0">
            <div className="flex items-center justify-center w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 mx-auto mb-2">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h5 className="text-sm font-bold text-zinc-800 dark:text-slate-200">Satu Data Indonesia</h5>
            <p className="text-xs text-zinc-500 dark:text-slate-400 mt-0.5">Diskominfo SP HST</p>
            <div className="mt-2 text-xs text-emerald-700 dark:text-emerald-400 font-semibold bg-emerald-100 dark:bg-emerald-950/80 py-1.5 px-2 rounded-lg border border-emerald-300 dark:border-emerald-800/40">
              #HST_MURAKATA
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
