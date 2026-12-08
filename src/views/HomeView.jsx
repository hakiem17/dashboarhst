import React, { Suspense, lazy } from 'react';
import {
  Minus,
  TrendingUp,
  TrendingDown,
  ChevronRight,
  Newspaper,
  DollarSign,
  Map as MapIcon,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { getDataTahun, formatRupiahRingkas } from '../data/dataTahun';
import { useBeritaHst, formatTanggalBerita } from '../lib/useBeritaHst';
import { useIndikatorMakro } from '../lib/useIndikatorMakro';
import { misiBupatiData } from '../data/mockData';

const HomeMapCard = lazy(() => import('../components/HomeMapCard'));

// Hook animasi count-up untuk angka KPI
function useCountUp(target, duration = 1400) {
  const [val, setVal] = React.useState(0);
  React.useEffect(() => {
    let raf;
    const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(Math.max((t - t0) / duration, 0), 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(target * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return val;
}

// Render nilai KPI (string format id-ID) dengan animasi count-up
function AnimatedNumber({ value }) {
  const target = parseFloat(value.replace(/\./g, '').replace(',', '.'));
  const decimals = (value.split(',')[1] || '').length;
  const animated = useCountUp(target);
  return <>{animated.toLocaleString('id-ID', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}</>;
}

// Sparkline mini sebagai latar kartu KPI
function Sparkline({ data, color }) {
  const w = 100, h = 24;
  const min = Math.min(...data), max = Math.max(...data);
  const range = max - min || 1;
  const pts = data
    .map((v, i) => `${(i / (data.length - 1)) * w},${h - 3 - ((v - min) / range) * (h - 6)}`)
    .join(' ');
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className="absolute bottom-0 left-0 w-full h-6 opacity-25 pointer-events-none"
    >
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Jam & tanggal live untuk baris ticker
function LiveClock() {
  const [now, setNow] = React.useState(new Date());
  React.useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="shrink-0 flex items-center gap-2 border-l border-slate-200 dark:border-slate-700/50 pl-3 font-mono">
      <span className="text-xs text-slate-600 dark:text-slate-400 hidden xl:inline">
        {now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}
      </span>
      <span className="text-sm font-black text-emerald-700 dark:text-emerald-400 tracking-widest">
        {now.toLocaleTimeString('id-ID')}
      </span>
    </div>
  );
}

// Warna label misi yang terbaca di mode terang & gelap (teks -300 dari data hanya cocok untuk gelap)
const MISI_BADGE = {
  1: 'bg-blue-500/20 text-blue-700 dark:text-blue-300',
  2: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300',
  3: 'bg-amber-500/25 text-amber-800 dark:text-amber-300',
  4: 'bg-purple-500/20 text-purple-700 dark:text-purple-300',
};

// Kepala kartu bagian (gelap). Jika onClick ada, seluruh kepala bisa disentuh (>=44px).
function CardHeader({ icon: Icon, iconClass, title, badge, onClick }) {
  const inner = (
    <>
      <h3 className="text-sm font-bold text-white flex items-center gap-2 tracking-wide uppercase">
        <Icon className={`w-5 h-5 ${iconClass}`} /> {title}
      </h3>
      {badge && (
        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-white/10 text-white border border-white/25 flex items-center gap-1 whitespace-nowrap">
          {badge} {onClick && <ChevronRight className="w-4 h-4" />}
        </span>
      )}
    </>
  );
  const cls = 'w-full min-h-12 px-4 py-2 flex items-center justify-between gap-3 text-left bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 border-b border-white/10';
  return onClick ? (
    <button type="button" onClick={onClick} className={`press ${cls}`}>{inner}</button>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

// true di monitor besar: Home dibuat muat satu layar (harus sama dengan screen `wall` di tailwind.config.js)
const WALL_QUERY = '(min-width: 1600px) and (min-height: 920px)';
function useWallMode() {
  const [wall, setWall] = React.useState(() => window.matchMedia(WALL_QUERY).matches);
  React.useEffect(() => {
    const mql = window.matchMedia(WALL_QUERY);
    const onChange = (e) => setWall(e.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return wall;
}

export default function HomeView({ onNavigate, darkMode, activeYear }) {
  const [showAllKpi, setShowAllKpi] = React.useState(false);
  const wall = useWallMode();
  const { items: beritaItems } = useBeritaHst({ autoPoll: true });
  const { homeCards, latestYear } = useIndikatorMakro();

  const dataTahun = getDataTahun(activeYear);
  const indikatorMakro = homeCards.length ? homeCards : dataTahun.indikatorMakro;
  const tahunIndikator = latestYear || dataTahun.tahunIndikatorMakro;
  const apbd = dataTahun.apbd;

  // Kartu APBD: dari data APBD tahun aktif (sama dengan halaman APBD), tanpa angka tambahan
  const apbdKartu = {
    total: formatRupiahRingkas(apbd.totalPaguBelanja),
    realisasi: formatRupiahRingkas(apbd.totalRealisasiBelanja),
    persen: apbd.persentaseRealisasiBelanja,
    pendapatan: {
      persen: apbd.persentaseRealisasiPendapatan,
      realisasi: formatRupiahRingkas(apbd.totalRealisasiPendapatan),
      target: formatRupiahRingkas(apbd.totalPaguPendapatan),
    },
    belanja: {
      persen: apbd.persentaseRealisasiBelanja,
      realisasi: formatRupiahRingkas(apbd.totalRealisasiBelanja),
      pagu: formatRupiahRingkas(apbd.totalPaguBelanja),
    },
    sisaPendapatan: formatRupiahRingkas(apbd.totalPaguPendapatan - apbd.totalRealisasiPendapatan),
    sisaBelanja: formatRupiahRingkas(apbd.totalPaguBelanja - apbd.totalRealisasiBelanja),
  };

  const visibleKpis = showAllKpi || wall ? indikatorMakro : indikatorMakro.slice(0, 4);

  return (
    <div className="space-y-4 lg:space-y-5 wall:space-y-0 wall:h-full wall:grid wall:grid-cols-3 wall:grid-rows-[auto_minmax(0,1fr)_auto_auto] wall:gap-3">

      {/* ===== BARIS 1: Indikator Makro (4 utama, sisanya dibuka dengan sentuhan) ===== */}
      <section aria-label="Indikator makro" className="wall:col-span-3 wall:row-start-1">
        <div className="flex items-center justify-between mb-2 wall:mb-1">
          <div className="wall:flex wall:items-baseline wall:gap-3">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Indikator Makro Daerah</h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">Realisasi terakhir yang tersedia: tahun {tahunIndikator}</p>
          </div>
          <button
            type="button"
            onClick={() => setShowAllKpi((v) => !v)}
            aria-expanded={showAllKpi}
            className="press wall:hidden inline-flex items-center gap-1.5 min-h-11 px-3 rounded-xl text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 transition"
          >
            {showAllKpi ? 'Ringkas' : `Lihat semua (${indikatorMakro.length})`}
            {showAllKpi ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 wall:grid-cols-8 gap-3 wall:gap-2">
          {visibleKpis.map((item) => (
            <button
              type="button"
              key={item.no}
              className="press indicator-card dashboard-card text-left rounded-2xl p-4 wall:p-3 relative overflow-hidden min-h-[8.5rem] wall:min-h-0 flex flex-col"
              style={{ borderLeft: `4px solid ${item.color}` }}
              onClick={() => onNavigate('strategis')}
            >
              {item.history && <Sparkline data={item.history} color={item.color} />}
              <div className="flex items-start gap-2 relative">
                <span
                  className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-extrabold text-white shrink-0"
                  style={{ backgroundColor: item.color }}
                >
                  {item.no}
                </span>
                <span className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 leading-snug">
                  {item.label}
                </span>
              </div>
              <div className="flex items-baseline flex-wrap gap-x-2 gap-y-1 mt-2 relative">
                {item.prefix && <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">{item.prefix}</span>}
                <span className="text-3xl wall:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  <AnimatedNumber value={item.value} />
                </span>
                {item.delta && (
                  <span
                    className={`text-xs font-bold px-1.5 py-0.5 rounded-md ${
                      item.deltaGood
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                        : 'bg-red-500/15 text-red-700 dark:text-red-400'
                    }`}
                  >
                    {item.delta}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 mt-auto pt-2 relative">
                {item.trend === 'up' && <TrendingUp className="w-4 h-4 text-emerald-500" />}
                {item.trend === 'down-good' && <TrendingDown className="w-4 h-4 text-emerald-500" />}
                {item.trend === 'stable' && <Minus className="w-4 h-4 text-slate-500 dark:text-slate-400" />}
                <span className="text-xs text-slate-600 dark:text-slate-400">{item.target}</span>
                <span className="text-xs text-blue-700 dark:text-blue-400 font-semibold ml-auto whitespace-nowrap">Detail →</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* ===== BARIS 2: 4 Misi Bupati ===== */}
      <section aria-label="Misi Bupati" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 wall:gap-2 wall:col-span-3 wall:row-start-3">
          {misiBupatiData.map((misi) => (
            <button
              type="button"
              key={misi.id}
              onClick={() => onNavigate(`misi-${misi.id}`)}
              className={`press dashboard-card text-left rounded-2xl p-4 wall:p-3 border ${misi.borderColor} transition flex flex-col justify-between min-h-[8.5rem] wall:min-h-0`}
            >
              <div>
                <span className={`inline-block text-xs font-black px-2 py-0.5 rounded-full ${MISI_BADGE[misi.id] || misi.badgeColor} uppercase tracking-wider`}>
                  {misi.misiNo}
                </span>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug mt-2 wall:mt-1 line-clamp-2">
                  {misi.judul}
                </h3>
              </div>
              <div className="mt-3 wall:mt-1 flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Target RPJMD 2026</span>
                <span className="font-extrabold text-emerald-700 dark:text-emerald-400 flex items-center gap-0.5">
                  Buka misi <ChevronRight className="w-4 h-4" />
                </span>
              </div>
            </button>
          ))}
      </section>

      {/* ===== BARIS 3: Peta Wilayah HST (kiri, 2/3) & Realisasi APBD (kanan, 1/3) ===== */}
      <section aria-label="Ringkasan sektor" className="grid grid-cols-1 lg:grid-cols-3 gap-4 wall:contents">

        {/* Peta Wilayah HST (ukuran sama dengan Menu Peta Administrasi: 2/3 lebar + 540/620px tinggi) */}
        <div className="dashboard-card rounded-2xl overflow-hidden flex flex-col lg:col-span-2 wall:col-span-2 wall:col-start-1 wall:row-start-2 wall:min-h-0">
          <CardHeader
            icon={MapIcon}
            iconClass="text-emerald-400"
            title="Peta Wilayah Kabupaten HST"
            badge="Peta GIS"
            onClick={() => onNavigate('peta')}
          />
          <Suspense
            fallback={
              <div className="h-[540px] lg:h-[620px] wall:flex-1 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                Memuat peta Kabupaten HST…
              </div>
            }
          >
            <HomeMapCard wall={wall} darkMode={darkMode} onOpenFullMap={() => onNavigate('peta')} />
          </Suspense>
        </div>

        {/* APBD (kanan) */}
        <div className="dashboard-card rounded-2xl overflow-hidden flex flex-col lg:col-span-1 wall:col-span-1 wall:col-start-3 wall:row-start-2 wall:min-h-0">
          <CardHeader
            icon={DollarSign}
            iconClass="text-blue-400"
            title={`Realisasi APBD ${activeYear}`}
            badge="Detail OPD"
            onClick={() => onNavigate('apbd-belanja')}
          />
          <div className="p-4 space-y-3 wall:p-3 wall:space-y-0 wall:gap-2 wall:flex-1 wall:min-h-0 wall:flex wall:flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 bg-blue-50/80 dark:bg-blue-950/40 rounded-xl border border-blue-200/60 dark:border-blue-900/50">
              <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
                Total Postur APBD: <span className="font-black text-blue-700 dark:text-blue-300">{apbdKartu.total}</span>
              </span>
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Realisasi: <span className="font-bold text-blue-700 dark:text-blue-400">{apbdKartu.realisasi}</span>{' '}
                <span className="text-xs px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-300 font-bold">{apbdKartu.persen}%</span>
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 wall:gap-2 wall:flex-1 wall:min-h-0">
              {[
                { key: 'pendapatan', title: 'Realisasi Pendapatan', sub: 'Realisasi / Target', total: apbdKartu.pendapatan.target, color: '#10b981', box: 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-100 dark:border-emerald-900/40', t1: 'text-emerald-900 dark:text-emerald-200', t2: 'text-emerald-700 dark:text-emerald-300', t3: 'text-emerald-700 dark:text-emerald-400', data: apbdKartu.pendapatan },
                { key: 'belanja', title: 'Realisasi Belanja', sub: 'Realisasi / Pagu', total: apbdKartu.belanja.pagu, color: '#6366f1', box: 'bg-indigo-50/70 dark:bg-indigo-950/30 border-indigo-100 dark:border-indigo-900/40', t1: 'text-indigo-900 dark:text-indigo-200', t2: 'text-indigo-700 dark:text-indigo-300', t3: 'text-indigo-700 dark:text-indigo-400', data: apbdKartu.belanja }
              ].map((d) => (
                <div key={d.key} className={`flex flex-col items-center gap-2 p-3 wall:p-2 wall:gap-1 wall:min-h-0 rounded-xl border ${d.box}`}>
                  <span className={`text-sm font-bold text-center ${d.t1}`}>{d.title}</span>
                  <div className="w-[110px] h-[110px] wall:w-full wall:h-auto wall:flex-1 wall:min-h-[72px] relative flex items-center justify-center">
                    <div className="absolute inset-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={[
                            { name: 'Realisasi', value: d.data.persen },
                            { name: 'Sisa', value: 100 - d.data.persen }
                          ]}
                          cx="50%"
                          cy="50%"
                          innerRadius="62%"
                          outerRadius="91%"
                          startAngle={90}
                          endAngle={-270}
                          dataKey="value"
                          stroke="none"
                        >
                          <Cell fill={d.color} />
                          <Cell fill={darkMode ? '#1e293b' : '#cbd5e1'} />
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    </div>
                    <span className={`absolute text-base font-black ${d.t2}`}>{d.data.persen}%</span>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">{d.sub}</p>
                    <p className={`text-sm font-extrabold ${d.t3}`}>
                      {d.data.realisasi} <span className="text-slate-600 dark:text-slate-400 font-normal">/ {d.total}</span>
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 wall:gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200/50 dark:border-emerald-900/30 flex justify-between items-center gap-2">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Sisa target pendapatan:</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400">{apbdKartu.sisaPendapatan}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/20 border border-indigo-200/50 dark:border-indigo-900/30 flex justify-between items-center gap-2">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Sisa pagu belanja:</span>
                <span className="font-bold text-indigo-700 dark:text-indigo-400">{apbdKartu.sisaBelanja}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== BARIS 5: Berita Terkini berjalan dari kiri ke kanan + jam ===== */}
      <section aria-label="Berita terkini" className="dashboard-card rounded-2xl overflow-hidden flex items-center px-4 py-2 gap-4 wall:col-span-3 wall:row-start-4">
        <button
          type="button"
          onClick={() => onNavigate('berita')}
          className="press hidden sm:flex items-center gap-2 min-h-11 text-blue-700 dark:text-blue-400 hover:text-emerald-600 dark:hover:text-emerald-400 font-extrabold text-sm uppercase shrink-0 border-r border-slate-200 dark:border-slate-700/50 pr-4 transition"
        >
          <Newspaper className="w-5 h-5" /> Berita Terkini <ChevronRight className="w-4 h-4" />
        </button>
        <div className="flex-1 min-w-0 overflow-hidden relative">
          <div className="flex w-max gap-8 animate-marquee-ltr">
            {[...beritaItems.slice(0, 8), ...beritaItems.slice(0, 8)].map((item, idx) => (
              <button
                type="button"
                key={`${item.id}-${idx}`}
                onClick={() => onNavigate('berita')}
                className="press flex items-center gap-3 shrink-0 min-h-11 text-left group"
              >
                <img
                  src={item.thumbnailUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-lg object-cover shrink-0 group-hover:scale-105 transition"
                  onError={(e) => { e.target.onerror = null; e.target.src = 'https://placehold.co/64x64/1e3a5f/ffffff?text=HST'; }}
                />
                <span className="text-sm font-bold text-slate-800 dark:text-slate-200 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition whitespace-nowrap max-w-[320px] truncate">
                  {item.title}
                </span>
                <span className="text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                  · {formatTanggalBerita(item.timestamp)}
                </span>
              </button>
            ))}
          </div>
        </div>
        <LiveClock />
      </section>

      <p className="text-center text-xs text-slate-600 dark:text-slate-400 pb-2 wall:hidden">
        © {new Date().getFullYear()} Diskominfo SP HST — Dashboard Kepala Daerah Kabupaten Hulu Sungai Tengah
      </p>

    </div>
  );
}
