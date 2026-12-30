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

function normalizeBasePath(raw: string | undefined): string {
  const trimmed = (raw || '/').trim();
  if (!trimmed || trimmed === '/') return '/';
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

export default defineConfig(() => {
  const basePath = normalizeBasePath(process.env.VITE_BASE_PATH);
  const outDir = path.resolve(__dirname, 'dist-studio');

  return {
    root: path.resolve(__dirname, 'studio-app'),
    publicDir: path.resolve(__dirname, 'public'),
    base: basePath,
    define: {
      __LUMINA_APP_VERSION__: JSON.stringify(APP_VERSION),
    },
    build: {
      outDir,
      emptyOutDir: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('react-dom') || id.includes('/react/') || id.includes('scheduler')) {
              return 'vendor-react';
            }
            if (id.includes('lucide-react')) return 'vendor-icons';
            if (id.includes('ag-psd')) return 'vendor-psd';
            if (id.includes('pdfjs-dist')) return 'vendor-pdf';
            if (id.includes('jspdf') || id.includes('html2canvas')) return 'vendor-export';
            if (id.includes('jszip')) return 'vendor-zip';
            if (id.includes('@imgly') || id.includes('onnxruntime')) return 'vendor-ai';
            return undefined;
          },
        },
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'studio-apple-touch-icon.png',
          'studio-icon-192.png',
          'studio-icon-512.png',
          'studio-icon-maskable-512.png',
        ],
        manifest: {
          id: './',
          lang: 'pt-BR',
          name: 'Lumina Studio — Criador de Artes',
          short_name: 'Lumina Art',
          description:
            'Crie artes, avisos, stories e carrosséis para sua igreja diretamente no celular, 100% offline.',
          theme_color: '#090C10',
          background_color: '#090C10',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: './',
          scope: './',
          icons: [
            {
              src: 'studio-icon-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'studio-icon-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'studio-icon-maskable-512.png',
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
          maximumFileSizeToCacheInBytes: 16 * 1024 * 1024,
          globPatterns: ['**/*.{js,mjs,css,html,ico,png,jpg,jpeg,webp,svg,woff,woff2,ttf,otf}'],
          globIgnores: [
            '**/emet-data/**',
            '**/assets/aistudio/**',
            '**/assets/studio-fonts-pack/**',
            '**/assets/studio-templates/**/*.zip',
            '**/assets/studio-templates/previews-extra/**',
            '**/pwa-*.png',
            '**/apple-touch-icon.png',
            '**/icon.svg',
          ],
          runtimeCaching: [
            {
              urlPattern: /\/assets\/studio-fonts-pack\/.*\.(?:zip|ttf|otf|woff2?|css)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'lumina-studio-fonts-pack-v2',
                expiration: {
                  maxEntries: 64,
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
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
      {
        name: 'prune-non-studio-public-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;
          const unusedPaths = [
            path.join(outDir, 'emet-data'),
            path.join(outDir, 'assets', 'aistudio'),
            path.join(outDir, 'pwa-192x192.png'),
            path.join(outDir, 'pwa-512x512.png'),
            path.join(outDir, 'pwa-maskable-512x512.png'),
            path.join(outDir, 'apple-touch-icon.png'),
            path.join(outDir, 'icon.svg'),
          ];
          for (const target of unusedPaths) {
            if (fs.existsSync(target)) {
              fs.rmSync(target, { recursive: true, force: true });
            }
          }
          // Ensure GitHub Pages serves static assets smoothly without Jekyll interference
          fs.writeFileSync(path.join(outDir, '.nojekyll'), '');
        },
      },
    ],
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
      ],
    },
    resolve: {
      dedupe: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
  };
});
