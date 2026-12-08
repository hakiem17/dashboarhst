import React, { useState, useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, GeoJSON, Polygon, useMap } from 'react-leaflet';
import {
  MapPin,
  Users,
  School,
  HeartPulse,
  Search,
  Layers,
  CheckCircle2,
  Maximize2,
  Map as MapIcon,
  Home,
  X,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { kecamatanList } from '../data/mockData';
import L from 'leaflet';
import TouchMap from '../components/TouchMap';

// Bounds resmi Kabupaten Hulu Sungai Tengah dari GeoJSON Batas Wilayah
const HST_BOUNDS = [
  [-2.783, 115.155],
  [-2.452, 115.822],
];

const HST_MAX_BOUNDS = [
  [-2.82, 115.11],
  [-2.41, 115.86],
];

const WORLD_RING = [
  [-85, -180],
  [-85, 180],
  [85, 180],
  [85, -180],
];

function buildHstMaskPositions(kecGeo) {
  if (!kecGeo?.features?.length) return null;
  const holes = kecGeo.features
    .filter((f) => f.geometry?.type === 'Polygon' && f.geometry.coordinates?.[0])
    .map((f) => f.geometry.coordinates[0].map(([lng, lat]) => [lat, lng]));
  return [WORLD_RING, ...holes];
}

// Cache di memori agar perpindahan tab tidak memuat ulang GeoJSON
let geoCache = null;

const getKecByName = (name) => {
  const upper = String(name || '').trim().toUpperCase();
  return kecamatanList.find((k) => k.nama.toUpperCase() === upper) || null;
};

const getKecColor = (name) => getKecByName(name)?.color || '#3b82f6';

// Fix Default Leaflet Marker Icon issue in React
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const createKecLabelIcon = (name, isSelected) =>
  L.divIcon({
    className: 'custom-kec-label',
    html: `<div style="
      display: inline-block;
      width: max-content;
      background-color: ${isSelected ? '#0284c7' : 'rgba(255, 255, 255, 0.94)'};
      color: ${isSelected ? '#ffffff' : '#0f172a'};
      border: 1.5px solid ${isSelected ? '#0369a1' : '#64748b'};
      font-size: 12px;
      font-weight: 800;
      line-height: 1.2;
      padding: 2px 8px;
      border-radius: 6px;
      box-shadow: 0 2px 6px rgba(0,0,0,0.28);
      white-space: nowrap;
      pointer-events: none;
      transform: translate(-50%, -50%);
    ">${name}</div>`,
    iconSize: null,
    iconAnchor: [0, 0],
  });

const createDesaLabelIcon = (name) =>
  L.divIcon({
    className: 'custom-desa-label',
    html: `<div style="
      display: inline-block;
      width: max-content;
      background-color: #059669;
      color: #ffffff;
      border: 1.5px solid #ecfdf5;
      font-size: 12px;
      font-weight: 800;
      line-height: 1.2;
      padding: 3px 9px;
      border-radius: 8px;
      box-shadow: 0 3px 10px rgba(0,0,0,0.35);
      white-space: nowrap;
      pointer-events: none;
      transform: translate(-50%, -50%);
    ">${name}</div>`,
    iconSize: null,
    iconAnchor: [0, 0],
  });

// Mengatur zoom otomatis peta sesuai bounds wilayah yang dipilih
function MapBoundsController({ bounds, fitNonce }) {
  const map = useMap();
  useEffect(() => {
    if (!bounds) return;
    map.invalidateSize();
    map.fitBounds(bounds, { padding: [8, 8], maxZoom: 14.5, animate: true });
  }, [map, bounds, fitNonce]);
  return null;
}

export default function PetaAdministrasiView({ darkMode = true }) {
  const [geoData, setGeoData] = useState(geoCache);
  const [loadingGeo, setLoadingGeo] = useState(!geoCache);
  const [geoError, setGeoError] = useState('');

  const maskPositions = useMemo(() => buildHstMaskPositions(geoData?.kecamatan), [geoData]);
  const maskFill = darkMode ? '#0f172a' : '#e2e8f0';

  const [selectedKecamatan, setSelectedKecamatan] = useState(kecamatanList[0]);
  const [selectedDesa, setSelectedDesa] = useState(null);
  // Mode layer: 'kecamatan' | 'desa-kec' | 'desa-all'
  const [layerMode, setLayerMode] = useState('desa-kec');
  const [listTab, setListTab] = useState('kecamatan');
  const [filterKategori, setFilterKategori] = useState('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeBounds, setActiveBounds] = useState(HST_BOUNDS);
  const [fitNonce, setFitNonce] = useState(0);

  useEffect(() => {
    if (geoCache) return;
    let cancelled = false;
    setLoadingGeo(true);
    Promise.all([
      fetch('/geo/kecamatan_hst.geojson').then((r) => {
        if (!r.ok) throw new Error('Gagal memuat batas kecamatan');
        return r.json();
      }),
      fetch('/geo/desa_hst.geojson').then((r) => {
        if (!r.ok) throw new Error('Gagal memuat batas desa/kelurahan');
        return r.json();
      }),
    ])
      .then(([kecamatan, desa]) => {
        if (cancelled) return;
        geoCache = { kecamatan, desa };
        setGeoData(geoCache);
        setLoadingGeo(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setGeoError(err.message || 'Gagal memuat data GeoJSON batas wilayah.');
        setLoadingGeo(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const kecFeatureByName = useMemo(() => {
    const map = {};
    for (const f of geoData?.kecamatan?.features || []) {
      map[String(f.properties?.nama || '').toUpperCase()] = f;
    }
    return map;
  }, [geoData]);

  // Daftar desa pada kecamatan yang sedang dipilih
  const desaInSelectedKec = useMemo(() => {
    if (!geoData?.desa || !selectedKecamatan) return [];
    const target = selectedKecamatan.nama.toUpperCase();
    return geoData.desa.features
      .filter((f) => String(f.properties?.kecamatan || '').toUpperCase() === target)
      .sort((a, b) => a.properties.nama.localeCompare(b.properties.nama, 'id'));
  }, [geoData, selectedKecamatan]);

  // FeatureCollection desa untuk dirender di peta sesuai layerMode
  const visibleDesaGeo = useMemo(() => {
    if (!geoData?.desa || layerMode === 'kecamatan') return null;
    if (layerMode === 'desa-all') return geoData.desa;
    return {
      type: 'FeatureCollection',
      features: desaInSelectedKec,
    };
  }, [geoData, layerMode, desaInSelectedKec]);

  const query = searchQuery.trim().toLowerCase();

  const filteredKecamatan = useMemo(() => {
    return kecamatanList.filter((k) => {
      const matchSearch =
        !query ||
        k.nama.toLowerCase().includes(query) ||
        k.ibuKota.toLowerCase().includes(query) ||
        (k.kode || '').includes(query);
      const matchKategori = filterKategori === 'Semua' || k.kategori.includes(filterKategori);
      return matchSearch && matchKategori;
    });
  }, [query, filterKategori]);

  // Pencarian cepat desa/kelurahan lintas 169 wilayah
  const matchingDesaSearch = useMemo(() => {
    if (!query || !geoData?.desa) return [];
    return geoData.desa.features
      .filter(
        (f) =>
          f.properties.nama.toLowerCase().includes(query) ||
          f.properties.kode.includes(query)
      )
      .slice(0, 12);
  }, [query, geoData]);

  const handleSelectKecamatan = (kec, { zoom = false } = {}) => {
    setSelectedKecamatan(kec);
    setSelectedDesa(null);
    if (zoom) {
      const feat = kecFeatureByName[kec.nama.toUpperCase()];
      if (feat?.properties?.bounds) {
        setActiveBounds(feat.properties.bounds);
        setFitNonce((n) => n + 1);
      }
    }
  };

  const handleSelectDesaFeature = (feature) => {
    const p = feature.properties;
    const parentKec = getKecByName(p.kecamatan);
    if (parentKec) setSelectedKecamatan(parentKec);
    setSelectedDesa(p);
    if (layerMode === 'kecamatan') setLayerMode('desa-kec');
    if (p.bounds) {
      setActiveBounds(p.bounds);
      setFitNonce((n) => n + 1);
    }
  };

  const handleResetView = () => {
    setSelectedDesa(null);
    setActiveBounds(HST_BOUNDS);
    setFitNonce((n) => n + 1);
  };

  const handleChangeLayer = (mode) => {
    setLayerMode(mode);
    if (mode === 'kecamatan' || mode === 'desa-all') {
      setSelectedDesa(null);
      setActiveBounds(HST_BOUNDS);
      setFitNonce((n) => n + 1);
    } else if (mode === 'desa-kec' && selectedKecamatan) {
      const feat = kecFeatureByName[selectedKecamatan.nama.toUpperCase()];
      if (feat?.properties?.bounds) {
        setActiveBounds(feat.properties.bounds);
        setFitNonce((n) => n + 1);
      }
    }
  };

  const totalDesaKelurahan = (selectedKecamatan?.desaCount || 0) + (selectedKecamatan?.kelurahanCount || 0);

  return (
    <div className="space-y-5 pb-12">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 p-5 rounded-2xl glass-panel border border-slate-200 dark:border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 uppercase tracking-wider">
                GIS Batas Resmi 2024
              </span>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                11 Kecamatan · 161 Desa &amp; 8 Kelurahan · 1.573,41 km²
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-800 dark:text-white mt-1">
              Peta Administrasi Kabupaten Hulu Sungai Tengah
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Batas wilayah GeoJSON resmi hasil kesepakatan &amp; verifikasi teknis Kabupaten HST
            </p>
          </div>

          {/* Search & Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kecamatan atau desa..."
                className="w-full sm:w-56 min-h-11 pl-9 pr-9 py-1.5 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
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

            <select
              value={filterKategori}
              onChange={(e) => setFilterKategori(e.target.value)}
              aria-label="Filter kategori kecamatan"
              className="min-h-11 px-3 py-1.5 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
            >
              <option value="Semua">Semua Kategori</option>
              <option value="Pusat">Pusat Perkotaan</option>
              <option value="Ekowisata">Ekowisata &amp; Meratus</option>
              <option value="Pertanian">Pertanian &amp; Padi</option>
              <option value="Perkebunan">Perkebunan</option>
            </select>
          </div>
        </div>

        {/* Layer Switcher + Reset View */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Pilihan lapisan batas wilayah">
            {[
              { id: 'kecamatan', label: 'Batas Kecamatan (11)', icon: MapIcon },
              {
                id: 'desa-kec',
                label: `Desa di ${selectedKecamatan?.nama || 'Kecamatan'} (${desaInSelectedKec.length})`,
                icon: Home,
              },
              { id: 'desa-all', label: 'Semua Desa/Kelurahan (169)', icon: Layers },
            ].map((item) => {
              const Icon = item.icon;
              const active = layerMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleChangeLayer(item.id)}
                  className={`press min-h-11 px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition border ${
                    active
                      ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-950/30'
                      : 'bg-slate-100 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleResetView}
            className="press min-h-11 px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800 transition"
          >
            <Maximize2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Reset Tampilan HST</span>
          </button>
        </div>

        {/* Hasil Pencarian Cepat Desa/Kelurahan */}
        {matchingDesaSearch.length > 0 && (
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
            <p className="text-xs font-bold text-slate-600 dark:text-slate-400 mb-2">
              Desa/Kelurahan cocok ({matchingDesaSearch.length}):
            </p>
            <div className="flex flex-wrap gap-2">
              {matchingDesaSearch.map((feat) => (
                <button
                  key={feat.properties.kode}
                  type="button"
                  onClick={() => handleSelectDesaFeature(feat)}
                  className="press min-h-11 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border border-emerald-500/30 transition"
                >
                  {feat.properties.jenis === 'Kelurahan' ? 'Kel. ' : ''}
                  {feat.properties.nama} · <span className="opacity-75">{feat.properties.kecamatan}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Main Content Grid: Map & Details Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Leaflet Map Column (2 Cols) */}
        <TouchMap className="lg:col-span-2 h-[540px] lg:h-[620px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-2xl">
          {loadingGeo && (
            <div className="absolute inset-0 z-[600] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm text-white text-sm font-semibold gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
              <span>Memuat data GeoJSON batas wilayah HST…</span>
            </div>
          )}

          {geoError && (
            <div className="absolute inset-0 z-[600] flex items-center justify-center bg-slate-950/85 p-6 text-center">
              <div className="max-w-sm space-y-2 text-rose-300 text-sm">
                <AlertCircle className="w-8 h-8 mx-auto text-rose-400" />
                <p className="font-bold">{geoError}</p>
              </div>
            </div>
          )}

          <MapContainer
            bounds={HST_BOUNDS}
            minZoom={9.5}
            maxZoom={16}
            zoomSnap={0}
            zoomDelta={0.5}
            maxBounds={HST_MAX_BOUNDS}
            maxBoundsViscosity={1.0}
            scrollWheelZoom={true}
            style={{ width: '100%', height: '100%', background: maskFill }}
            attributionControl={false}
          >
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

            <MapBoundsController bounds={activeBounds} fitNonce={fitNonce} />

            {/* Masker semi-transparan wilayah luar HST agar kabupaten tetangga tetap terlihat samar */}
            {maskPositions && (
              <Polygon
                positions={maskPositions}
                interactive={false}
                pathOptions={{
                  stroke: false,
                  fillColor: maskFill,
                  fillOpacity: darkMode ? 0.56 : 0.46,
                  fillRule: 'evenodd',
                }}
              />
            )}

            {/* Layer 1: Batas 11 Kecamatan Resmi (Batas Wilayah/map.json) */}
            {geoData?.kecamatan && (
              <GeoJSON
                key={`kec-${selectedKecamatan?.id}-${layerMode}`}
                data={geoData.kecamatan}
                style={(feature) => {
                  const name = feature?.properties?.nama || '';
                  const isSelected =
                    selectedKecamatan && selectedKecamatan.nama.toUpperCase() === name.toUpperCase();
                  const color = getKecColor(name);
                  const showingDesaInside = layerMode === 'desa-kec' && isSelected;
                  const showingAllDesa = layerMode === 'desa-all';

                  return {
                    color: isSelected ? '#0f172a' : '#475569',
                    weight: isSelected ? 3 : 1.5,
                    dashArray: showingAllDesa ? '4 4' : undefined,
                    fillColor: color,
                    fillOpacity: showingAllDesa ? 0.08 : showingDesaInside ? 0.12 : isSelected ? 0.65 : 0.38,
                  };
                }}
                onEachFeature={(feature, layer) => {
                  const p = feature?.properties || {};
                  const kec = getKecByName(p.nama);
                  if (!kec) return;
                  layer.on({
                    click: () => handleSelectKecamatan(kec, { zoom: layerMode === 'desa-kec' }),
                    mouseover: (e) => {
                      if (layerMode === 'kecamatan') {
                        e.target.setStyle({ fillOpacity: 0.78, weight: 2.5, color: '#0f172a' });
                      }
                    },
                    mouseout: (e) => {
                      if (layerMode === 'kecamatan') {
                        const isSelected = selectedKecamatan?.id === kec.id;
                        e.target.setStyle({
                          fillOpacity: isSelected ? 0.65 : 0.38,
                          weight: isSelected ? 3 : 1.5,
                          color: isSelected ? '#0f172a' : '#475569',
                        });
                      }
                    },
                  });
                  if (layerMode === 'kecamatan') {
                    layer.bindTooltip(
                      `<div style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 12px; padding: 2px 4px;">
                        <strong style="color: #0f172a;">Kecamatan ${kec.nama}</strong><br/>
                        <span style="color: #475569;">${p.totalDesaKelurahan} Desa/Kel · ${p.luasKm2} km²</span><br/>
                        <span style="color: #0284c7; font-weight: 700;">${kec.populasi.toLocaleString('id-ID')} Jiwa</span>
                      </div>`,
                      { direction: 'top', sticky: true, opacity: 0.96 }
                    );
                  }
                }}
              />
            )}

            {/* Layer 2: Batas 169 Desa/Kelurahan Resmi (Batas Wilayah/desa_hst.geojson) */}
            {visibleDesaGeo && (
              <GeoJSON
                key={`desa-${layerMode}-${selectedKecamatan?.id}-${selectedDesa?.kode || 'none'}`}
                data={visibleDesaGeo}
                style={(feature) => {
                  const p = feature?.properties || {};
                  const isSelDesa = selectedDesa?.kode === p.kode;
                  const parentColor = getKecColor(p.kecamatan);
                  return {
                    color: isSelDesa ? '#064e3b' : '#ffffff',
                    weight: isSelDesa ? 3 : layerMode === 'desa-all' ? 0.9 : 1.5,
                    fillColor: isSelDesa ? '#10b981' : parentColor,
                    fillOpacity: isSelDesa ? 0.82 : layerMode === 'desa-all' ? 0.48 : 0.55,
                  };
                }}
                onEachFeature={(feature, layer) => {
                  const p = feature?.properties || {};
                  layer.on({
                    click: () => handleSelectDesaFeature(feature),
                    mouseover: (e) => {
                      e.target.setStyle({
                        fillOpacity: 0.85,
                        weight: 2.5,
                        color: '#0f172a',
                      });
                    },
                    mouseout: (e) => {
                      const isSelDesa = selectedDesa?.kode === p.kode;
                      e.target.setStyle({
                        fillOpacity: isSelDesa ? 0.82 : layerMode === 'desa-all' ? 0.48 : 0.55,
                        weight: isSelDesa ? 3 : layerMode === 'desa-all' ? 0.9 : 1.5,
                        color: isSelDesa ? '#064e3b' : '#ffffff',
                      });
                    },
                  });
                  layer.bindTooltip(
                    `<div style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 12px; padding: 2px 4px;">
                      <strong style="color: #0f172a;">${p.jenis} ${p.nama}</strong><br/>
                      <span style="color: #475569;">Kec. ${p.kecamatan} · Kode ${p.kode}</span><br/>
                      <span style="color: #059669; font-weight: 700;">Luas: ${p.luasKm2.toLocaleString('id-ID')} km²</span>
                    </div>`,
                    { direction: 'top', sticky: true, opacity: 0.96 }
                  );
                }}
              />
            )}

            {/* Label 11 Kecamatan tepat di centroid dalam poligon */}
            {filteredKecamatan.map((kec) => (
              <Marker
                key={`label-${kec.id}`}
                position={[kec.lat, kec.lng]}
                icon={createKecLabelIcon(kec.nama, kec.id === selectedKecamatan?.id)}
                keyboard={false}
                eventHandlers={{
                  click: () => handleSelectKecamatan(kec, { zoom: layerMode === 'desa-kec' }),
                }}
              />
            ))}

            {/* Label khusus untuk Desa/Kelurahan yang sedang dipilih */}
            {selectedDesa?.centroid && (
              <Marker
                key={`desa-label-${selectedDesa.kode}`}
                position={selectedDesa.centroid}
                icon={createDesaLabelIcon(`${selectedDesa.jenis === 'Kelurahan' ? 'Kel. ' : ''}${selectedDesa.nama}`)}
                keyboard={false}
              />
            )}
          </MapContainer>

          {/* Gradasi transparan radial di tepi peta agar fokus tetap ke HST */}
          <div
            aria-hidden="true"
            className="absolute inset-0 z-[350] pointer-events-none"
            style={{
              background: darkMode
                ? 'radial-gradient(ellipse 70% 68% at 50% 50%, transparent 48%, rgba(15, 23, 42, 0.35) 78%, rgba(15, 23, 42, 0.82) 100%)'
                : 'radial-gradient(ellipse 70% 68% at 50% 50%, transparent 48%, rgba(226, 232, 240, 0.35) 78%, rgba(226, 232, 240, 0.78) 100%)',
            }}
          />

          {/* Map Overlay Badge */}
          <div className="absolute bottom-4 left-4 z-20 glass-panel px-3 py-2 rounded-xl text-xs text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/80 shadow-lg pointer-events-none">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="font-semibold text-slate-800 dark:text-white">
                {layerMode === 'kecamatan'
                  ? 'Lapisan: 11 Kecamatan HST'
                  : layerMode === 'desa-all'
                    ? 'Lapisan: 169 Desa/Kelurahan HST'
                    : `Lapisan: ${desaInSelectedKec.length} Desa/Kel Kec. ${selectedKecamatan?.nama}`}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Sentuh poligon untuk detail batas wilayah
            </p>
          </div>
        </TouchMap>

        {/* Right Column: Detail Panel + Switchable List */}
        <div className="space-y-4">
          {/* Selected Desa Highlight Card */}
          {selectedDesa && (
            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-400/50 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                    {selectedDesa.jenis} Terpilih
                  </span>
                  <h4 className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
                    {selectedDesa.jenis} {selectedDesa.nama}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Kecamatan {selectedDesa.kecamatan} · Kode {selectedDesa.kode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDesa(null)}
                  aria-label="Tutup detail desa"
                  className="press min-h-11 min-w-11 flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-emerald-500/20 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-emerald-500/20 text-xs">
                <span className="text-slate-600 dark:text-slate-300">Luas Poligon GeoJSON</span>
                <span className="font-extrabold text-emerald-700 dark:text-emerald-300">
                  {selectedDesa.luasKm2.toLocaleString('id-ID')} km²
                </span>
              </div>
              {selectedDesa.sumber && (
                <p className="text-xs text-slate-600 dark:text-slate-400">{selectedDesa.sumber}</p>
              )}
            </div>
          )}

          {/* Selected Kecamatan Detail Panel */}
          {selectedKecamatan && (
            <div className="p-5 rounded-2xl glass-panel border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                      {selectedKecamatan.kategori}
                    </span>
                    {selectedKecamatan.kode && (
                      <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400">
                        Kode {selectedKecamatan.kode}
                      </span>
                    )}
                  </div>
                  <h3 className="text-xl font-extrabold text-slate-800 dark:text-white mt-1">
                    Kecamatan {selectedKecamatan.nama}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Ibu Kota: <strong className="text-slate-800 dark:text-slate-200">{selectedKecamatan.ibuKota}</strong>
                  </p>
                </div>
                <div
                  className="p-2.5 rounded-xl border text-white shrink-0"
                  style={{
                    backgroundColor: `${selectedKecamatan.color}25`,
                    borderColor: `${selectedKecamatan.color}66`,
                    color: selectedKecamatan.color,
                  }}
                >
                  <MapPin className="w-5 h-5" />
                </div>
              </div>

              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-100 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                {selectedKecamatan.deskripsi}
              </p>

              {/* Stats Grid */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-slate-100/60 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                    <Users className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Penduduk</span>
                  </div>
                  <p className="text-sm font-extrabold text-slate-800 dark:text-white mt-1">
                    {selectedKecamatan.populasi.toLocaleString('id-ID')} Jiwa
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-100/60 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                    <Layers className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                    <span>Luas GeoJSON</span>
                  </div>
                  <p className="text-sm font-extrabold text-slate-800 dark:text-white mt-1">
                    {selectedKecamatan.luas.toLocaleString('id-ID')} km²
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-100/60 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                    <Home className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Desa / Kel.</span>
                  </div>
                  <p className="text-sm font-extrabold text-slate-800 dark:text-white mt-1">
                    {totalDesaKelurahan} ({selectedKecamatan.desaCount}D
                    {selectedKecamatan.kelurahanCount > 0 ? ` / ${selectedKecamatan.kelurahanCount}K` : ''})
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-100/60 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                    <HeartPulse className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                    <span>Faskes / Sekolah</span>
                  </div>
                  <p className="text-sm font-extrabold text-slate-800 dark:text-white mt-1">
                    {selectedKecamatan.faskes} Pkm · {selectedKecamatan.sekolah} Skl
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-emerald-500/10 dark:bg-emerald-950/40 border border-emerald-500/30 flex items-center justify-between text-xs">
                <span className="text-slate-700 dark:text-slate-300 font-medium flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> Verifikasi Batas 2024
                </span>
                <span className="font-bold text-emerald-700 dark:text-emerald-300">{selectedKecamatan.statusData}</span>
              </div>
            </div>
          )}

          {/* Switchable List: 11 Kecamatan OR Desa/Kelurahan in Selected Kecamatan */}
          <div className="p-4 rounded-2xl glass-panel border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setListTab('kecamatan')}
                className={`press min-h-11 rounded-lg text-xs font-bold transition ${
                  listTab === 'kecamatan'
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                11 Kecamatan
              </button>
              <button
                type="button"
                onClick={() => setListTab('desa')}
                className={`press min-h-11 rounded-lg text-xs font-bold transition ${
                  listTab === 'desa'
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                Desa/Kel ({desaInSelectedKec.length})
              </button>
            </div>

            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
              {listTab === 'kecamatan' ? (
                filteredKecamatan.map((kec) => (
                  <button
                    key={kec.id}
                    type="button"
                    onClick={() => handleSelectKecamatan(kec, { zoom: true })}
                    className={`press w-full min-h-11 flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition text-left ${
                      selectedKecamatan?.id === kec.id
                        ? 'bg-emerald-600 text-white font-bold shadow'
                        : 'bg-slate-100/70 hover:bg-slate-200/70 dark:bg-slate-900/60 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/60"
                        style={{ backgroundColor: kec.color }}
                      />
                      <span>Kec. {kec.nama}</span>
                    </span>
                    <span className="text-xs opacity-85">
                      {kec.desaCount + kec.kelurahanCount} wil · {kec.luas} km²
                    </span>
                  </button>
                ))
              ) : (
                desaInSelectedKec.map((feat) => {
                  const p = feat.properties;
                  const active = selectedDesa?.kode === p.kode;
                  return (
                    <button
                      key={p.kode}
                      type="button"
                      onClick={() => handleSelectDesaFeature(feat)}
                      className={`press w-full min-h-11 flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition text-left ${
                        active
                          ? 'bg-emerald-600 text-white font-bold shadow'
                          : 'bg-slate-100/70 hover:bg-slate-200/70 dark:bg-slate-900/60 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <span>
                        {p.jenis === 'Kelurahan' ? 'Kel. ' : ''}
                        {p.nama}
                      </span>
                      <span className="text-xs opacity-85">{p.luasKm2.toLocaleString('id-ID')} km²</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
