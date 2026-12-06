import { useState, useEffect, useCallback, useMemo } from 'react';
import { indikatorMakro as fallbackKpiList } from '../data/mockData';

// Store bersama agar perubahan CRUD langsung tercermin di HomeView & DataStrategisView
let sharedStore = {
  loaded: false,
  storage: 'local',
  catalog: [],
  rows: [],
};
const listeners = new Set();

function notifyListeners() {
  for (const fn of listeners) fn({ ...sharedStore });
}

export function formatAngkaId(val, decimals = 2) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
  return Number(val).toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function evaluateCapaian(polarity, target, realisasi) {
  if (realisasi === null || realisasi === undefined) {
    return {
      code: 'pending',
      label: 'Belum Realisasi',
      badgeCls: 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30',
    };
  }
  if (target === null || target === undefined) {
    return {
      code: 'recorded',
      label: 'Tercatat',
      badgeCls: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
    };
  }

  const r = Number(realisasi);
  const t = Number(target);
  const achieved = polarity === 'lower' ? r <= t : r >= t;
  if (achieved) {
    return {
      code: 'achieved',
      label: 'Tercapai',
      badgeCls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    };
  }

  const near = polarity === 'lower' ? r <= t * 1.05 : r >= t * 0.95;
  if (near) {
    return {
      code: 'near',
      label: 'Mendekati',
      badgeCls: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30',
    };
  }

  return {
    code: 'below',
    label: 'Belum Tercapai',
    badgeCls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
  };
}

export function buildHomeKpiCards(catalog, rows) {
  if (!catalog.length || !rows.length) {
    return { cards: fallbackKpiList, latestYear: '2025' };
  }

  let globalLatestYear = 0;

  const cards = catalog.map((meta) => {
    const indRows = rows
      .filter((r) => r.kode === meta.kode)
      .sort((a, b) => a.tahun - b.tahun);

    const withReal = indRows.filter((r) => r.realisasi !== null && r.realisasi !== undefined);
    const latestReal = withReal[withReal.length - 1] || indRows[indRows.length - 1];
    const prevReal = withReal.length >= 2 ? withReal[withReal.length - 2] : null;

    if (latestReal?.tahun && latestReal.realisasi !== null) {
      globalLatestYear = Math.max(globalLatestYear, latestReal.tahun);
    }

    const latestVal = latestReal?.realisasi ?? latestReal?.target ?? 0;
    const latestTargetRow =
      indRows.find((r) => r.tahun === latestReal?.tahun && r.target !== null) ||
      [...indRows].reverse().find((r) => r.target !== null);

    let delta = '';
    let deltaGood = true;
    let trend = 'stable';

    if (latestReal && prevReal && latestReal.realisasi !== null && prevReal.realisasi !== null) {
      const diff = Number((latestReal.realisasi - prevReal.realisasi).toFixed(meta.decimals));
      const sign = diff > 0 ? '+' : '';
      delta = `${sign}${formatAngkaId(diff, meta.decimals)}`;
      if (diff === 0) {
        trend = 'stable';
        deltaGood = true;
      } else if (meta.polarity === 'lower') {
        deltaGood = diff < 0;
        trend = diff < 0 ? 'down-good' : 'up';
      } else {
        deltaGood = diff > 0;
        trend = diff > 0 ? 'up' : 'down-good';
      }
    }

    const capaian = evaluateCapaian(meta.polarity, latestReal?.target, latestReal?.realisasi);

    return {
      no: meta.no,
      kode: meta.kode,
      label: meta.label,
      value: formatAngkaId(latestVal, meta.decimals),
      target:
        latestTargetRow && latestTargetRow.target !== null
          ? `Target ${latestTargetRow.tahun}: ${formatAngkaId(latestTargetRow.target, meta.decimals)}`
          : 'Target belum diisi',
      prefix: meta.prefix || '',
      color: meta.color,
      trend,
      delta,
      deltaGood,
      capaian,
      tahunRealisasi: latestReal?.tahun || null,
      history: withReal.slice(-5).map((r) => Number(r.realisasi)),
    };
  });

  return {
    cards,
    latestYear: globalLatestYear ? String(globalLatestYear) : '2025',
  };
}

export function useIndikatorMakro({ onUnauthorized } = {}) {
  const [store, setStore] = useState(() => ({ ...sharedStore }));
  const [loading, setLoading] = useState(!sharedStore.loaded);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    listeners.add(setStore);
    return () => listeners.delete(setStore);
  }, []);

  const fetchAll = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      setError('');
      try {
        const res = await fetch('/api/indikator-makro');
        if (res.status === 401) {
          onUnauthorized?.();
          return;
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Gagal memuat 8 indikator makro.');
        sharedStore = {
          loaded: true,
          storage: data.storage || 'local',
          catalog: Array.isArray(data.catalog) ? data.catalog : [],
          rows: Array.isArray(data.rows) ? data.rows : [],
        };
        notifyListeners();
      } catch (err) {
        setError(err.message || 'Gagal memuat 8 indikator makro.');
      } finally {
        setLoading(false);
      }
    },
    [onUnauthorized]
  );

  useEffect(() => {
    fetchAll({ silent: sharedStore.loaded });
  }, [fetchAll]);

  const mutate = useCallback(
    async (method, payload, query = '') => {
      setSaving(true);
      setError('');
      try {
        const res = await fetch(`/api/indikator-makro${query}`, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: payload !== undefined ? JSON.stringify(payload) : undefined,
        });
        if (res.status === 401) {
          onUnauthorized?.();
          return { ok: false, error: 'Sesi berakhir. Silakan masuk kembali.' };
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = data.error || 'Gagal menyimpan perubahan.';
          setError(msg);
          return { ok: false, error: msg };
        }
        await fetchAll({ silent: true });
        return { ok: true, data };
      } catch {
        const msg = 'Tidak dapat terhubung ke server.';
        setError(msg);
        return { ok: false, error: msg };
      } finally {
        setSaving(false);
      }
    },
    [fetchAll, onUnauthorized]
  );

  const createRow = useCallback((record) => mutate('POST', record), [mutate]);
  const updateRow = useCallback((record) => mutate('PUT', record), [mutate]);
  const deleteRow = useCallback((id) => mutate('DELETE', undefined, `?id=${encodeURIComponent(id)}`), [mutate]);

  const homeKpis = useMemo(
    () => buildHomeKpiCards(store.catalog, store.rows),
    [store.catalog, store.rows]
  );

  const years = useMemo(
    () => [...new Set(store.rows.map((r) => r.tahun))].sort((a, b) => b - a),
    [store.rows]
  );

  return {
    catalog: store.catalog,
    rows: store.rows,
    storage: store.storage,
    years,
    homeCards: homeKpis.cards,
    latestYear: homeKpis.latestYear,
    loading,
    saving,
    error,
    refresh: () => fetchAll(),
    createRow,
    updateRow,
    deleteRow,
  };
}
