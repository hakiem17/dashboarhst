import React, { useState, useEffect, useMemo } from 'react';
import {
  Newspaper,
  Instagram,
  RefreshCw,
  ExternalLink,
  Search,
  Clock,
  X,
  AlertCircle,
  LayoutGrid,
  List as ListIcon,
  Radio,
  Globe,
} from 'lucide-react';
import { useBeritaHst, formatTanggalBerita } from '../lib/useBeritaHst';

const VIEW_MODE_KEY = 'hst_berita_view_mode_v1';

function getInitialViewMode() {
  try {
    const saved = localStorage.getItem(VIEW_MODE_KEY);
    if (saved === 'grid' || saved === 'list') return saved;
  } catch {
    // abaikan
  }
  return 'grid';
}

function getSourceBadge(sourceType, sourceName) {
  if (sourceType === 'instagram') {
    return {
      label: sourceName || '@kominfo_hst',
      cls: 'bg-gradient-to-r from-pink-600 to-purple-600 text-white',
    };
  }
  if (sourceType === 'antara') {
    return {
      label: sourceName || 'ANTARA Kalsel',
      cls: 'bg-emerald-600/95 text-white',
    };
  }
  return {
    label: sourceName || 'Media Lokal HST',
    cls: 'bg-blue-600/95 text-white',
  };
}

// Komponen gambar berita dengan fallback bertingkat (HD -> thumbnail asli -> kartu grafis HST)
function NewsImage({ src, fallbackSrc, alt, className = '' }) {
  const [stage, setStage] = useState(0); // 0: primary, 1: fallback, 2: branded placeholder

  useEffect(() => {
    setStage(0);
  }, [src, fallbackSrc]);

  const activeSrc = stage === 0 ? src : stage === 1 ? fallbackSrc : '';

  if (!activeSrc || stage >= 2) {
    return (
      <div
        className={`w-full h-full bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 flex flex-col items-center justify-center p-4 text-center ${className}`}
      >
        <Newspaper className="w-8 h-8 text-emerald-400/80 mb-1.5" />
        <span className="text-xs font-bold text-emerald-200/90">Berita Kabupaten HST</span>
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      className={className}
      onError={() => {
        if (stage === 0 && fallbackSrc && fallbackSrc !== src) {
          setStage(1);
        } else {
          setStage(2);
        }
      }}
    />
  );
}

export default function PemantauanBeritaView({ onUnauthorized }) {
  const [autoSync, setAutoSync] = useState(true);
  const [viewMode, setViewMode] = useState(getInitialViewMode); // 'grid' | 'list'
  const [sourceFilter, setSourceFilter] = useState('ALL'); // 'ALL' | 'antara' | 'media' | 'instagram'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPost, setSelectedPost] = useState(null);

  const {
    loading,
    refreshing,
    username,
    profileUrl,
    fetchedAt,
    sources,
    items,
    isLive,
    error,
    refresh,
  } = useBeritaHst({ autoPoll: autoSync, onUnauthorized });

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_MODE_KEY, viewMode);
    } catch {
      // abaikan
    }
  }, [viewMode]);

  const query = searchQuery.trim().toLowerCase();

  const filteredItems = useMemo(() => {
    return items.filter((post) => {
      const matchSource = sourceFilter === 'ALL' || post.sourceType === sourceFilter;
      const matchQuery =
        !query ||
        (post.title || '').toLowerCase().includes(query) ||
        (post.summary || '').toLowerCase().includes(query) ||
        (post.sourceName || '').toLowerCase().includes(query);
      return matchSource && matchQuery;
    });
  }, [items, sourceFilter, query]);

  const sourceTabs = useMemo(() => {
    const list = [
      { id: 'ALL', label: `Semua (${items.length})` },
      { id: 'antara', label: `ANTARA Kalsel (${sources.antara || 0})` },
      { id: 'media', label: `Media Lokal HST (${sources.media || 0})` },
    ];
    if ((sources.instagram || 0) > 0) {
      list.push({ id: 'instagram', label: `IG @${username} (${sources.instagram})` });
    }
    return list;
  }, [items.length, sources, username]);

  return (
    <div className="space-y-5 pb-12">
      {/* Header Banner */}
      <div className="p-5 rounded-2xl glass-panel border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 via-teal-600 to-cyan-600 flex items-center justify-center text-white shadow-lg shrink-0">
              <Newspaper className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full border uppercase tracking-wider inline-flex items-center gap-1.5 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  {isLive ? 'Live Permanen · Tanpa Expired' : 'Memuat Sumber Berita'}
                </span>
                {fetchedAt && (
                  <span className="text-xs text-slate-600 dark:text-slate-400">
                    Diperbarui: {formatTanggalBerita(fetchedAt)}
                  </span>
                )}
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
                Pemantauan Berita Kabupaten Hulu Sungai Tengah
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Berita resmi &amp; isu daerah terkini otomatis dari <strong>ANTARA Kalsel (Rubrik HST)</strong>, media lokal HST/Barabai
                {(sources.instagram || 0) > 0 ? `, dan Instagram @${username}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoSync((v) => !v)}
              aria-pressed={autoSync}
              className={`press min-h-11 px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border transition ${
                autoSync
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                  : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
              }`}
            >
              <Radio className={`w-4 h-4 ${autoSync ? 'text-emerald-500 animate-pulse' : ''}`} />
              <span>{autoSync ? 'Auto-Sync 3 mnt' : 'Auto-Sync Nonaktif'}</span>
            </button>

            <button
              type="button"
              onClick={refresh}
              disabled={refreshing}
              className="press min-h-11 px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800 transition disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-emerald-500' : ''}`} />
              <span>Perbarui</span>
            </button>

            <a
              href={profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="press min-h-11 px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white shadow-md transition"
            >
              <Instagram className="w-4 h-4" />
              <span>@{username}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Toolbar: Toggle Thumbnail / List + Filter Sumber + Search */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            {/* Toggle Thumbnail / List */}
            <div
              className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              role="group"
              aria-label="Mode tampilan berita"
            >
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-pressed={viewMode === 'grid'}
                className={`press min-h-11 px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                  viewMode === 'grid'
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
                <span>Thumbnail</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-pressed={viewMode === 'list'}
                className={`press min-h-11 px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                  viewMode === 'list'
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <ListIcon className="w-4 h-4" />
                <span>List</span>
              </button>
            </div>

            {/* Source Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter sumber berita">
              {sourceTabs.map((tab) => {
                const active = sourceFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSourceFilter(tab.id)}
                    aria-pressed={active}
                    className={`press min-h-11 px-3 py-2 rounded-xl text-xs font-bold border transition ${
                      active
                        ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-500 shadow'
                        : 'bg-white dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Search */}
          <div className="relative w-full lg:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari berita atau isu HST..."
              className="w-full min-h-11 pl-9 pr-9 py-1.5 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-1 top-1/2 -translate-y-1/2 min-h-11 min-w-11 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Error Notice */}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-3 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Gangguan Sinkronisasi Berita</p>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading ? (
        viewMode === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-80 rounded-2xl bg-slate-200/70 dark:bg-slate-900/70 animate-pulse border border-slate-200 dark:border-slate-800"
              />
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-28 rounded-2xl bg-slate-200/70 dark:bg-slate-900/70 animate-pulse border border-slate-200 dark:border-slate-800"
              />
            ))}
          </div>
        )
      ) : filteredItems.length === 0 ? (
        <div className="p-10 rounded-2xl glass-panel border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-600 dark:text-slate-400">
          Tidak ada berita yang cocok dengan filter pencarian.
        </div>
      ) : viewMode === 'grid' ? (
        /* ===== MODE THUMBNAIL (GRID) ===== */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((post) => {
            const badge = getSourceBadge(post.sourceType, post.sourceName);
            return (
              <article
                key={post.id}
                className="dashboard-card rounded-2xl overflow-hidden flex flex-col border border-slate-200 dark:border-slate-800 hover:border-emerald-500/50 transition"
              >
                <button
                  type="button"
                  onClick={() => setSelectedPost(post)}
                  className="press relative aspect-[16/10] w-full bg-slate-900 overflow-hidden text-left group"
                >
                  <NewsImage
                    src={post.thumbnailUrl}
                    fallbackSrc={post.fallbackThumbUrl}
                    alt={post.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  <span
                    className={`absolute top-3 left-3 text-xs font-bold px-2.5 py-1 rounded-full shadow flex items-center gap-1 ${badge.cls}`}
                  >
                    {post.sourceType === 'instagram' ? (
                      <Instagram className="w-3.5 h-3.5" />
                    ) : (
                      <Globe className="w-3.5 h-3.5" />
                    )}
                    <span className="max-w-[160px] truncate">{badge.label}</span>
                  </span>
                </button>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div className="space-y-1.5">
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      {formatTanggalBerita(post.timestamp)}
                    </p>
                    <button type="button" onClick={() => setSelectedPost(post)} className="text-left block w-full">
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug line-clamp-2 hover:text-emerald-600 dark:hover:text-emerald-400 transition">
                        {post.title}
                      </h3>
                    </button>
                    {post.summary && post.summary !== post.title && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {post.summary}
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedPost(post)}
                      className="press min-h-11 px-3 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 transition"
                    >
                      Ringkasan
                    </button>
                    <a
                      href={post.permalink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="press min-h-11 px-3.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 transition"
                    >
                      <span>Baca Sumber</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* ===== MODE LIST ===== */
        <div className="space-y-3">
          {filteredItems.map((post) => {
            const badge = getSourceBadge(post.sourceType, post.sourceName);
            return (
              <article
                key={post.id}
                className="dashboard-card rounded-2xl p-3 sm:p-4 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/50 transition flex flex-col sm:flex-row sm:items-center gap-4"
              >
                <button
                  type="button"
                  onClick={() => setSelectedPost(post)}
                  className="press relative w-full sm:w-40 h-44 sm:h-24 rounded-xl overflow-hidden bg-slate-900 shrink-0 group"
                >
                  <NewsImage
                    src={post.thumbnailUrl}
                    fallbackSrc={post.fallbackThumbUrl}
                    alt={post.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                </button>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${badge.cls}`}>
                      {post.sourceType === 'instagram' ? (
                        <Instagram className="w-3 h-3" />
                      ) : (
                        <Globe className="w-3 h-3" />
                      )}
                      {badge.label}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {formatTanggalBerita(post.timestamp)}
                    </span>
                  </div>

                  <button type="button" onClick={() => setSelectedPost(post)} className="text-left block w-full">
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400 transition line-clamp-2">
                      {post.title}
                    </h3>
                    {post.summary && post.summary !== post.title && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mt-0.5 leading-relaxed">
                        {post.summary}
                      </p>
                    )}
                  </button>
                </div>

                <div className="flex sm:flex-col items-center justify-end gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedPost(post)}
                    className="press min-h-11 px-4 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition w-full sm:w-32"
                  >
                    Ringkasan
                  </button>
                  <a
                    href={post.permalink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="press min-h-11 px-4 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 inline-flex items-center justify-center gap-1.5 transition w-full sm:w-32"
                  >
                    <span>Buka Berita</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Detail Berita */}
      {selectedPost && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md"
          onClick={() => setSelectedPost(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-full inline-flex items-center gap-1.5 ${
                    getSourceBadge(selectedPost.sourceType, selectedPost.sourceName).cls
                  }`}
                >
                  {selectedPost.sourceType === 'instagram' ? (
                    <Instagram className="w-3.5 h-3.5" />
                  ) : (
                    <Globe className="w-3.5 h-3.5" />
                  )}
                  {selectedPost.sourceName}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {formatTanggalBerita(selectedPost.timestamp)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPost(null)}
                aria-label="Tutup pratinjau"
                className="press min-h-11 min-w-11 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="w-full max-h-[420px] aspect-[16/10] bg-slate-950 overflow-hidden">
              <NewsImage
                src={selectedPost.thumbnailUrl}
                fallbackSrc={selectedPost.fallbackThumbUrl}
                alt={selectedPost.title}
                className="w-full h-full object-contain bg-slate-950"
              />
            </div>

            <div className="p-5 space-y-4">
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white leading-snug">
                {selectedPost.title}
              </h3>
              {selectedPost.summary && selectedPost.summary !== selectedPost.title && (
                <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                  {selectedPost.summary}
                </p>
              )}

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
                <a
                  href={selectedPost.permalink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="press min-h-11 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-2 transition"
                >
                  <span>Baca Berita Lengkap di {selectedPost.sourceName}</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
