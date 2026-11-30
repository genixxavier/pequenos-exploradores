# AGENTS.md — Pequeños Exploradores

Guía para agentes de IA y colaboradores. Léela completa antes de tocar el repositorio.

## 1. Qué es esto

Videojuego 2D educativo para niños de **5 años**: reconocer animales por onomatopeyas grabadas y frutas por narración. PWA offline, sin backend, sin cuentas, sin anuncios, sin datos personales.

**Estado actual: scaffolding técnico completado** (ver [docs/PHASE-1-REPORT.md](docs/PHASE-1-REPORT.md)). Hay React + Phaser integrados, sin mecánicas de juego. No implementes mecánicas, dominio ni persistencia hasta que se pida explícitamente la fase correspondiente del [ROADMAP](docs/ROADMAP.md).

## 2. Mapa de documentación (fuente de verdad)

| Tema                                                      | Documento                                                                 |
| --------------------------------------------------------- | ------------------------------------------------------------------------- |
| Diseño de juego, reglas, tono                             | [docs/GDD.md](docs/GDD.md)                                                |
| Requisitos y criterios de aceptación                      | [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md)                              |
| Arquitectura, capas, ADR                                  | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)                              |
| UX/UI infantil, paleta, tipografía y vistas de referencia | [docs/UX-UI.md](docs/UX-UI.md) · maquetas en [docs/vistas/](docs/vistas/) |
| Datos, persistencia, migraciones                          | [docs/DATA-MODEL.md](docs/DATA-MODEL.md)                                  |
| Assets, audio, guion de voz                               | [docs/ASSET-MANIFEST.md](docs/ASSET-MANIFEST.md)                          |
| Fases, riesgos, DoD                                       | [docs/ROADMAP.md](docs/ROADMAP.md)                                        |
| Estrategia de pruebas                                     | [docs/TEST-PLAN.md](docs/TEST-PLAN.md)                                    |

Si el código y un documento discrepan, **para y pregunta**; no decidas en silencio. Si cambias comportamiento, actualiza el documento en el mismo cambio.

## 3. Reglas inviolables (seguridad infantil y privacidad)

1. **Prohibido** añadir: backend, base de datos remota, autenticación, APIs externas, analítica, telemetría, _crash reporting_ remoto, publicidad, SDKs de terceros, CDNs, fuentes externas, enlaces salientes en el área infantil.
2. **Prohibido** recoger o almacenar datos personales (nombre, edad, foto, voz, correo, ubicación, identificadores). Marcas de tiempo truncadas a día.
3. Solo `localStorage` con prefijo `pequenos-exploradores:` (clave principal `pequenos-exploradores:save`). Sin cookies, sin IndexedDB para datos de usuario.
4. Sin mecánicas manipuladoras: rachas, cuentas atrás, pérdidas, recompensas aleatorias, notificaciones, compras.
5. Sin texto necesario para jugar; sin lenguaje negativo («mal», «error») en voz o UI infantil.
6. Un reto siempre termina en acierto (con ayuda). Nada castiga.
7. No añadas dependencias sin justificarlo en un ADR (peso, licencia, privacidad, mantenimiento).

## 4. Stack

React · TypeScript (`strict`) · Vite · Phaser · Zustand · Tailwind CSS · Zod · `localStorage` · PWA (`vite-plugin-pwa`).
Versiones fijadas en `package.json`/`pnpm-lock.yaml` (Phaser 4, React Router 8, Tailwind 4, TypeScript 6, Vite 8). Gestor de paquetes: **pnpm**. **Antes de usar o actualizar cualquier librería, consulta su documentación vigente** (Context7); no te fíes de memoria.

## 5. Arquitectura en una línea

`domain/` (puro) ← `state/` (Zustand) ← `ui/` (React/Tailwind) y `game/` (Phaser); `infra/` (storage, audio, pwa) y `content/` (catálogo + Zod). Detalle en ARCHITECTURE.

Reglas de dependencia:

- `domain/` **no importa** React, Phaser, DOM, `localStorage` ni `infra/`.
- Phaser **no** lee/escribe `localStorage` ni el store directamente; usa el `GameBridge`.
- Solo `infra/storage` toca `localStorage`.
- Todo dato externo (catálogo, guardado, importación) se valida con Zod en la frontera.

## 6. Comandos (pnpm)

```
pnpm dev               # servidor de desarrollo (Vite)
pnpm typecheck         # tsc --noEmit
pnpm lint              # ESLint (incluye reglas de capas)
pnpm format:check      # Prettier (pnpm format para aplicar)
pnpm test              # Vitest + React Testing Library
pnpm test:e2e          # Playwright (construye y sirve con vite preview)
pnpm build             # typecheck + vite build
pnpm preview
```

`pnpm icons` regenera los iconos de la PWA; `pnpm validate:content` valida el catálogo; `pnpm audit:assets [--strict] [--write-doc]` lista los MP3 que faltan (regenera `docs/MISSING-ASSETS.md`); `pnpm fixtures:audio` regenera los MP3 de prueba.

Antes de dar una tarea por terminada: `typecheck`, `lint`, `format:check`, `test` y, si tocas rutas o el motor, `test:e2e`.

Alias de importación: `@/`, `@domain/`, `@state/`, `@infra/`, `@content/`, `@game/`, `@ui/`, `@shared/`.

## 7. Convenciones de código

- TypeScript `strict`; sin `any` (usa `unknown` + Zod); sin `!` no justificados.
- Tipos derivados de Zod (`z.infer`) como única fuente de forma de datos.
- Funciones del dominio puras e inmutables; aleatoriedad por _PRNG_ inyectado.
- Nombres: `camelCase` funciones/variables, `PascalCase` componentes y tipos, `kebab-case` archivos de contenido, `snake_case` assets.
- Componentes React pequeños, sin lógica de dominio; hooks para conectar stores.
- Estilos con Tailwind y tokens (`styles/index.css` @theme + `shared/tokens.ts`); componentes de `@ui/components` (UX-UI §14), sin colores ni tamaños ad hoc; arte provisional solo con `PlaceholderArt`; sin valores mágicos de color/tamaño. Solo la paleta oficial y la tipografía de UX-UI §5.
- Sin `console.log` en el código entregado. Sin comentarios que expliquen lo obvio.
- Persistencia: cualquier cambio de forma de datos ⇒ nueva `schemaVersion` + migración pura + fixture + test.

## 8. Reglas de UX que el código debe respetar

- Áreas táctiles ≥ 96 px; tarjetas ≥ 160 px; separación ≥ 24 px.
- Solo _tap_. Un puntero activo; bloqueo de 400 ms tras un toque válido.
- Respetar `reducedMotion` en toda animación.
- Voz nunca solapada (una a la vez); jerarquía voz > efectos > música.
- Cualquier cambio visible para niños debe revisarse en un dispositivo táctil.

## 9. Pruebas

- Dominio y storage: cobertura ≥ 90 %; tests de propiedades para generador de retos e invariantes.
- Cada requisito con criterio de aceptación debe tener prueba (ver trazabilidad en TEST-PLAN).
- E2E obligatorios: offline, cero red externa, solo claves `pequenos-exploradores:*`.
- No debilites ni borres tests para que pasen.

## 10. Flujo de trabajo del agente

1. Lee los documentos relevantes y confirma la fase actual en ROADMAP.
2. Propón un plan corto si el cambio toca más de un módulo.
3. Cambios pequeños y enfocados; un tema por cambio.
4. Añade o actualiza tests y documentación.
5. Ejecuta las verificaciones (§6) e informa del resultado real, incluidos fallos.
6. No hagas _commits_, _push_ ni despliegues sin que se pida explícitamente.

## 11. Qué no hacer

- **Audio:** el sonido de animales/frutas es siempre un **MP3 grabado** reproducido por `AudioManager`. Prohibido `speechSynthesis`, osciladores o tonos generados (un test lo comprueba). Si falta un archivo real, se declara (`MISSING-ASSETS.md`) y el botón muestra «Audio faltante»; **no se sustituye por otro sonido**. Los `FIXTURE_ONLY_*.mp3` son solo para pruebas y nunca van a `public/`.

- No inventar contenido pedagógico, nombres de personajes ni textos de voz distintos de los del [ASSET-MANIFEST](docs/ASSET-MANIFEST.md) sin aprobación.
- **PWA:** los MP3 **no** van al precaché del Service Worker (los descarga la app con verificación); una actualización **nunca** se activa sola ni durante una partida; nada de CDN ni de recursos de otro origen. Ver [docs/PWA.md](docs/PWA.md).
- No usar TTS en el producto final (la voz es grabada).
- No añadir assets sin registrar licencia en `source-assets/LICENSES.csv`.
- No modificar `schemaVersion` sin migración.
- No introducir servicios en la nube ni «solo para pruebas».
- No tocar archivos fuera del alcance de la tarea.

## 12. Definition of Done

Cumple criterios de aceptación · tests verdes · sin red externa ni datos personales · sin `any` ni `console.log` · documentación actualizada · verificado en táctil si hay interacción · presupuesto de peso respetado.
