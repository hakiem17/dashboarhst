import { useState, useEffect, useCallback } from 'react';
import { beritaTerkini } from '../data/mockData';

const DEFAULT_USERNAME = 'kominfo_hst';
const POLL_INTERVAL_MS = 3 * 60 * 1000; // Cek pembaruan otomatis tiap 3 menit

// Cache klien bersama agar HomeView & PemantauanBeritaView langsung sinkron
let sharedState = null;

function fallbackPosts(profileUrl) {
  return beritaTerkini.map((b) => ({
    id: `fallback-${b.id}`,
    title: b.judul,
    summary: b.judul,
    caption: b.judul,
    mediaType: 'IMAGE',
    mediaUrl: b.thumbnail,
    thumbnailUrl: b.thumbnail,
    fallbackThumbUrl: b.thumbnail,
    permalink: profileUrl,
    timestamp: b.tanggal,
    sourceName: b.kategori || 'Diskominfo SP HST',
    sourceType: 'antara',
    username: b.kategori || 'Diskominfo SP HST',
    isFallback: true,
  }));
}

export function formatTanggalBerita(val) {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function useBeritaHst({ autoPoll = true, onUnauthorized } = {}) {
  const [state, setState] = useState(
    () =>
      sharedState || {
        loading: true,
        refreshing: false,
        username: DEFAULT_USERNAME,
        profileUrl: `https://www.instagram.com/${DEFAULT_USERNAME}/`,
        fetchedAt: null,
        sources: { antara: 0, media: 0, instagram: 0 },
        posts: [],
        error: '',
      }
  );

  const fetchFeed = useCallback(
    async ({ refresh = false, silent = false } = {}) => {
      if (!silent) {
        setState((prev) => ({
          ...prev,
          loading: !refresh && prev.posts.length === 0,
          refreshing: refresh,
          error: '',
        }));
      }

      try {
        const res = await fetch(refresh ? '/api/berita?refresh=1' : '/api/berita');
        if (res.status === 401) {
          onUnauthorized?.();
          return;
        }
        const data = await res.json().catch(() => ({}));
        const next = {
          loading: false,
          refreshing: false,
          username: data.username || DEFAULT_USERNAME,
          profileUrl: data.profileUrl || `https://www.instagram.com/${DEFAULT_USERNAME}/`,
          fetchedAt: data.fetchedAt || new Date().toISOString(),
          sources: data.sources || { antara: 0, media: 0, instagram: 0 },
          posts: Array.isArray(data.items) ? data.items : [],
          error: !res.ok ? data.error || 'Gagal memuat pemantauan berita.' : '',
        };
        sharedState = next;
        setState(next);
      } catch {
        setState((prev) => ({
          ...prev,
          loading: false,
          refreshing: false,
          error: silent ? prev.error : 'Tidak dapat terhubung ke layanan pemantauan berita.',
        }));
      }
    },
    [onUnauthorized]
  );

  useEffect(() => {
    fetchFeed({ silent: Boolean(sharedState) });
  }, [fetchFeed]);

  // Auto-sync tiap 3 menit saat tab aktif, dan langsung cek ulang saat kembali ke tab
  useEffect(() => {
    if (!autoPoll) return undefined;
    const tick = () => {
      if (document.visibilityState === 'visible') fetchFeed({ silent: true });
    };
    const timer = setInterval(tick, POLL_INTERVAL_MS);
    const onVis = () => {
      if (document.visibilityState === 'visible') fetchFeed({ silent: true });
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [autoPoll, fetchFeed]);

  const isLive = state.posts.length > 0;
  const items = isLive ? state.posts : fallbackPosts(state.profileUrl);

  return {
    ...state,
    isLive,
    items,
    refresh: () => fetchFeed({ refresh: true }),
  };
}
