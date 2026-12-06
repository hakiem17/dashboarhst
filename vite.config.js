import fs from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const API_ROUTES = new Set(['berita', 'chat', 'indikator-makro', 'login', 'logout', 'passkey', 'session']);
const MAX_BODY_BYTES = 1024 * 1024;

// Menjalankan fungsi di /api/* (yang sama dengan produksi di Vercel) saat `pnpm dev`,
// sehingga perilaku login dan proxy OpenAI tidak berbeda antara dev dan produksi.
function apiDevPlugin() {
  return {
    name: 'api-dev',
    configResolved(config) {
      // Fungsi API membaca process.env, seperti di Vercel. Nilai yang sudah ada tidak ditimpa.
      // Pakai parseEnv (tanpa ekspansi $) agar hash "scrypt$salt$hash" di AUTH_USERS tidak rusak.
      const envFiles = [
        '.env',
        '.env.local',
        `.env.${config.mode}`,
        `.env.${config.mode}.local`,
      ];
      const merged = {};
      for (const file of envFiles) {
        const fullPath = path.join(process.cwd(), file);
        if (!fs.existsSync(fullPath)) continue;
        const parsed = typeof parseEnv === 'function'
          ? parseEnv(fs.readFileSync(fullPath, 'utf8'))
          : loadEnv(config.mode, process.cwd(), '');
        Object.assign(merged, parsed);
      }
      for (const [key, value] of Object.entries(merged)) {
        if (process.env[key] === undefined) process.env[key] = value;
      }
    },
    configureServer(server) {
      server.middlewares.use('/api', async (req, res) => {
        const name = (req.url || '').split('?')[0].replace(/^\/|\/$/g, '');
        if (!API_ROUTES.has(name)) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: 'Not found' }));
          return;
        }

        // Pelengkap yang disediakan Vercel pada req/res
        res.status = (code) => {
          res.statusCode = code;
          return res;
        };
        res.json = (data) => {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(data));
        };

        try {
          if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
            let raw = '';
            for await (const chunk of req) {
              raw += chunk;
              if (raw.length > MAX_BODY_BYTES) return res.status(413).json({ error: 'Payload too large' });
            }
            try {
              req.body = raw ? JSON.parse(raw) : {};
            } catch {
              return res.status(400).json({ error: 'JSON tidak valid' });
            }
          }
          const mod = await server.ssrLoadModule(`/api/${name}.js`);
          await mod.default(req, res);
        } catch (err) {
          console.error(`[api/${name}]`, err);
          if (!res.headersSent) res.status(500).json({ error: 'Terjadi kesalahan pada server.' });
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), apiDevPlugin()],
  build: {
    rollupOptions: {
      output: {
        // Pustaka besar dipisah agar di-cache terpisah dan hanya dimuat halaman yang memakainya
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (/node_modules\/(recharts|d3-[^/]+|victory-vendor)\//.test(id)) return 'charts';
          if (/node_modules\/(leaflet|react-leaflet|@react-leaflet)\//.test(id)) return 'maps';
          return undefined;
        },
      },
    },
  },
  server: {
    port: 3000,
    open: false
  }
});
