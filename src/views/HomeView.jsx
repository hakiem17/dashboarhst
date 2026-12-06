import React from 'react';
import {
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  TrendingUp,
  TrendingDown,
  CheckCircle2,
  Clock,
  Users,
  ChevronRight,
  Info,
  Newspaper,
  Scale,
  Leaf,
  Briefcase,
  DollarSign,
  Target,
  Award,
  MessageSquare,
  Sparkles,
  ChevronDown,
  ChevronUp,
  X
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { getDataTahun, formatRupiahRingkas, formatPersen } from '../data/dataTahun';
import { useBeritaHst, formatTanggalBerita } from '../lib/useBeritaHst';
import { useIndikatorMakro } from '../lib/useIndikatorMakro';
import {
  hstInfo,
  totalPenduduk,
  pengaduanData,
  hargaPanganData,
  inflasiData,
  misiBupatiData,
} from '../data/mockData';

const indicatorIcons = [
  TrendingUp, DollarSign, TrendingDown, Scale,
  Users, Leaf, Award, Briefcase
];

// Hook animasi count-up untuk angka KPI
function useCountUp(target, duration = 1400) {
  const [val, setVal] = React.useState(0);
  React.useEffect(() => {
    let raf;
    const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min((t - t0) / duration, 1);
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

export default function HomeView({ onNavigate, onOpenAiCopilot, darkMode, activeYear }) {
  const [apbdTab, setApbdTab] = React.useState('apbd');
  const [showInflasiModal, setShowInflasiModal] = React.useState(false);
  const [showAllKpi, setShowAllKpi] = React.useState(false);
  const wall = useWallMode();
  const { items: beritaItems } = useBeritaHst({ autoPoll: true });
  const { homeCards, latestYear } = useIndikatorMakro();

  const fmt = (n) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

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

      {/* ===== BARIS 3: APBD, Inflasi, Pengaduan, Harga Pangan ===== */}
      <section aria-label="Ringkasan sektor" className="grid grid-cols-1 md:grid-cols-2 gap-3 wall:contents">

        {/* APBD */}
        <div className="dashboard-card rounded-2xl overflow-hidden flex flex-col wall:col-start-1 wall:row-start-2 wall:min-h-0">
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

        {/* Inflasi */}
        <div className="dashboard-card rounded-2xl overflow-hidden flex flex-col wall:col-start-2 wall:row-start-2 wall:min-h-0">
          <CardHeader
            icon={TrendingUp}
            iconClass="text-emerald-400"
            title={`Inflasi HST (${inflasiData.bulan})`}
            badge="BPS"
            onClick={() => setShowInflasiModal(true)}
          />
          <div className="p-4 space-y-3 wall:p-3 wall:space-y-2 flex-1 flex flex-col wall:min-h-0">
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                { l: 'M-to-M', v: formatPersen(inflasiData.mToM), box: 'bg-teal-50 dark:bg-teal-950/40 border-teal-200 dark:border-teal-900/60', t1: 'text-teal-700 dark:text-teal-400', t2: 'text-teal-800 dark:text-teal-300' },
                { l: 'Y-to-D', v: formatPersen(inflasiData.yToD), box: 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60', t1: 'text-emerald-700 dark:text-emerald-400', t2: 'text-emerald-800 dark:text-emerald-300' },
                { l: 'Y-on-Y', v: formatPersen(inflasiData.yOnY), box: 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900/60', t1: 'text-blue-700 dark:text-blue-400', t2: 'text-blue-800 dark:text-blue-300' }
              ].map((p) => (
                <div key={p.l} className={`p-2.5 rounded-xl border ${p.box}`}>
                  <span className={`block text-xs font-extrabold uppercase ${p.t1}`}>{p.l}</span>
                  <span className={`text-xl font-black ${p.t2}`}>{p.v}</span>
                </div>
              ))}
            </div>

            <div className="flex-1 bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl border border-slate-200/50 dark:border-slate-800 flex flex-col min-h-[180px] wall:min-h-0">
              <div className="flex items-center justify-between gap-2 text-xs font-bold mb-2">
                <span className="text-slate-700 dark:text-slate-300">Tren Inflasi Y-on-Y (8 bulan terakhir)</span>
                <span className="text-emerald-700 dark:text-emerald-400 font-extrabold whitespace-nowrap">Terbaru: {formatPersen(inflasiData.yOnY)}</span>
              </div>
              <div className="flex-1 w-full min-h-[140px] wall:min-h-[80px] relative">
                <div className="absolute inset-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={inflasiData.tren.slice(-8)} margin={{ top: 5, right: 8, bottom: 5, left: -12 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={darkMode ? '#334155' : '#cbd5e1'} opacity={0.4} />
                    <XAxis
                      dataKey="bulan"
                      stroke={darkMode ? '#94a3b8' : '#475569'}
                      tick={{ fontSize: 12, fill: darkMode ? '#cbd5e1' : '#334155' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      stroke={darkMode ? '#94a3b8' : '#475569'}
                      domain={[0, 7]}
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fontSize: 12, fill: darkMode ? '#cbd5e1' : '#334155' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{ backgroundColor: darkMode ? '#0f172a' : '#fff', borderColor: darkMode ? '#334155' : '#cbd5e1', borderRadius: '8px', fontSize: '13px' }}
                      formatter={(v) => [`${v.toFixed(2)}%`, 'Inflasi Y-on-Y']}
                    />
                    <Line
                      type="monotone"
                      dataKey="nilai"
                      stroke="#10b981"
                      strokeWidth={3}
                      dot={{ r: 4, fill: '#10b981', stroke: '#fff', strokeWidth: 1.5 }}
                      activeDot={{ r: 7 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowInflasiModal(true)}
              className="press wall:hidden min-h-11 inline-flex items-center justify-center gap-1 text-sm font-extrabold text-emerald-700 dark:text-emerald-400 rounded-xl hover:bg-emerald-500/10 transition"
            >
              Buka berita resmi BPS & andil kelompok <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Pengaduan + Harga: di monitor besar ditumpuk dalam satu kolom */}
        <div className="contents wall:flex wall:flex-col wall:gap-3 wall:col-start-3 wall:row-start-2 wall:min-h-0">

        {/* Pengaduan */}
        <div className="dashboard-card rounded-2xl overflow-hidden flex flex-col wall:flex-none">
          <CardHeader
            icon={MessageSquare}
            iconClass="text-blue-400"
            title="Pengaduan Masyarakat"
            badge="112"
            onClick={() => onNavigate('112')}
          />
          <div className="p-4 space-y-3 wall:p-3 wall:space-y-2">
            <div className="flex items-center gap-3 p-3 wall:p-2 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-800/50">
              <div className="p-2 rounded-xl bg-blue-600 text-white"><MessageSquare className="w-5 h-5" /></div>
              <div>
                <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">Total Laporan Masuk</p>
                <p className="text-3xl font-extrabold text-blue-900 dark:text-blue-300 leading-none mt-1">{pengaduanData.total.toLocaleString('id-ID')}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-3 wall:p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40">
                <span className="block text-xs text-emerald-700 dark:text-emerald-400 font-bold">Selesai</span>
                <span className="text-xl font-extrabold text-emerald-800 dark:text-emerald-300">{pengaduanData.selesai}</span>
              </div>
              <div className="p-3 wall:p-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40">
                <span className="block text-xs text-amber-700 dark:text-amber-400 font-bold">Proses</span>
                <span className="text-xl font-extrabold text-amber-800 dark:text-amber-300">{pengaduanData.proses}</span>
              </div>
              <div className="p-3 wall:p-2 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/40">
                <span className="block text-xs text-red-700 dark:text-red-400 font-bold">Belum</span>
                <span className="text-xl font-extrabold text-red-800 dark:text-red-300">{pengaduanData.belumDitindaklanjuti}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Harga Pangan */}
        <div className="dashboard-card rounded-2xl overflow-hidden flex flex-col wall:flex-1 wall:min-h-0">
          <CardHeader
            icon={Target}
            iconClass="text-amber-400"
            title="Harga Pangan Hari Ini"
            badge="TPID"
            onClick={() => onNavigate('tpid-harga')}
          />
          <div className="wall:flex-1 wall:min-h-0">
          <table className="w-full text-sm wall:h-full">
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {hargaPanganData.slice(0, 5).map((item, idx) => (
                <tr key={item.komoditas} className={idx === 4 ? '[@media(max-height:949px)]:wall:hidden' : undefined}>
                  <td className="px-4 py-3 wall:py-1.5 text-slate-800 dark:text-slate-300">{item.icon} {item.komoditas}</td>
                  <td className="px-2 py-3 wall:py-1.5 text-right font-bold text-slate-900 dark:text-slate-200">{fmt(item.harga)}</td>
                  <td className="px-4 py-3 wall:py-1.5 text-right font-bold">
                    {item.perubahan === 0 ? (
                      <span className="price-stable">0</span>
                    ) : item.perubahan > 0 ? (
                      <span className="price-up">+{fmt(item.perubahan)}</span>
                    ) : (
                      <span className="price-down">{fmt(item.perubahan)}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
        </div>
      </section>

      {/* ===== BARIS 5: Berita Terkini (geser dengan jari) + jam ===== */}
      <section aria-label="Berita terkini" className="dashboard-card rounded-2xl overflow-hidden flex items-center px-4 py-2 gap-4 wall:col-span-3 wall:row-start-4">
        <button
          type="button"
          onClick={() => onNavigate('berita')}
          className="press hidden sm:flex items-center gap-2 min-h-11 text-blue-700 dark:text-blue-400 hover:text-emerald-600 dark:hover:text-emerald-400 font-extrabold text-sm uppercase shrink-0 border-r border-slate-200 dark:border-slate-700/50 pr-4 transition"
        >
          <Newspaper className="w-5 h-5" /> Berita Terkini <ChevronRight className="w-4 h-4" />
        </button>
        <div className="flex-1 min-w-0 overflow-x-auto snap-x">
          <div className="flex w-max gap-6">
            {beritaItems.slice(0, 8).map((item) => (
              <button
                type="button"
                key={item.id}
                onClick={() => onNavigate('berita')}
                className="press snap-start flex items-center gap-3 shrink-0 min-h-11 text-left"
              >
                <img
                  src={item.thumbnailUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-lg object-cover shrink-0"
                  onError={(e) => { e.target.onerror = null; e.target.src = 'https://placehold.co/64x64/1e3a5f/ffffff?text=IG'; }}
                />
                <span className="text-sm font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap max-w-[320px] truncate">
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


      {/* ===== BPS INFLASI DETAIL MODAL (Matching Official Infographic) ===== */}
      {showInflasiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto flex flex-col">
            
            {/* Modal Header */}
            <div className="p-4 bg-gradient-to-r from-purple-900 via-indigo-900 to-teal-900 text-white rounded-t-2xl flex items-start justify-between relative overflow-hidden">
              <div className="relative z-10">
                <span className="text-xs font-black tracking-widest uppercase px-2 py-0.5 rounded-full bg-white/20 text-teal-200 border border-white/30">
                  BERITA RESMI STATISTIK BPS
                </span>
                <h2 className="text-base font-black tracking-tight mt-1 text-white">
                  PERKEMBANGAN INDEKS HARGA KONSUMEN (IHK) KABUPATEN HULU SUNGAI TENGAH JUNI 2026
                </h2>
                <p className="text-xs text-teal-200 mt-0.5">
                  {inflasiData.noBrs}
                </p>
              </div>
              <button 
                onClick={() => setShowInflasiModal(false)}
                aria-label="Tutup"
                className="press relative z-10 touch-target shrink-0 rounded-full bg-white/10 hover:bg-white/20 text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-5 flex-1 overflow-y-auto">
              
              {/* 3 Main Inflasi Badges (M-to-M, Y-to-D, Y-on-Y) */}
              <div className="grid grid-cols-3 gap-3">
                {/* M-to-M */}
                <div className="p-3 rounded-xl bg-teal-500/10 border border-teal-500/30 text-center">
                  <span className="text-xs font-extrabold text-teal-600 dark:text-teal-400 block tracking-wider uppercase">Month-to-Month (M-to-M)</span>
                  <div className="flex items-center justify-center gap-1 mt-1">
                    <span className="text-xs font-bold text-teal-600 dark:text-teal-400">INFLASI</span>
                    <span className="text-2xl font-black text-teal-700 dark:text-teal-300">{formatPersen(inflasiData.mToM)}</span>
                  </div>
                </div>

                {/* Y-to-D */}
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-center">
                  <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 block tracking-wider uppercase">Year-to-Date (Y-to-D)</span>
                  <div className="flex items-center justify-center gap-1 mt-1">
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">INFLASI</span>
                    <span className="text-2xl font-black text-emerald-700 dark:text-emerald-300">{formatPersen(inflasiData.yToD)}</span>
                  </div>
                </div>

                {/* Y-on-Y */}
                <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-center">
                  <span className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400 block tracking-wider uppercase">Year-on-Year (Y-on-Y)</span>
                  <div className="flex items-center justify-center gap-1 mt-1">
                    <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">INFLASI</span>
                    <span className="text-2xl font-black text-indigo-700 dark:text-indigo-300">{formatPersen(inflasiData.yOnY)}</span>
                  </div>
                </div>
              </div>

              {/* SECTION 1: Andil Inflasi Y-on-Y Menurut Kelompok Pengeluaran */}
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider mb-3 text-center">
                  Andil Inflasi Year-on-Year (Y-on-Y) Menurut Kelompok Pengeluaran
                </h3>
                
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {inflasiData.kelompokPengeluaran.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <span className="text-sm">{item.icon}</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">{item.kelompok}</span>
                      </div>
                      <span className={`font-black text-xs px-2 py-0.5 rounded ${
                        item.andil >= 1.0 ? 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300' :
                        item.andil >= 0.2 ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300' :
                        'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400'
                      }`}>
                        {item.andil === 0 ? '~0%' : `${item.andil.toFixed(2).replace('.', ',')}%`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* SECTION 2: Tingkat Inflasi Y-on-Y (Juli 2024 - Juni 2026) Line Chart */}
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
                    Tingkat Inflasi Y-on-Y Kab. Hulu Sungai Tengah (Juli 2024 – Juni 2026)
                  </h3>
                  <span className="text-xs font-bold text-slate-500">2022=100</span>
                </div>
                
                <div className="h-[200px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={inflasiData.tren} margin={{ top: 15, right: 15, bottom: 20, left: -10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? "#334155" : "#cbd5e1"} opacity={0.4} />
                      <XAxis dataKey="bulan" fontSize={12} stroke={darkMode ? "#94a3b8" : "#475569"} angle={-25} textAnchor="end" />
                      <YAxis domain={[-1, 8]} fontSize={12} stroke={darkMode ? "#94a3b8" : "#475569"} tickFormatter={(v) => `${v}%`} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: darkMode ? '#0f172a' : '#fff', borderRadius: '8px', fontSize: '13px' }} 
                        formatter={(v) => [`${v.toFixed(2)}%`, 'Inflasi Y-on-Y']} 
                      />
                      <Line 
                        type="monotone" 
                        dataKey="nilai" 
                        stroke="#8b5cf6" 
                        strokeWidth={3} 
                        dot={{ r: 4, fill: '#06b6d4', stroke: '#fff', strokeWidth: 2 }} 
                        activeDot={{ r: 6, fill: '#8b5cf6' }} 
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

            </div>

            {/* Modal Footer */}
            <div className="p-3 bg-slate-100 dark:bg-slate-950/80 rounded-b-2xl border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                Sumber Resmi: Badan Pusat Statistik (BPS) Kabupaten Hulu Sungai Tengah
              </span>
              <button 
                onClick={() => setShowInflasiModal(false)}
                className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold transition"
              >
                Tutup Window
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
