import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  Info,
  ChevronRight,
  X,
  Plus,
  Pencil,
  Trash2,
  Database,
  Table2,
  BarChart3,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Lock,
  Target,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  useIndikatorMakro,
  formatAngkaId,
  evaluateCapaian,
} from '../lib/useIndikatorMakro';

const EMPTY_FORM = {
  id: null,
  kode: 'laju_pertumbuhan_ekonomi',
  tahun: String(new Date().getFullYear()),
  target: '',
  realisasi: '',
  sumber: 'BPS Kabupaten HST',
  catatan: '',
};

export default function DataStrategisView({ darkMode, currentUser, onUnauthorized }) {
  const {
    catalog,
    rows,
    storage,
    years,
    loading,
    saving,
    error,
    createRow,
    updateRow,
    deleteRow,
  } = useIndikatorMakro({ onUnauthorized });

  const isAdmin = currentUser?.role === 'Administrator';

  const [activeSubTab, setActiveSubTab] = useState('grafik'); // 'grafik' | 'crud'
  const [filterKode, setFilterKode] = useState('ALL');
  const [filterTahun, setFilterTahun] = useState('ALL');
  const [selectedMetadata, setSelectedMetadata] = useState(null);

  // State modal form CRUD
  const [formOpen, setFormOpen] = useState(false);
  const [formState, setFormState] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 3500);
  };

  const catalogByKode = useMemo(
    () => Object.fromEntries(catalog.map((c) => [c.kode, c])),
    [catalog]
  );

  // Kelompokkan baris per kode indikator untuk 8 grafik
  const rowsByKode = useMemo(() => {
    const map = {};
    for (const c of catalog) map[c.kode] = [];
    for (const r of rows) {
      if (!map[r.kode]) map[r.kode] = [];
      map[r.kode].push(r);
    }
    for (const k of Object.keys(map)) {
      map[k].sort((a, b) => a.tahun - b.tahun);
    }
    return map;
  }, [catalog, rows]);

  // Baris terfilter untuk tabel CRUD
  const filteredRows = useMemo(() => {
    return rows
      .filter((r) => {
        const okKode = filterKode === 'ALL' || r.kode === filterKode;
        const okTahun = filterTahun === 'ALL' || String(r.tahun) === filterTahun;
        return okKode && okTahun;
      })
      .sort((a, b) => {
        const na = catalogByKode[a.kode]?.no ?? 99;
        const nb = catalogByKode[b.kode]?.no ?? 99;
        if (na !== nb) return na - nb;
        return b.tahun - a.tahun;
      });
  }, [rows, filterKode, filterTahun, catalogByKode]);

  // Ringkasan capaian terbaru dari 8 indikator
  const summaryStats = useMemo(() => {
    let tercapai = 0;
    let mendekati = 0;
    let belum = 0;
    for (const meta of catalog) {
      const list = rowsByKode[meta.kode] || [];
      const latestReal = [...list].reverse().find((r) => r.realisasi !== null);
      if (!latestReal) continue;
      const st = evaluateCapaian(meta.polarity, latestReal.target, latestReal.realisasi);
      if (st.code === 'achieved') tercapai++;
      else if (st.code === 'near') mendekati++;
      else if (st.code === 'below') belum++;
    }
    return { tercapai, mendekati, belum };
  }, [catalog, rowsByKode]);

  const openCreateModal = (presetKode = null) => {
    const defaultKode = presetKode || (filterKode !== 'ALL' ? filterKode : catalog[0]?.kode || 'laju_pertumbuhan_ekonomi');
    const meta = catalogByKode[defaultKode];
    const existingYears = (rowsByKode[defaultKode] || []).map((r) => r.tahun);
    const nextYear = existingYears.length ? Math.max(...existingYears) + 1 : 2026;

    setFormError('');
    setFormState({
      id: null,
      kode: defaultKode,
      tahun: String(nextYear),
      target: '',
      realisasi: '',
      sumber: meta?.sumberDefault || 'BPS Kabupaten HST',
      catatan: '',
    });
    setFormOpen(true);
  };

  const openEditModal = (row) => {
    setFormError('');
    setFormState({
      id: row.id,
      kode: row.kode,
      tahun: String(row.tahun),
      target: row.target === null || row.target === undefined ? '' : String(row.target),
      realisasi: row.realisasi === null || row.realisasi === undefined ? '' : String(row.realisasi),
      sumber: row.sumber || catalogByKode[row.kode]?.sumberDefault || 'BPS Kabupaten HST',
      catatan: row.catatan || '',
    });
    setFormOpen(true);
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setFormError('');

    const payload = {
      id: formState.id,
      kode: formState.kode,
      tahun: Number.parseInt(formState.tahun, 10),
      target: formState.target === '' ? null : formState.target,
      realisasi: formState.realisasi === '' ? null : formState.realisasi,
      sumber: formState.sumber,
      catatan: formState.catatan,
    };

    const res = formState.id ? await updateRow(payload) : await createRow(payload);
    if (!res.ok) {
      setFormError(res.error || 'Gagal menyimpan data.');
      return;
    }
    setFormOpen(false);
    showToast(formState.id ? 'Data target & realisasi berhasil diperbarui.' : 'Data indikator tahun baru berhasil ditambahkan.');
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const res = await deleteRow(deleteTarget.id);
    if (res.ok) {
      showToast(`Data ${catalogByKode[deleteTarget.kode]?.nama || deleteTarget.kode} tahun ${deleteTarget.tahun} berhasil dihapus.`);
      setDeleteTarget(null);
    }
  };

  const renderChartTooltip = (meta) => ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    const realEntry = payload.find((p) => p.dataKey === 'realisasi');
    const targetEntry = payload.find((p) => p.dataKey === 'target');
    const st = evaluateCapaian(meta.polarity, targetEntry?.value, realEntry?.value);
    return (
      <div className="bg-slate-900 border border-slate-700 p-3 rounded-xl shadow-xl text-xs space-y-1.5">
        <div className="flex items-center justify-between gap-3">
          <p className="font-extrabold text-white">Tahun {label}</p>
          <span className={`px-2 py-0.5 rounded-full text-xs font-bold border ${st.badgeCls}`}>
            {st.label}
          </span>
        </div>
        {targetEntry && targetEntry.value !== null && targetEntry.value !== undefined && (
          <p className="font-semibold text-amber-400">
            Target:{' '}
            <span className="text-white">
              {meta.prefix ? `${meta.prefix} ` : ''}
              {formatAngkaId(targetEntry.value, meta.decimals)} {meta.satuan}
            </span>
          </p>
        )}
        {realEntry && realEntry.value !== null && realEntry.value !== undefined && (
          <p className="font-semibold text-emerald-400">
            Realisasi:{' '}
            <span className="text-white">
              {meta.prefix ? `${meta.prefix} ` : ''}
              {formatAngkaId(realEntry.value, meta.decimals)} {meta.satuan}
            </span>
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Top Breadcrumb & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-zinc-900 dark:text-zinc-100 font-sans tracking-tight">
            8 Indikator Makro Daerah
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Pemantauan capaian Target &amp; Realisasi pembangunan Kabupaten Hulu Sungai Tengah
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-semibold">
          <span>Dashboard</span>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-emerald-600 dark:text-emerald-400">Indikator Makro</span>
        </div>
      </div>

      {/* Header Banner + Actions */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-blue-700 via-indigo-700 to-emerald-700 border border-blue-500/20 shadow-lg text-white relative overflow-hidden">
        <div className="absolute right-0 top-0 -mt-10 -mr-10 w-44 h-44 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="p-3 rounded-xl bg-white/15 border border-white/20 shrink-0">
              <TrendingUp className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 inline-flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5" />
                  {storage === 'supabase' ? 'Database Supabase Aktif' : 'Penyimpanan Lokal Aktif'}
                </span>
                <span className="text-xs font-semibold text-blue-100">
                  {summaryStats.tercapai}/8 Tercapai
                  {summaryStats.mendekati > 0 ? ` · ${summaryStats.mendekati} Mendekati` : ''}
                  {summaryStats.belum > 0 ? ` · ${summaryStats.belum} Belum` : ''}
                </span>
              </div>
              <h3 className="text-lg font-extrabold mt-1">Target &amp; Realisasi 8 Indikator Makro</h3>
              <p className="text-xs text-blue-100 mt-0.5">
                Perubahan data target maupun realisasi langsung memperbarui grafik di sini dan 8 kartu KPI di halaman Home.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Sub-tab switcher */}
            <div className="inline-flex items-center p-1 rounded-xl bg-slate-950/30 border border-white/20">
              <button
                type="button"
                onClick={() => setActiveSubTab('grafik')}
                className={`press min-h-11 px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                  activeSubTab === 'grafik'
                    ? 'bg-white text-slate-900 shadow'
                    : 'text-white/90 hover:bg-white/10'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                <span>Grafik (8)</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('crud')}
                className={`press min-h-11 px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                  activeSubTab === 'crud'
                    ? 'bg-white text-slate-900 shadow'
                    : 'text-white/90 hover:bg-white/10'
                }`}
              >
                <Table2 className="w-4 h-4" />
                <span>Kelola Data ({rows.length})</span>
              </button>
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="press min-h-11 px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 shadow-lg transition"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Data</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Toast Sukses */}
      {toast && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading */}
      {loading ? (
        <div className="py-20 flex items-center justify-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-500" />
          <span>Memuat data 8 indikator makro…</span>
        </div>
      ) : activeSubTab === 'grafik' ? (
        /* ===== TAB 1: GRID 8 GRAFIK TARGET VS REALISASI ===== */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {catalog.map((meta) => {
            const series = rowsByKode[meta.kode] || [];
            const latestReal = [...series].reverse().find((r) => r.realisasi !== null);
            const latestTarget = [...series].reverse().find((r) => r.target !== null);
            const capaian = evaluateCapaian(meta.polarity, latestReal?.target, latestReal?.realisasi);

            return (
              <div
                key={meta.kode}
                className="p-5 rounded-2xl glass-panel border border-slate-200 dark:border-slate-800 space-y-4 flex flex-col"
              >
                {/* Card Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <span
                      className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold text-white shrink-0 mt-0.5"
                      style={{ backgroundColor: meta.color }}
                    >
                      {meta.no}
                    </span>
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                        {meta.nama} ({meta.satuan})
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {meta.polarity === 'lower' ? 'Semakin rendah semakin baik' : 'Semakin tinggi semakin baik'}
                      </p>
                    </div>
                  </div>
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full border shrink-0 ${capaian.badgeCls}`}>
                    {capaian.label}
                  </span>
                </div>

                {/* Target vs Realisasi Summary Strip */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/40">
                    <span className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1">
                      <Target className="w-3.5 h-3.5" />
                      Target {latestTarget?.tahun || ''}
                    </span>
                    <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                      {meta.prefix ? `${meta.prefix} ` : ''}
                      {formatAngkaId(latestTarget?.target, meta.decimals)}
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 ml-1">
                        {meta.satuan}
                      </span>
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/40">
                    <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                      Realisasi {latestReal?.tahun || ''}
                    </span>
                    <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                      {meta.prefix ? `${meta.prefix} ` : ''}
                      {formatAngkaId(latestReal?.realisasi, meta.decimals)}
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 ml-1">
                        {meta.satuan}
                      </span>
                    </p>
                  </div>
                </div>

                {/* ComposedChart: Realisasi + Target */}
                <div className="h-60 w-full text-xs">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={series} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={darkMode ? '#334155' : '#e2e8f0'}
                        opacity={darkMode ? 0.35 : 0.85}
                      />
                      <XAxis dataKey="tahun" stroke={darkMode ? '#94a3b8' : '#64748b'} tick={{ fontSize: 12 }} />
                      <YAxis
                        stroke={darkMode ? '#94a3b8' : '#64748b'}
                        tick={{ fontSize: 12 }}
                        domain={['auto', 'auto']}
                      />
                      <Tooltip content={renderChartTooltip(meta)} />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      {meta.chartType === 'bar' ? (
                        <Bar
                          dataKey="realisasi"
                          name="Realisasi"
                          fill={meta.chartColor}
                          radius={[5, 5, 0, 0]}
                          maxBarSize={36}
                        />
                      ) : (
                        <Line
                          type="monotone"
                          dataKey="realisasi"
                          name="Realisasi"
                          stroke={meta.chartColor}
                          strokeWidth={3}
                          dot={{ r: 4 }}
                          activeDot={{ r: 6 }}
                          connectNulls
                        />
                      )}
                      <Line
                        type="monotone"
                        dataKey="target"
                        name="Target"
                        stroke="#f59e0b"
                        strokeWidth={2.5}
                        strokeDasharray="6 4"
                        dot={{ r: 4, fill: '#f59e0b' }}
                        activeDot={{ r: 6 }}
                        connectNulls
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>

                {/* Footer Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800/60 mt-auto">
                  <span className="text-xs text-slate-600 dark:text-slate-400">
                    Sumber: {latestReal?.sumber || meta.sumberDefault}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedMetadata({
                          title: meta.nama,
                          definition: meta.definisi,
                          source: meta.sumberDefault,
                          updateCycle: 'Tahunan',
                          polarity: meta.polarity === 'lower' ? 'Semakin rendah semakin baik' : 'Semakin tinggi semakin baik',
                        })
                      }
                      className="press min-h-11 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs inline-flex items-center gap-1.5 transition"
                    >
                      <Info className="w-3.5 h-3.5" />
                      <span>Metadata</span>
                    </button>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setFilterKode(meta.kode);
                          setFilterTahun('ALL');
                          setActiveSubTab('crud');
                        }}
                        className="press min-h-11 px-3.5 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-700 dark:text-emerald-300 font-bold text-xs inline-flex items-center gap-1.5 border border-emerald-500/30 transition"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Kelola</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* ===== TAB 2: TABEL KELOLA DATA (CRUD) ===== */
        <div className="rounded-2xl glass-panel border border-slate-200 dark:border-slate-800 overflow-hidden">
          {/* Filter Bar */}
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterKode}
                onChange={(e) => setFilterKode(e.target.value)}
                aria-label="Filter indikator"
                className="min-h-11 px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="ALL">Semua 8 Indikator ({rows.length} baris)</option>
                {catalog.map((c) => (
                  <option key={c.kode} value={c.kode}>
                    {c.no}. {c.nama}
                  </option>
                ))}
              </select>

              <select
                value={filterTahun}
                onChange={(e) => setFilterTahun(e.target.value)}
                aria-label="Filter tahun"
                className="min-h-11 px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="ALL">Semua Tahun</option>
                {years.map((y) => (
                  <option key={y} value={String(y)}>
                    Tahun {y}
                  </option>
                ))}
              </select>
            </div>

            {isAdmin ? (
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="press min-h-11 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow transition"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Target / Realisasi</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <Lock className="w-4 h-4" /> Mode baca saja (login sebagai Administrator untuk mengubah data)
              </span>
            )}
          </div>

          {/* Info koneksi Supabase bila masih mode lokal */}
          {storage === 'local' && isAdmin && (
            <div className="px-4 py-2.5 bg-amber-500/10 border-b border-amber-500/20 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
              <Database className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                Saat ini tersimpan di file lokal. Untuk penyimpanan permanen di produksi Vercel, jalankan <code className="px-1 py-0.5 rounded bg-amber-500/20">scripts/create_indikator_makro_table.sql</code> di Supabase SQL Editor.
              </span>
            </div>
          )}

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-900/90 text-slate-600 dark:text-slate-300 uppercase font-bold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3">Indikator</th>
                  <th className="px-3 py-3 text-center">Tahun</th>
                  <th className="px-3 py-3 text-right">Target</th>
                  <th className="px-3 py-3 text-right">Realisasi</th>
                  <th className="px-3 py-3 text-center">Status</th>
                  <th className="px-3 py-3">Sumber &amp; Catatan</th>
                  {isAdmin && <th className="px-4 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={isAdmin ? 7 : 6} className="px-4 py-10 text-center text-slate-500 dark:text-slate-400">
                      Belum ada data untuk filter ini.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row) => {
                    const meta = catalogByKode[row.kode];
                    const capaian = evaluateCapaian(meta?.polarity, row.target, row.realisasi);
                    const dec = meta?.decimals ?? 2;
                    return (
                      <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/50 transition">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-extrabold text-white shrink-0"
                              style={{ backgroundColor: meta?.color || '#3b82f6' }}
                            >
                              {meta?.no || '?'}
                            </span>
                            <div>
                              <p className="font-bold text-slate-900 dark:text-white">{meta?.nama || row.kode}</p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">{meta?.satuan}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-extrabold text-slate-800 dark:text-slate-200">
                          {row.tahun}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-bold text-amber-700 dark:text-amber-400 whitespace-nowrap">
                          {row.target === null ? '—' : `${meta?.prefix ? `${meta.prefix} ` : ''}${formatAngkaId(row.target, dec)}`}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-extrabold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                          {row.realisasi === null ? '—' : `${meta?.prefix ? `${meta.prefix} ` : ''}${formatAngkaId(row.realisasi, dec)}`}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span className={`inline-block px-2.5 py-1 rounded-full font-bold border whitespace-nowrap ${capaian.badgeCls}`}>
                            {capaian.label}
                          </span>
                        </td>
                        <td className="px-3 py-3 max-w-[220px]">
                          <p className="font-semibold text-slate-700 dark:text-slate-200 truncate">{row.sumber}</p>
                          {row.catatan && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{row.catatan}</p>
                          )}
                        </td>
                        {isAdmin && (
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditModal(row)}
                                aria-label={`Edit ${meta?.nama} ${row.tahun}`}
                                className="press min-h-11 min-w-11 px-3 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 text-blue-700 dark:text-blue-300 font-bold inline-flex items-center justify-center gap-1 transition"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(row)}
                                aria-label={`Hapus ${meta?.nama} ${row.tahun}`}
                                className="press min-h-11 min-w-11 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 font-bold inline-flex items-center justify-center gap-1 transition"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Hapus</span>
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===== MODAL FORM TAMBAH / EDIT TARGET & REALISASI ===== */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
          onClick={() => !saving && setFormOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-gradient-to-r from-emerald-700 to-teal-700 text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold">
                  {formState.id ? 'Edit Target & Realisasi' : 'Tambah Data Indikator Makro'}
                </h3>
                <p className="text-xs text-emerald-100 mt-0.5">
                  Isi target dan/atau realisasi untuk tahun anggaran terkait
                </p>
              </div>
              <button
                type="button"
                onClick={() => !saving && setFormOpen(false)}
                aria-label="Tutup form"
                className="press min-h-11 min-w-11 flex items-center justify-center rounded-xl hover:bg-white/15 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="p-5 space-y-4 text-xs">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">
                  Indikator Makro (1–8)
                </label>
                <select
                  value={formState.kode}
                  onChange={(e) => {
                    const nextKode = e.target.value;
                    const meta = catalogByKode[nextKode];
                    setFormState((s) => ({
                      ...s,
                      kode: nextKode,
                      sumber: s.id ? s.sumber : meta?.sumberDefault || s.sumber,
                    }));
                  }}
                  disabled={saving}
                  className="w-full min-h-11 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                >
                  {catalog.map((c) => (
                    <option key={c.kode} value={c.kode}>
                      {c.no}. {c.nama} ({c.satuan})
                    </option>
                  ))}
                </select>
                {catalogByKode[formState.kode] && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Arah capaian:{' '}
                    <strong>
                      {catalogByKode[formState.kode].polarity === 'lower'
                        ? 'Semakin rendah semakin baik'
                        : 'Semakin tinggi semakin baik'}
                    </strong>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="font-bold text-slate-700 dark:text-slate-300 block">Tahun</label>
                  <input
                    type="number"
                    min="2000"
                    max="2100"
                    required
                    value={formState.tahun}
                    onChange={(e) => setFormState((s) => ({ ...s, tahun: e.target.value }))}
                    disabled={saving}
                    className="w-full min-h-11 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold text-amber-700 dark:text-amber-400 block">
                    Target ({catalogByKode[formState.kode]?.satuan || ''})
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="cth: 5.20"
                    value={formState.target}
                    onChange={(e) => setFormState((s) => ({ ...s, target: e.target.value }))}
                    disabled={saving}
                    className="w-full min-h-11 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold text-emerald-700 dark:text-emerald-400 block">
                    Realisasi ({catalogByKode[formState.kode]?.satuan || ''})
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="Kosongkan jika belum rilis"
                    value={formState.realisasi}
                    onChange={(e) => setFormState((s) => ({ ...s, realisasi: e.target.value }))}
                    disabled={saving}
                    className="w-full min-h-11 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">Sumber Data</label>
                <input
                  type="text"
                  value={formState.sumber}
                  onChange={(e) => setFormState((s) => ({ ...s, sumber: e.target.value }))}
                  disabled={saving}
                  placeholder="BPS Kabupaten HST / RPJMD"
                  className="w-full min-h-11 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">Catatan (Opsional)</label>
                <input
                  type="text"
                  value={formState.catatan}
                  onChange={(e) => setFormState((s) => ({ ...s, catatan: e.target.value }))}
                  disabled={saving}
                  placeholder="Keterangan singkat capaian atau status verifikasi"
                  className="w-full min-h-11 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  disabled={saving}
                  className="press min-h-11 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="press min-h-11 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs inline-flex items-center gap-2 shadow transition disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{formState.id ? 'Simpan Perubahan' : 'Tambahkan Data'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===== MODAL KONFIRMASI HAPUS ===== */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
          onClick={() => !saving && setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Hapus Data Indikator?</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  Anda akan menghapus data <strong>{catalogByKode[deleteTarget.kode]?.nama || deleteTarget.kode}</strong> tahun{' '}
                  <strong>{deleteTarget.tahun}</strong>. Tindakan ini tidak dapat dibatalkan.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={saving}
                className="press min-h-11 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={saving}
                className="press min-h-11 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Ya, Hapus</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== MODAL METADATA ===== */}
      {selectedMetadata && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
          onClick={() => setSelectedMetadata(null)}
        >
          <div
            className="w-full max-w-md glass-panel rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-extrabold text-slate-800 dark:text-white">Detail Metadata Indikator</h3>
              <button
                type="button"
                onClick={() => setSelectedMetadata(null)}
                aria-label="Tutup metadata"
                className="press min-h-11 min-w-11 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400 font-semibold">Nama Indikator:</span>
                <p className="font-bold text-emerald-600 dark:text-emerald-400 text-sm mt-0.5">{selectedMetadata.title}</p>
              </div>

              <div>
                <span className="text-slate-500 dark:text-slate-400 font-semibold">Definisi Konseptual:</span>
                <p className="text-slate-700 dark:text-slate-200 mt-1 leading-relaxed bg-slate-50 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                  {selectedMetadata.definition}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400 block">Sumber Data</span>
                  <strong className="text-slate-800 dark:text-slate-200 mt-1 block">{selectedMetadata.source}</strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400 block">Arah Capaian</span>
                  <strong className="text-slate-800 dark:text-slate-200 mt-1 block">{selectedMetadata.polarity}</strong>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSelectedMetadata(null)}
                className="press min-h-11 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold"
              >
                Tutup Metadata
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
