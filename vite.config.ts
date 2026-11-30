import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig, type Plugin } from 'vitest/config';
import { mediaManifestPlugin } from './build/mediaManifest';
import { pwaManifest } from './build/pwaManifest';

const src = (path: string) => fileURLToPath(new URL(`./src/${path}`, import.meta.url));

// CSP estricta solo en build (en dev, el HMR de Vite necesita scripts inline). Ver ARCHITECTURE §13.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const cspPlugin = (): Plugin => ({
  name: 'pe-csp',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP },
      injectTo: 'head-prepend',
    },
  ],
});

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    cspPlugin(),
    mediaManifestPlugin(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      // «Por aviso»: nunca se recarga solo; la app registra el worker con workbox-window.
      registerType: 'prompt',
      injectRegister: false,
      manifestFilename: 'manifest.webmanifest',
      manifest: pwaManifest,
      injectManifest: {
        // Solo la aplicación: los MP3 los descarga la app de forma controlada (no el precaché).
        globPatterns: ['**/*.{js,css,html,woff2,svg,png,json,webmanifest}'],
        // media-manifest.json SÍ se precachea: sin red es la lista de lo que hay que verificar.
        globIgnores: ['assets/audio/**'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
      devOptions: { enabled: false },
    }),
  ],
  resolve: {
    alias: {
      '@domain': src('domain'),
      '@state': src('state'),
      '@infra': src('infra'),
      '@content': src('content'),
      '@game': src('game'),
      '@ui': src('ui'),
      '@shared': src('shared'),
      '@data': fileURLToPath(new URL('./content', import.meta.url)),
      '@': src(''),
    },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    // Phaser (~1.4 MB min) se carga de forma diferida; el JS inicial es el chunk de entrada.
    chunkSizeWarningLimit: 1500,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/unit/**/*.test.{ts,tsx}', 'tests/integration/**/*.test.{ts,tsx}'],
    css: false,
    restoreMocks: true,
    coverage: { provider: 'v8', include: ['src/**'], reporter: ['text', 'html'] },
  },
});
