// Mengonversi GeoJSON resmi di folder "Batas Wilayah/" menjadi aset ringan di public/geo/
// Jalankan ulang bila file GeoJSON di "Batas Wilayah/" diperbarui:  node scripts/sync-geo.js
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'Batas Wilayah');
const OUT_DIR = path.join(ROOT, 'public', 'geo');

fs.mkdirSync(OUT_DIR, { recursive: true });

const round5 = (n) => Math.round(n * 1e5) / 1e5;
const roundCoords = (c) =>
  typeof c[0] === 'number' ? [round5(c[0]), round5(c[1])] : c.map(roundCoords);

function largestRing(geom) {
  if (geom.type === 'Polygon') return geom.coordinates[0];
  if (geom.type === 'MultiPolygon') {
    let best = geom.coordinates[0][0];
    for (const poly of geom.coordinates) {
      if (poly[0].length > best.length) best = poly[0];
    }
    return best;
  }
  return [];
}

function ringCentroid(ring) {
  let area = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x0, y0] = ring[j];
    const [x1, y1] = ring[i];
    const f = x0 * y1 - x1 * y0;
    area += f;
    cx += (x0 + x1) * f;
    cy += (y0 + y1) * f;
  }
  area *= 0.5;
  if (Math.abs(area) < 1e-12) return ring[0] || [115.4, -2.58];
  return [round5(cx / (6 * area)), round5(cy / (6 * area))];
}

function getBounds(geom) {
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;
  const walk = (c) => {
    if (typeof c[0] === 'number') {
      if (c[0] < minLng) minLng = c[0];
      if (c[0] > maxLng) maxLng = c[0];
      if (c[1] < minLat) minLat = c[1];
      if (c[1] > maxLat) maxLat = c[1];
    } else {
      for (const item of c) walk(item);
    }
  };
  walk(geom.coordinates);
  return [
    [round5(minLat), round5(minLng)],
    [round5(maxLat), round5(maxLng)],
  ];
}

// 1. Baca & proses batas desa/kelurahan (169 fitur)
const desaRaw = JSON.parse(fs.readFileSync(path.join(SRC_DIR, 'desa_hst.geojson'), 'utf8'));
const kecSummary = {};

const desaFeatures = desaRaw.features.map((f) => {
  const p = f.properties || {};
  const kecName = String(p.WADMKC || '').trim();
  const key = kecName.toUpperCase();
  const kdepum = String(p.KDEPUM || '').trim();
  const kdcpum = String(p.KDCPUM || '').trim();
  const nama = String(p.WADMKD || p.NAMOBJ || '').trim();
  const luasKm2 = Math.round(((Number(p.SHAPE_Area) || 0) / 1e6) * 100) / 100;
  // Kode Kemendagri segmen ke-4: 1xxx = Kelurahan, 2xxx = Desa
  const seg4 = kdepum.split('.')[3] || '';
  const jenis = seg4.startsWith('1') ? 'Kelurahan' : 'Desa';
  const [cLng, cLat] = ringCentroid(largestRing(f.geometry));

  if (!kecSummary[key]) {
    kecSummary[key] = {
      nama: kecName,
      kodeKec: kdcpum,
      desaCount: 0,
      kelurahanCount: 0,
      totalWilayah: 0,
      luasKm2: 0,
    };
  }
  kecSummary[key].totalWilayah += 1;
  if (jenis === 'Kelurahan') kecSummary[key].kelurahanCount += 1;
  else kecSummary[key].desaCount += 1;
  kecSummary[key].luasKm2 += Number(p.SHAPE_Area) || 0;

  return {
    type: 'Feature',
    properties: {
      kode: kdepum,
      kodeKec: kdcpum,
      nama,
      jenis,
      kecamatan: kecName,
      luasKm2,
      centroid: [cLat, cLng],
      bounds: getBounds(f.geometry),
      sumber: String(p.REMARK || '').trim(),
    },
    geometry: {
      type: f.geometry.type,
      coordinates: roundCoords(f.geometry.coordinates),
    },
  };
});

// 2. Baca & proses batas kecamatan (11 fitur)
const kecRaw = JSON.parse(fs.readFileSync(path.join(SRC_DIR, 'map.json'), 'utf8'));
const kecFeatures = kecRaw.features.map((f) => {
  const p = f.properties || {};
  const namaUpper = String(p.nama || '').trim().toUpperCase();
  const sum = kecSummary[namaUpper];
  const [cLng, cLat] = ringCentroid(largestRing(f.geometry));

  return {
    type: 'Feature',
    properties: {
      kodeBps: p.kode,
      kodeKemendagri: sum?.kodeKec || '',
      nama: sum?.nama || p.nama,
      jumlahDesa: sum?.desaCount || 0,
      jumlahKelurahan: sum?.kelurahanCount || 0,
      totalDesaKelurahan: sum?.totalWilayah || 0,
      luasKm2: sum ? Math.round((sum.luasKm2 / 1e6) * 100) / 100 : 0,
      centroid: [cLat, cLng],
      bounds: getBounds(f.geometry),
    },
    geometry: {
      type: f.geometry.type,
      coordinates: roundCoords(f.geometry.coordinates),
    },
  };
});

const kecOut = { type: 'FeatureCollection', features: kecFeatures };
const desaOut = { type: 'FeatureCollection', features: desaFeatures };

const kecPath = path.join(OUT_DIR, 'kecamatan_hst.geojson');
const desaPath = path.join(OUT_DIR, 'desa_hst.geojson');

fs.writeFileSync(kecPath, JSON.stringify(kecOut));
fs.writeFileSync(desaPath, JSON.stringify(desaOut));

const totalKel = Object.values(kecSummary).reduce((a, b) => a + b.kelurahanCount, 0);
const totalDesa = Object.values(kecSummary).reduce((a, b) => a + b.desaCount, 0);
const totalLuas = Object.values(kecSummary).reduce((a, b) => a + b.luasKm2, 0) / 1e6;

console.log(`Tersimpan: ${kecPath} (${(fs.statSync(kecPath).size / 1024).toFixed(1)} KB, ${kecFeatures.length} kecamatan)`);
console.log(`Tersimpan: ${desaPath} (${(fs.statSync(desaPath).size / 1024).toFixed(1)} KB, ${desaFeatures.length} fitur: ${totalDesa} desa + ${totalKel} kelurahan)`);
console.log(`Total luas dari GeoJSON: ${totalLuas.toFixed(2)} km²\n`);

for (const f of kecFeatures) {
  const p = f.properties;
  console.log(
    `${p.nama.padEnd(21)} | ${p.kodeKemendagri} | ${String(p.totalDesaKelurahan).padStart(2)} (${p.jumlahDesa}D/${p.jumlahKelurahan}K) | ${p.luasKm2.toFixed(2).padStart(6)} km² | [${p.centroid[0]}, ${p.centroid[1]}]`
  );
}
