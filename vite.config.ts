import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const base = process.env.VITE_BASE_PATH || '/';

export default defineConfig({
  base,
  worker: { format: 'es' },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // Registered from src/lib/registerServiceWorker.ts once the display images are ready
      injectRegister: false,
      manifest: {
        name: 'ON ARCHIVE — Store Lookbook Zine',
        short_name: 'ON ARCHIVE',
        description: 'Interactive tactile lookbook zine for in-store iPad display',
        theme_color: '#ECEAE4',
        background_color: '#ECEAE4',
        display: 'standalone',
        orientation: 'landscape',
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,ico,png,jpg,jpeg,svg,webp,woff2}'],
        // Keep blocking install precache lightweight (~32MB instead of 128MB) so Safari/iPadOS
        // updates reliably; 4320x3072 pinch-zoom masters & detail cutouts are cached on demand below.
        globIgnores: [
          'assets/cutouts/**',
          'assets/all-day/**',
          'assets/train/**',
          'assets/running/**',
          'assets/tennis/**',
          'assets/outdoor/**',
          'assets/folders/**',
        ],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /\/assets\/(?:cutouts|all-day|train|running|tennis|outdoor)\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'on-hi-res-assets',
              cacheableResponse: { statuses: [0, 200] },
              expiration: {
                maxEntries: 200,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
            },
          },
        ],
      },
    }),
  ],
  server: {
    host: true,
    port: 5173,
    allowedHosts: true,
  },
  preview: {
    host: true,
    port: 4173,
    allowedHosts: true,
  },
});
