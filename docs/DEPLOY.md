# Despliegue en Netlify

> Sitio **estático** (sin servidor, sin base de datos, sin funciones). Configuración en `netlify.toml`; requisitos de PWA y HTTPS en [PWA.md](PWA.md).

## 1. Pasos

1. Sube el repositorio a GitHub/GitLab/Bitbucket (incluye `public/assets/audio/**` y `public/icons/**`).
2. Netlify → *Add new site → Import an existing project* → elige el repositorio.
3. Netlify lee `netlify.toml`, así que **no hay que rellenar nada**: comando `pnpm build`, carpeta de publicación `dist`, Node 22.
4. *Deploy*. Netlify da una URL `https://<nombre>.netlify.app` (HTTPS automático) y puedes añadir tu dominio en *Domain management*.
5. **Desactiva en el panel** cualquier optimización que reescriba archivos (*Site configuration → Build & deploy → Post processing*: sin *bundle/minify CSS/JS* ni *pretty URLs* ni *compress images*). El `netlify.toml` ya pide `skip_processing`, pero conviene comprobarlo: el Service Worker precachea archivos con su hash y no pueden cambiar.
6. No actives analítica ni *Netlify Identity/Forms* (la app no usa ninguno: no hay datos personales).

Despliegue manual sin Git: `pnpm build` y arrastra la carpeta `dist/` a *Sites → Add new site → Deploy manually* (también funciona con `netlify deploy --prod --dir=dist` del CLI).

## 2. Qué se verificó

- **`pnpm build`** (`tsc --noEmit` + `vite build`) genera `dist/` con: `index.html` (CSP estricta en `<meta>`), `assets/*.js|css|woff2` (con hash), `sw.js`, `manifest.webmanifest`, `media-manifest.json`, `icons/*`, `favicon.svg` y `assets/audio/**` (56 MP3, 2,3 MB). Total ≈ 4,2 MB.
- Es **el mismo `dist/`** con el que se ejecutan los E2E (`vite preview`), incluidos los de PWA con la red desactivada.
- **Instalación limpia:** en una carpeta vacía, `pnpm install --frozen-lockfile && pnpm build` termina sin errores (Node 24 local; Netlify usará 22). Se añadió `pnpm-workspace.yaml` con `allowBuilds` porque pnpm 12 **aborta la instalación** si hay scripts de dependencias sin aprobar (`esbuild`); sin ese archivo el despliegue habría fallado en Netlify.
- Rutas con `#` (HashRouter): no se necesitan redirecciones de SPA, y un MP3 inexistente devuelve un 404 real (la app ya no los pide).

## 3. Cabeceras (en `netlify.toml`)

| Ruta | Cabecera | Para qué |
|------|----------|----------|
| `/sw.js`, `/index.html`, `/`, `/manifest.webmanifest`, `/media-manifest.json` | `no-cache` | Que las actualizaciones se vean en la siguiente visita |
| `/assets/*` (JS/CSS/fuentes con hash) | `immutable`, 1 año | Rendimiento |
| `/assets/audio/*` (MP3 sin hash) | `max-age=0, must-revalidate` | Si cambias una grabación, se actualiza |
| `/*` | `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy` (sin cámara, micrófono, ubicación…), COOP | Seguridad y privacidad |
| `/manifest.webmanifest` | `application/manifest+json` | Instalación |

## 4. Después de desplegar: comprobar en la URL real

1. Abre `https://tu-sitio` en Chrome → DevTools → *Application*: *Manifest* sin errores (instalable) y *Service Workers* «activated».
2. Espera a ver «✓ Sin conexión: listo» en la Bienvenida (descarga de los 56 MP3) y prueba *Network → Offline* + recargar: animales y frutas deben funcionar.
3. Pruébalo en un **iPad/iPhone y un Android reales** (ver limitaciones de Safari en [PWA.md](PWA.md) §5): es lo único que **no** se ha podido verificar desde aquí.
4. Para empezar de cero en un dispositivo: Configuración → «Reiniciar progreso», o *Clear site data* en DevTools.

## 5. Actualizar la versión en producción

Haz *push* (o un nuevo *deploy*). Los dispositivos ya instalados descargan la versión nueva en segundo plano y un adulto la activa desde Configuración → «Actualizar la aplicación». Si cambias o añades MP3, vuelven a bajarse solo los que cambiaron.

## 6. Pendiente antes de abrirlo a niños (no es de despliegue)

Grabar los 15 nombres hablados de animales, confirmar los textos de las instrucciones y el feedback, la puerta de adultos para Configuración y la prueba en dispositivos Apple/Android reales.
