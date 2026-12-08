import React, { useState, useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, GeoJSON, Marker, Polygon, useMap } from 'react-leaflet';
import {
  MapPin,
  Loader2,
  Maximize2,
  Layers,
  Home,
  Map as MapIcon,
  X,
  Users,
  HeartPulse,
  School,
  Compass,
  ChevronRight,
} from 'lucide-react';
import L from 'leaflet';
import { kecamatanList } from '../data/mockData';
import TouchMap from './TouchMap';

const HST_BOUNDS = [
  [-2.783, 115.155],
  [-2.452, 115.822],
];

const HST_MAX_BOUNDS = [
  [-2.81, 115.12],
  [-2.42, 115.85],
];

const WORLD_RING = [
  [-85, -180],
  [-85, 180],
  [85, 180],
  [85, -180],
];

let cachedGeo = null;

const getKecByName = (name) => {
  const upper = String(name || '').trim().toUpperCase();
  return kecamatanList.find((k) => k.nama.toUpperCase() === upper) || null;
};

const getKecColor = (name) => getKecByName(name)?.color || '#3b82f6';

function buildHstMaskPositions(kecGeo) {
  if (!kecGeo?.features?.length) return null;
  const holes = kecGeo.features
    .filter((f) => f.geometry?.type === 'Polygon' && f.geometry.coordinates?.[0])
    .map((f) => f.geometry.coordinates[0].map(([lng, lat]) => [lat, lng]));
  return [WORLD_RING, ...holes];
}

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

function MapBoundsController({ bounds, fitNonce }) {
  const map = useMap();

  useEffect(() => {
    if (!bounds) return;
    // invalidateSize dulu agar ukuran kontainer terkini dipakai saat fitBounds
    map.invalidateSize();
    map.fitBounds(bounds, { padding: [6, 6], maxZoom: 14.5, animate: true });
  }, [map, bounds, fitNonce]);

  useEffect(() => {
    const onResize = () => {
      map.invalidateSize();
      if (bounds) map.fitBounds(bounds, { padding: [6, 6], maxZoom: 14.5, animate: false });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [map, bounds]);

  return null;
}

const TOTAL_POPULASI_HST = kecamatanList.reduce((sum, k) => sum + k.populasi, 0);

export default function HomeMapCard({ wall, darkMode = true, onOpenFullMap }) {
  const [geoData, setGeoData] = useState(cachedGeo);
  const [loading, setLoading] = useState(!cachedGeo);
  const [selectedKecId, setSelectedKecId] = useState(kecamatanList[0].id);
  const [selectedDesa, setSelectedDesa] = useState(null);
  const [layerMode, setLayerMode] = useState('desa-kec'); // 'kecamatan' | 'desa-kec' | 'desa-all'
  const [activeBounds, setActiveBounds] = useState(HST_BOUNDS);
  const [fitNonce, setFitNonce] = useState(0);

  useEffect(() => {
    if (cachedGeo) return;
    let cancelled = false;
    Promise.all([
      fetch('/geo/kecamatan_hst.geojson').then((r) => (r.ok ? r.json() : null)),
      fetch('/geo/desa_hst.geojson').then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([kecamatan, desa]) => {
        if (cancelled) return;
        if (kecamatan && desa) {
          cachedGeo = { kecamatan, desa };
          setGeoData(cachedGeo);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedKec = kecamatanList.find((k) => k.id === selectedKecId) || kecamatanList[0];
  const totalWil = (selectedKec.desaCount || 0) + (selectedKec.kelurahanCount || 0);
  const maskPositions = useMemo(() => buildHstMaskPositions(geoData?.kecamatan), [geoData]);
  const maskFill = darkMode ? '#0f172a' : '#e2e8f0';

  const kecFeatureByName = useMemo(() => {
    const map = {};
    for (const f of geoData?.kecamatan?.features || []) {
      map[String(f.properties?.nama || '').toUpperCase()] = f;
    }
    return map;
  }, [geoData]);

  const desaInSelectedKec = useMemo(() => {
    if (!geoData?.desa || !selectedKec) return [];
    const target = selectedKec.nama.toUpperCase();
    return geoData.desa.features
      .filter((f) => String(f.properties?.kecamatan || '').toUpperCase() === target)
      .sort((a, b) => a.properties.nama.localeCompare(b.properties.nama, 'id'));
  }, [geoData, selectedKec]);

  const visibleDesaGeo = useMemo(() => {
    if (!geoData?.desa || layerMode === 'kecamatan') return null;
    if (layerMode === 'desa-all') return geoData.desa;
    return { type: 'FeatureCollection', features: desaInSelectedKec };
  }, [geoData, layerMode, desaInSelectedKec]);

  const handleSelectKecamatan = (kec, { drillDown = true, zoom = true } = {}) => {
    setSelectedKecId(kec.id);
    setSelectedDesa(null);
    if (drillDown && layerMode === 'kecamatan') {
      setLayerMode('desa-kec');
    }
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
    if (parentKec) setSelectedKecId(parentKec.id);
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
    } else if (mode === 'desa-kec') {
      const feat = kecFeatureByName[selectedKec.nama.toUpperCase()];
      if (feat?.properties?.bounds) {
        setActiveBounds(feat.properties.bounds);
        setFitNonce((n) => n + 1);
      }
    }
  };

  return (
    <div className="p-2.5 flex-1 flex flex-col gap-2 min-h-0">
      {/* Satu Baris Ringkas: Kontrol Lapisan + Reset */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Pilihan lapisan peta Home">
          {[
            { id: 'kecamatan', label: 'Kecamatan (11)', icon: MapIcon },
            { id: 'desa-kec', label: `Desa ${selectedKec.nama} (${desaInSelectedKec.length})`, icon: Home },
            { id: 'desa-all', label: 'Semua Desa (169)', icon: Layers },
          ].map((btn) => {
            const Icon = btn.icon;
            const active = layerMode === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => handleChangeLayer(btn.id)}
                className={`press min-h-11 px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-500 shadow'
                    : 'bg-slate-100 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{btn.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleResetView}
          className="press min-h-11 px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800 transition"
        >
          <Maximize2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Reset HST</span>
        </button>
      </div>

      {/* Konten Utama Peta + Panel Wilayah di Kanan (mengisi penuh area tanpa blank space) */}
      <div className="flex-1 min-h-0 flex flex-col xl:flex-row gap-2.5">
        {/* Kanvas Peta (proporsi ~2:1 sesuai bentuk Kabupaten HST) */}
        <TouchMap
          passive={!wall}
          className="flex-none xl:flex-1 min-w-0 h-[440px] lg:h-[520px] wall:h-auto wall:min-h-0 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 relative"
        >
          {loading && (
            <div className="absolute inset-0 z-[550] flex items-center justify-center bg-slate-950/60 text-white text-xs font-semibold gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
              <span>Memuat batas kecamatan &amp; desa HST…</span>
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

            {/* Layer 1: Batas 11 Kecamatan */}
            {geoData?.kecamatan && (
              <GeoJSON
                key={`home-kec-${selectedKecId}-${layerMode}`}
                data={geoData.kecamatan}
                style={(feature) => {
                  const name = feature?.properties?.nama || '';
                  const kec = getKecByName(name);
                  const isSelected = kec?.id === selectedKecId;
                  const showingDesaInside = layerMode === 'desa-kec' && isSelected;
                  const showingAllDesa = layerMode === 'desa-all';

                  return {
                    color: isSelected ? '#0f172a' : '#475569',
                    weight: isSelected ? 3 : 1.5,
                    dashArray: showingAllDesa ? '4 4' : undefined,
                    fillColor: kec?.color || '#3b82f6',
                    fillOpacity: showingAllDesa ? 0.08 : showingDesaInside ? 0.12 : isSelected ? 0.65 : 0.42,
                  };
                }}
                onEachFeature={(feature, layer) => {
                  const p = feature?.properties || {};
                  const kec = getKecByName(p.nama);
                  if (!kec) return;
                  layer.on({
                    click: () => handleSelectKecamatan(kec, { drillDown: true, zoom: true }),
                    mouseover: (e) => {
                      if (layerMode === 'kecamatan' || kec.id !== selectedKecId) {
                        e.target.setStyle({ fillOpacity: 0.78, weight: 2.5, color: '#0f172a' });
                      }
                    },
                    mouseout: (e) => {
                      if (layerMode === 'kecamatan' || kec.id !== selectedKecId) {
                        const isSelected = kec.id === selectedKecId;
                        e.target.setStyle({
                          fillOpacity: layerMode === 'desa-all' ? 0.08 : isSelected ? 0.65 : 0.42,
                          weight: isSelected ? 3 : 1.5,
                          color: isSelected ? '#0f172a' : '#475569',
                        });
                      }
                    },
                  });
                  if (layerMode === 'kecamatan' || kec.id !== selectedKecId) {
                    layer.bindTooltip(
                      `<div style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 12px; padding: 2px 4px;">
                        <strong style="color: #0f172a;">Kecamatan ${kec.nama}</strong><br/>
                        <span style="color: #475569;">${p.totalDesaKelurahan || totalWil} Desa/Kel · ${kec.luas} km²</span><br/>
                        <span style="color: #0284c7; font-weight: 700;">Klik untuk lihat batas desa</span>
                      </div>`,
                      { direction: 'top', sticky: true, opacity: 0.96 }
                    );
                  }
                }}
              />
            )}

            {/* Layer 2: Batas Desa/Kelurahan */}
            {visibleDesaGeo && (
              <GeoJSON
                key={`home-desa-${layerMode}-${selectedKecId}-${selectedDesa?.kode || 'none'}`}
                data={visibleDesaGeo}
                style={(feature) => {
                  const p = feature?.properties || {};
                  const isSelDesa = selectedDesa?.kode === p.kode;
                  const parentColor = getKecColor(p.kecamatan);
                  return {
                    color: isSelDesa ? '#064e3b' : '#ffffff',
                    weight: isSelDesa ? 3 : layerMode === 'desa-all' ? 0.9 : 1.5,
                    fillColor: isSelDesa ? '#10b981' : parentColor,
                    fillOpacity: isSelDesa ? 0.82 : layerMode === 'desa-all' ? 0.48 : 0.56,
                  };
                }}
                onEachFeature={(feature, layer) => {
                  const p = feature?.properties || {};
                  layer.on({
                    click: () => handleSelectDesaFeature(feature),
                    mouseover: (e) => {
                      e.target.setStyle({ fillOpacity: 0.85, weight: 2.5, color: '#0f172a' });
                    },
                    mouseout: (e) => {
                      const isSelDesa = selectedDesa?.kode === p.kode;
                      e.target.setStyle({
                        fillOpacity: isSelDesa ? 0.82 : layerMode === 'desa-all' ? 0.48 : 0.56,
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

            {/* Label 11 Kecamatan */}
            {kecamatanList.map((kec) => (
              <Marker
                key={`home-label-${kec.id}`}
                position={[kec.lat, kec.lng]}
                icon={createKecLabelIcon(kec.nama, kec.id === selectedKecId)}
                keyboard={false}
                eventHandlers={{ click: () => handleSelectKecamatan(kec, { drillDown: true, zoom: true }) }}
              />
            ))}

            {/* Label khusus Desa/Kelurahan terpilih */}
            {selectedDesa?.centroid && (
              <Marker
                key={`home-desa-label-${selectedDesa.kode}`}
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
        </TouchMap>

        {/* Panel Samping: Profil Cepat & Layanan Dasar Wilayah Terpilih */}
        <div className="xl:w-72 shrink-0 flex flex-col justify-between gap-2.5 xl:min-h-0">
          <div className="space-y-2.5 flex flex-col xl:flex-1 xl:min-h-0 xl:overflow-y-auto">
            {/* Highlight Khusus Desa/Kelurahan saat diklik di peta */}
            {selectedDesa && (
              <div className="p-3 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-400/60 space-y-1.5 shrink-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                      {selectedDesa.jenis} Terpilih
                    </span>
                    <p className="text-sm font-extrabold text-slate-900 dark:text-white mt-1 truncate">
                      {selectedDesa.nama}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                      Kode {selectedDesa.kode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectKecamatan(selectedKec, { drillDown: false, zoom: true })}
                    aria-label="Kembali ke kecamatan"
                    className="press min-h-11 min-w-11 flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-emerald-500/20 transition shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center justify-between pt-1.5 border-t border-emerald-500/20 text-xs">
                  <span className="text-slate-600 dark:text-slate-400">Luas Wilayah Desa</span>
                  <span className="font-extrabold text-emerald-700 dark:text-emerald-300">
                    {selectedDesa.luasKm2.toLocaleString('id-ID')} km²
                  </span>
                </div>
              </div>
            )}

            {/* Profil Cepat Kecamatan */}
            <div className="p-3.5 [@media(min-width:1600px)_and_(min-height:920px)_and_(max-height:1000px)]:p-3 [@media(min-width:1600px)_and_(min-height:920px)_and_(max-height:1000px)]:space-y-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-3 flex-1 flex flex-col">
              <div className="flex items-start justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
                <div className="min-w-0">
                  <span className="inline-block text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                    {selectedKec.kategori}
                  </span>
                  <h4 className="text-base font-extrabold text-slate-900 dark:text-white mt-1 truncate">
                    Kec. {selectedKec.nama}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                    Ibu Kota: <strong className="text-slate-800 dark:text-slate-200">{selectedKec.ibuKota}</strong> · {selectedKec.kode}
                  </p>
                </div>
                <div
                  className="p-2 rounded-xl border shrink-0"
                  style={{
                    backgroundColor: `${selectedKec.color}20`,
                    borderColor: `${selectedKec.color}55`,
                    color: selectedKec.color,
                  }}
                >
                  <MapPin className="w-4 h-4" />
                </div>
              </div>

              {/* 4 Metrik Layanan Dasar & Demografi */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1 font-medium">
                    <Users className="w-3.5 h-3.5 text-blue-500" /> Penduduk
                  </span>
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white mt-1">
                    {selectedKec.populasi.toLocaleString('id-ID')}
                  </p>
                </div>

                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1 font-medium">
                    <Compass className="w-3.5 h-3.5 text-teal-500" /> Kepadatan
                  </span>
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white mt-1">
                    {Math.round(selectedKec.populasi / selectedKec.luas).toLocaleString('id-ID')}/km²
                  </p>
                </div>

                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1 font-medium">
                    <HeartPulse className="w-3.5 h-3.5 text-rose-500" /> Faskes
                  </span>
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white mt-1">
                    {selectedKec.faskes} Unit
                  </p>
                </div>

                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1 font-medium">
                    <School className="w-3.5 h-3.5 text-indigo-500" /> Sekolah
                  </span>
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white mt-1">
                    {selectedKec.sekolah} SD/SMP
                  </p>
                </div>
              </div>

              {/* Porsi Populasi terhadap Total HST */}
              <div className="[@media(min-width:1600px)_and_(min-height:920px)_and_(max-height:1000px)]:hidden space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">
                    Porsi Penduduk HST ({totalWil} Desa/Kel)
                  </span>
                  <span className="font-extrabold text-emerald-700 dark:text-emerald-400">
                    {((selectedKec.populasi / TOTAL_POPULASI_HST) * 100).toFixed(1).replace('.', ',')}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, (selectedKec.populasi / TOTAL_POPULASI_HST) * 100)}%`,
                      backgroundColor: selectedKec.color,
                    }}
                  />
                </div>
              </div>

              {/* Ringkasan Potensi Wilayah */}
              <p className="[@media(min-width:1600px)_and_(min-height:920px)_and_(max-height:1000px)]:hidden text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-white/80 dark:bg-slate-950/50 p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800/80">
                {selectedKec.deskripsi}
              </p>

              {onOpenFullMap && (
                <button
                  type="button"
                  onClick={onOpenFullMap}
                  className="press mt-auto w-full min-h-11 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow transition"
                >
                  <span>Buka Peta &amp; 169 Desa</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
