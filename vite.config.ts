import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const pkgJson = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')
) as { version?: string };
const APP_VERSION = pkgJson.version || '1.5.0';

export default defineConfig(() => {
  return {
    define: {
      __LUMINA_APP_VERSION__: JSON.stringify(APP_VERSION),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
        manifest: {
          id: '/',
          name: 'Lumina Worship — Projeção para Igrejas',
          short_name: 'Lumina',
          description:
            'Software de projeção para igrejas em tempo real com letras, Bíblia (NVI, ARA, NTLH), mídia, PIX e funcionamento 100% offline.',
          theme_color: '#090C10',
          background_color: '#090C10',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
          globPatterns: ['**/*.{js,mjs,css,html,ico,png,jpg,jpeg,webp,svg,woff,woff2,ttf,otf}'],
          globIgnores: [
            '**/assets/aistudio/**',
            '**/assets/studio-fonts-pack/**',
            '**/assets/studio-templates/**/*.zip',
            '**/assets/studio-templates/previews-extra/**',
          ],
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [
            {
              urlPattern: /\/assets\/studio-fonts-pack\/.*\.(?:zip|ttf|otf|woff2?|css)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'lumina-studio-fonts-pack-v2',
                expiration: {
                  maxEntries: 600,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /\/assets\/studio-templates\/.*\.zip$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'lumina-studio-template-packs-v1',
                expiration: {
                  maxEntries: 350,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /\/assets\/studio-templates\/previews-extra\/.*\.webp$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'lumina-studio-template-packs-v1',
                expiration: {
                  maxEntries: 300,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/staticimgly\.com\/.*|\.(?:onnx|wasm)(?:\?.*)?$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'lumina-ai-bg-v1',
                expiration: {
                  maxEntries: 32,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /\/api\/bible\/chapter\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'lumina-bible-chapters-cache',
                expiration: {
                  maxEntries: 250,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
      {
        name: 'prune-dev-aistudio-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const aistudioDir = path.resolve(__dirname, 'dist/assets/aistudio');
          if (fs.existsSync(aistudioDir)) {
            fs.rmSync(aistudioDir, { recursive: true, force: true });
          }
        },
      },
    ],
    // Pre-bundle ALL client & lazy-loaded libraries at boot so lazy discovery
    // with HMR disabled can never re-optimize mid-session and split React across
    // mismatched .vite/deps hashes.
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'lucide-react',
        'qrcode',
        'jszip',
        'jspdf',
        'ag-psd',
        'pdfjs-dist',
        '@imgly/background-removal',
        'firebase/app',
        'firebase/auth',
        'firebase/firestore',
      ],
    },
    resolve: {
      dedupe: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
