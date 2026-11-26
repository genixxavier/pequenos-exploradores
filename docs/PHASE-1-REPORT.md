# Informe — Fase 1: scaffolding técnico

> Fecha: 2026-11-26 · Alcance: inicialización del proyecto, integración React + Phaser, herramientas de calidad y CI. **Sin mecánicas de juego, dominio, persistencia, audio ni PWA.**

## 1. Nota sobre la numeración de fases

El encargo llamó «fase 1» a este trabajo, pero en [ROADMAP](ROADMAP.md) este contenido corresponde a **F0 (Preproducción y spikes)**; la **F1** del roadmap es «Dominio y persistencia» y **no** se ha tocado. Se siguió la descripción del encargo. Del F0 del roadmap se cubren: scaffold, CI mínimo y spike 1 (Phaser en React). Quedan pendientes los spikes 2–4 (audio iOS/Android, PWA offline, toques), el gray-box y el piloto de voz.

## 2. Qué se creó

| Área | Resultado |
|------|-----------|
| Gestor | pnpm 12.23 (`packageManager` fijado, `engines.node >= 22`) |
| Base | React 19, Vite 8, TypeScript 6 (`strict` + `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`…) |
| Motor | Phaser 4.2 (misma línea que la plantilla oficial `phaserjs/template-react-ts`) |
| Estado / datos | Zustand 5, Zod 4 (instalado; aún sin esquemas) |
| Rutas | React Router 8, `createHashRouter`, rutas lógicas de UX-UI §2 |
| Estilos | Tailwind CSS 4 (`@tailwindcss/vite`), paleta oficial en `@theme` |
| Calidad | ESLint 10 (typescript-eslint strict-type-checked, react-hooks, react-refresh), Prettier + plugin Tailwind |
| Pruebas | Vitest 5 + React Testing Library (jsdom), Playwright (Chromium y emulación tablet horizontal) |
| CI | `.github/workflows/ci.yml` |

**Plantilla oficial de Phaser:** se clonó `phaserjs/template-react-ts` (Phaser 4.0.0, React 19) y se usó como referencia de integración, no como código base. Decisiones respecto a ella: no se copió su `log.js` (envía telemetría anónima a Phaser, incompatible con CON-02); no se usa un `EventBus` global ni `forwardRef`; el motor se crea mediante un `GameManager` (ver §4).

### Estructura

```
src/
├─ main.tsx · App.tsx
├─ shared/tokens.ts            # paleta y tamaño lógico 1280×720 (consumido por Phaser)
├─ domain/ · infra/ · content/  # vacíos (index.ts) — fases posteriores
├─ state/uiStore.ts            # Zustand: escena activa
├─ game/
│  ├─ gameManager.ts           # una sola instancia del motor (cola mount/unmount)
│  ├─ appGameManager.ts · phaserFactory.ts (import() diferido)
│  ├─ GameHost.tsx · bridge.ts (eventos tipados React⇄Phaser)
│  └─ phaser/ createPhaserGame.ts · scenes/PlaceholderScene.ts
├─ ui/ routes.tsx · screens/ · hooks/useBridgeSync.ts
└─ styles/index.css
tests/ unit/ · e2e/ · setup.ts
```

Alias: `@/`, `@domain/`, `@state/`, `@infra/`, `@content/`, `@game/`, `@ui/`, `@shared/` (tsconfig + Vite; Vitest los hereda).

**Reglas de capas** (ARCHITECTURE §2) aplicadas con `no-restricted-imports`: `domain` no importa React/Phaser/Zustand ni otras capas; `game` no importa `ui`/`state`/`infra`; `state`, `infra`, `content` no importan `ui`/`game`. Verificado: la violación inicial (`game` → `ui/tokens`) fue detectada por el lint y corregida moviendo los tokens a `shared/`.

## 3. Scripts

`dev` · `build` (typecheck + vite build) · `preview` · `lint` · `typecheck` · `format` / `format:check` · `test` · `test:watch` · `test:coverage` · `test:e2e`.

## 4. Integración React ↔ Phaser sin duplicados

Mecanismo: `GameManager` serializa `mount`/`unmount` en una cola; una instancia nueva solo se crea cuando la anterior terminó de destruirse (Phaser destruye de forma asíncrona; se espera el evento `DESTROY` con tope de 1 s). Cubre `StrictMode` (mount → unmount → mount), navegación rápida y recarga.

Evidencia:

- **Unitarias (`gameManager`, `GameHost`):** `mount` ×3 → 1 fábrica; mount/unmount/mount → máximo 1 viva a la vez; 20 ciclos rápidos → máximo 1 viva, 0 al final; recuperación tras fallo de fábrica; `GameHost` bajo `StrictMode` → máximo 1; desmontar libera.
- **E2E (Chromium + tablet horizontal):** exactamente 1 `<canvas>` en la ruta de juego; 3 ciclos entrar/salir → 1 y luego 0 canvas; recarga en la ruta → 1; 5 cambios rápidos de ruta → 1 canvas sin huérfanos.
- **Comprobación manual en modo dev (StrictMode activo):** 1 canvas.

## 5. Resultados de las verificaciones

Ejecutadas al final, tras todos los cambios, con salida real:

| Comando | Resultado |
|---------|-----------|
| `pnpm install --frozen-lockfile` | OK (aviso informativo de pnpm sobre scripts de build pendientes de aprobación para `phaser`, ver §7) |
| `pnpm typecheck` | OK, 0 errores |
| `pnpm lint` | OK, 0 errores y 0 avisos |
| `pnpm format:check` | OK |
| `pnpm test` | **19 pruebas en 6 archivos, todas OK** |
| `pnpm build` | OK |
| `pnpm test:e2e` | **10 pruebas OK** (5 escenarios × 2 proyectos); repetido 3 veces sin fallos intermitentes |

**Build** (RNF-004: JS inicial ≤ 400 KB gzip):

| Archivo | Tamaño | gzip |
|---------|-------:|-----:|
| JS de entrada (React, Router, Zustand, app) | 320 KB | **101 KB** |
| Chunk de Phaser (carga diferida al entrar en una ruta de juego) | 1 368 KB | 358 KB |
| CSS | 7 KB | 2 KB |

`dist/` ≈ 1,6 MB.

**Privacidad / seguridad verificadas en e2e sobre el build de producción:** cero peticiones a otros orígenes; cero errores o avisos de consola, incluidos los de CSP; cero cookies; ninguna clave en `localStorage` fuera de `pe:`. El build incluye la CSP estricta de ARCHITECTURE §13 (`default-src 'self'`, sin `unsafe-inline`/`unsafe-eval`) y Phaser funciona con ella.

## 6. CI

`.github/workflows/ci.yml` (en `push` a `main` y `pull_request`, con cancelación de ejecuciones obsoletas y permisos `contents: read`): instala con `--frozen-lockfile` → typecheck → lint → format:check → test → build → Chromium de Playwright → test:e2e; sube el informe si falla.

**No se ha ejecutado en GitHub**: el directorio no tiene remoto. Se hizo `git init` (rama `main`) pero **no se creó ningún commit**. Cada paso se verificó localmente con el mismo comando.

## 7. Decisiones y puntos a revisar

1. **TypeScript 6, no 7.** TS 7.0 es lo último instalable, pero typescript-eslint 8.74 lo rechaza. Se fijó `^6`. Reevaluar cuando typescript-eslint lo soporte (ADR-013).
2. **Phaser 4** (ADR-012): resuelve la decisión abierta D4. Phaser 4 es una versión mayor reciente: validar spikes de audio/táctil en dispositivo real (F0 pendiente).
3. **React Router en lugar de estado `ui.screen`** (ADR-011): sustituye al ADR-008 original. Resuelve UX-UI C6.
4. **`pnpm approve`:** pnpm informa de que el paquete `phaser` tiene un paso («skills») pendiente de aprobación. No se aprobó (no es necesario para compilar ni ejecutar, y evita ejecutar scripts de terceros). Si se desea aprobarlo, que sea una decisión consciente.
5. **Tokens en `shared/tokens.ts`**, no `ui/tokens.ts` como decía ARCHITECTURE: la regla de capas impide que `game` importe de `ui`. Documentos actualizados. Un test comprueba que `tokens.ts` y el `@theme` de CSS coinciden.
6. **Tipografías no incluidas aún** (Nunito/Fredoka, UX-UI §5.2): hay pila de fuentes con respaldo del sistema; el autoalojado queda para cuando se añadan assets.
7. **Contraste:** las pantallas placeholder usan colores de la paleta pero **no** se han revisado contra WCAG; sigue abierto el problema de texto blanco sobre `nature`/`sound` (UX-UI §5.1).
8. **Prettier reformateó `AGENTS.md` y `CLAUDE.md`** por error en una pasada inicial (alineación de tablas, sin cambio de contenido). Ya se excluye `*.md` de Prettier.
9. **Pantallas actuales** (Bienvenida, Mundos, Juego, 404) son estructuras mínimas de verificación, no las maquetas de `docs/vistas/`.

## 8. No incluido (por alcance)

Mecánicas, dominio, persistencia versionada, catálogo de contenido, audio, PWA/service worker, zona de adultos, assets, diseño fiel a las vistas, cobertura mínima ≥ 90 % (aplica al dominio, aún inexistente).

## 9. Siguiente paso sugerido

Completar F0 (spikes 2–4 en tablets reales) y después la **F1 del ROADMAP**: dominio puro, catálogo con Zod y capa de persistencia versionada.
