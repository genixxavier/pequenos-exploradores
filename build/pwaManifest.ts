import type { ManifestOptions } from 'vite-plugin-pwa';

/** Web App Manifest de la PWA (iconos en public/icons, generados con `pnpm icons`). */
export const pwaManifest: Partial<ManifestOptions> = {
  id: '/',
  name: 'Pequeños Exploradores',
  short_name: 'Exploradores',
  description:
    'Juegos de animales y frutas para aprender escuchando. Sin anuncios ni datos personales.',
  lang: 'es',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  orientation: 'any',
  background_color: '#FDF3D8',
  theme_color: '#65B741',
  categories: ['education', 'kids'],
  icons: [
    { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    {
      src: '/icons/icon-maskable-512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
  ],
};
