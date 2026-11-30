# PWA — instalación, uso sin conexión, actualización y límites

> Implementado el 2026-11-29 con `vite-plugin-pwa` 2.x (Workbox 7). Arquitectura en [ARCHITECTURE §12](ARCHITECTURE.md). Regla de oro (AGENTS/CON-05): **nada de CDN en ejecución**; todo se sirve desde el mismo origen.

## 1. Qué hace

| Pieza | Cómo |
|-------|------|
| **Instalable** | `manifest.webmanifest` (nombre, `standalone`, `start_url`/`scope` `/`, `orientation: any`, `lang: es`, colores de la paleta), iconos 192 y 512 *any* y 512 *maskable*, `apple-touch-icon` y favicon SVG. Iconos **originales** generados con `pnpm icons` (Chromium de Playwright) |
| **App sin conexión** | Service Worker (`src/sw.ts`, `injectManifest`): precachea HTML, JS, CSS, fuentes, iconos y `media-manifest.json` (≈ 2 MB) y resuelve las navegaciones (rutas con `#`) con el `index.html` precacheado |
| **Multimedia sin conexión** | La app descarga los MP3 a la Cache API (`pe-media-v1`) con **indicador**, reintentos y **verificación**; el SW los sirve desde ahí. Los MP3 **no** van al precaché de Workbox |
| **Disponibilidad confirmada** | «✓ Listo para jugar sin conexión» solo cuando **todos** los archivos de `media-manifest.json` están en la caché con el tipo, tamaño y huella correctos **y** la app está precacheada. Nunca antes ni por «no haber fallado» |
| **Actualización** | «Por aviso»: la versión nueva espera; solo se aplica al pulsar «Actualizar la aplicación», nunca durante una partida y sin tocar `localStorage` |
| **Errores** | Sin red, archivo inexistente/no-audio, incompleto, **sin espacio (`QuotaExceededError`)**, fallo del almacenamiento, lista ilegible: mensaje claro, botón «Reintentar» cuando sirve, y nunca «listo» |

### Estados del panel «Jugar sin conexión» (Configuración)

| Fase | Se ve | Qué significa |
|------|-------|----------------|
| `unsupported` | Motivo (p. ej. «hay que abrir la app con HTTPS») | No hay Service Worker/Cache API, contexto inseguro o el registro falló. La app funciona **con conexión** |
| `checking` | «Comprobando…» | Leyendo lo que ya hay guardado |
| `idle` | «Descargar para jugar sin conexión» (o «Conéctate a internet…») | Faltan archivos |
| `downloading` | Barra y «Descargando… 42 % (n de N)», Cancelar | Descarga en curso (empieza sola al detectar red y app lista) |
| `ready` | «✓ Listo para jugar sin conexión (56 archivos guardados)» | Verificado en la caché |
| `error` | Causa + «(n sin guardar)» + Reintentar | Descarga incompleta |

En la Bienvenida hay una etiqueta discreta («Descargando 42 %», «✓ Sin conexión: listo», «Descarga incompleta»).

## 2. Requisitos de HTTPS y hosting

- **Producción: HTTPS obligatorio.** Los Service Workers, la Cache API y la instalación solo existen en *contextos seguros*. Sin HTTPS la app sigue funcionando **solo con conexión** y el panel lo explica (`insecure-context`).
- **Excepción de desarrollo:** `http://localhost` y `http://127.0.0.1` cuentan como seguros (así corre `pnpm preview` y Playwright). Una IP de la red local por HTTP (p. ej. `http://192.168.1.20`) **no** lo es: para probar en un móvil real usa un túnel/certificado HTTPS.
- **Despliegue en la raíz del dominio** (`/`). El manifest, el scope del SW y las rutas están en `/`. Para otra base hay que cambiar `base` en Vite y `start_url`/`scope`/iconos del manifest.
- Cabeceras recomendadas (hosting estático):
  - `sw.js` y `index.html`: `Cache-Control: no-cache` (si no, las actualizaciones tardan en verse). El resto de `assets/*` lleva hash: `immutable`.
  - `manifest.webmanifest`: `Content-Type: application/manifest+json`; `*.mp3`: `audio/mpeg`.
  - **No** devolver `index.html` con 200 para rutas de audio inexistentes si se puede evitar (el descargador lo detecta como «no-audio», pero un 404 real es más claro).
  - CSP del proyecto (`default-src 'self'`, `worker-src 'self' blob:`, `manifest-src 'self'`).
- Mismo origen para todo: no hay fuentes, imágenes, audios ni scripts de CDN (lo verifican `pwaConfig.test.ts` y los E2E).

## 3. Cómo se actualiza una versión

1. Se despliega un build nuevo (el `sw.js` cambia de contenido).
2. El navegador lo detecta (al abrir la app o en su comprobación periódica), lo instala **en segundo plano** y lo deja *esperando*. La partida y el worker actuales no se tocan.
3. En Configuración (zona de adultos) aparece «Hay una versión nueva… Tu progreso se conserva» y el botón **«Actualizar la aplicación»** (desactivado si hubiera un juego en pantalla).
4. Al pulsarlo, el worker nuevo se activa y la página se recarga. `localStorage` (`pequenos-exploradores:*`) **no se borra** (lo comprueba un E2E) y la caché de medios se conserva: solo se vuelve a descargar lo que cambió (huella distinta); lo que ya no existe se elimina **después** de verificar.
5. Si cambia el esquema del guardado, la migración (DATA-MODEL §4.5) se aplica al arrancar.

> Si un usuario nunca abre Configuración, la versión nueva se activa por sí sola cuando se cierran todas las pestañas/ventanas de la app y se vuelve a abrir.

## 4. Añadir o cambiar grabaciones

Basta copiar los MP3 a `public/assets/audio/…` y hacer un nuevo build: `media-manifest.json` se regenera (ruta + tamaño + huella + versión). Los equipos ya instalados lo verán como «faltan archivos» y los descargarán al tener red. La lista de claves declaradas está en `content/es/*.json` (`pnpm audit:assets`).

## 5. Limitaciones de los navegadores

| Navegador / situación | Limitación |
|-----------------------|------------|
| **Safari / iOS** | Sin `beforeinstallprompt`: se instala manualmente («Compartir → Añadir a pantalla de inicio»). El sistema puede **purgar la caché y `localStorage` de sitios web no instalados tras ~7 días sin uso** (ITP); instalada en la pantalla de inicio tiene más margen, pero no está garantizado. `navigator.storage.persist()` no siempre se concede. Cuota de caché más restrictiva. El interruptor de silencio puede mutear el audio web. Probar siempre en un iPad/iPhone real |
| **Chrome/Edge (Android y escritorio)** | Instalación nativa (WebAPK en Android). La cuota depende del disco libre; en modo incógnito es pequeña y se borra al cerrar |
| **Firefox** | En escritorio **no** instala PWA (usa la web con SW y caché; funciona sin conexión pero sin icono instalado). Firefox Android sí |
| **Modo privado / navegación sin rastro** | La Cache API y los SW pueden estar desactivados o ser efímeros: el panel mostrará `unsupported`/error y el progreso no persiste |
| **Cuota insuficiente** | `QuotaExceededError` o aviso previo de `navigator.storage.estimate()`: se avisa («No hay espacio suficiente») y no se declara listo |
| **Desalojo del almacenamiento** | El navegador puede borrar la caché de un sitio sin avisar (poco espacio, usuario que limpia datos). La app **re-verifica en cada arranque**: si faltan archivos vuelve a «faltan archivos» y los descarga con red |
| **Primera visita** | La página no queda controlada por el worker hasta la **siguiente carga**; la descarga empieza sola tras registrarse el SW. Un usuario que se queda sin red antes de que termine, no tendrá todo |
| **Un solo origen/ámbito** | Cambiar de dominio o de puerto implica otra instalación y otra caché |
| **Sincronización** | Sin Background Sync ni notificaciones push (prohibidas por diseño): la descarga solo ocurre con la app abierta |

## 6. Cómo probarlo

```
pnpm build && pnpm preview        # http://127.0.0.1:4173 (contexto seguro)
pnpm test:e2e tests/e2e/pwa.spec.ts
```

DevTools → *Application* → *Manifest* (instalabilidad), *Service Workers* (estado, *Offline*) y *Cache Storage* (`pe-media-v1`, `workbox-precache-v2-…`). Para simular «sin red»: *Network → Offline*.

Los E2E de PWA (`tests/e2e/pwa.spec.ts`, Chromium) cubren: instalabilidad (CDP `Page.getInstallabilityErrors` y `getAppManifest`), manifest e iconos, SW activo y precaché (sin audio), indicador de descarga y confirmación, contenido y huellas de cada MP3 guardado, descarga fallida + reintento, `QuotaExceededError`, cancelación, quedarse sin red a medias (no se da por listo), **juego con la red desactivada** (explorar, adivinar y memoria de animales y de frutas con las grabaciones reales; sin una sola petición fallida ni externa), MP3 servidos por el SW, y la **actualización** sin recargar durante la partida ni tocar `localStorage`. Los demás E2E bloquean el SW (`serviceWorkers: 'block'`) para poder usar `page.route`.

## 7. Limitaciones conocidas de esta implementación

1. Los MP3 declarados pero **no grabados** (15 nombres hablados de animales) no se descargan ni se piden: se tratan como «faltantes» (la app ya los omite).
2. La lista de archivos se fija **en el build**: añadir un MP3 exige un nuevo despliegue.
3. Solo se ha probado en **Chromium**; Safari/iOS y Firefox están sin validar en dispositivo real (ver §5).
4. La descarga no se reanuda en segundo plano si se cierra la app (se retoma al abrirla).
5. No hay aviso automático de «actualización» fuera de Configuración y no se fuerza: es una decisión deliberada para no interrumpir a un niño.
