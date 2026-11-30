# ARCHITECTURE — Pequeños Exploradores

> Versión 0.1 · 2026-11-26. Sin código todavía: este documento fija decisiones, límites y contratos.
> Las versiones exactas de dependencias se fijan en la Fase 0 verificando la documentación vigente de cada librería (Context7); no se asumen aquí.

## 1. Principios

1. **Dominio puro en el centro.** Reglas de rondas, maestría y selección son TypeScript sin React, Phaser ni DOM.
2. **React para UI de DOM, Phaser para el juego.** Menús, mapa, cuaderno y zona de adultos en React + Tailwind (accesibilidad nativa); retos en Phaser.
3. **Un solo flujo de datos.** Zustand es la fuente de verdad de la UI; la persistencia se suscribe al store, nunca al revés.
4. **Datos validados en cada frontera.** Zod en: carga de catálogo, lectura de `localStorage`, importación de archivos.
5. **Offline y privado por defecto.** Un único origen, precaché total, CSP estricta, sin red en runtime.
6. **Contenido como datos.** Añadir un animal/fruta = añadir JSON + assets, no código.

## 2. Vista de capas

```mermaid
flowchart TB
    subgraph UI["Presentación"]
        R["React + Tailwind<br/>Arranque · Mapa · Cuaderno · Descanso · Zona adultos"]
        P["Phaser<br/>Boot · AnimalRound · FruitRound · Reward"]
    end
    subgraph APP["Aplicación"]
        Z["Zustand stores<br/>settings · progress · session · ui"]
        B["GameBridge<br/>Event bus tipado React⇄Phaser"]
    end
    subgraph DOM["Dominio puro (TS)"]
        RE["Round engine<br/>(máquina de estados)"]
        MA["Mastery & Selection"]
        UN["Unlock rules"]
        RW["Rewards"]
    end
    subgraph INF["Infraestructura"]
        ST["Storage<br/>(versionado · migraciones · backup)"]
        AU["AudioService"]
        CO["ContentLoader<br/>(catálogo + Zod)"]
        PW["PWA / Service Worker"]
    end
    R <--> Z
    P <--> B
    B <--> Z
    Z --> DOM
    P --> RE
    Z <--> ST
    P --> AU
    R --> AU
    CO --> DOM
    CO --> P
    PW -.precaché.-> CO
```

**Regla de dependencias:** las flechas solo apuntan hacia abajo/dentro. `domain/` no importa nada de `ui/`, `game/` ni `infra/`. Se refuerza con lint de importaciones (RNF-040).

## 3. Decisiones de arquitectura (ADR resumidos)

| ADR | Decisión | Motivo | Alternativa descartada |
|-----|----------|--------|------------------------|
| 001 | Phaser solo para retos; resto en React/DOM | Accesibilidad, Tailwind, menor complejidad de escenas | Todo en Phaser |
| 002 | Zustand + capa de storage propia (no middleware `persist`) | Necesitamos migraciones con Zod, backup rotatorio y modo solo lectura | `persist` con `localStorage` directo |
| 003 | Dominio puro con máquina de estados propia (reducer) | Testeable sin motor gráfico; evita dependencia extra | XState |
| 004 | Catálogo JSON + Zod, empaquetado en build | Sin backend; validación estática y en runtime | Hardcode en TS |
| 005 | ~~Audio vía Phaser Sound~~ **Enmendado por ADR-016**: `AudioManager` propio sobre Web Audio API, compartido por React y Phaser | Un único punto para *ducking*, prioridades y desbloqueo | Howler (dependencia extra) |
| 006 | PWA con `vite-plugin-pwa` (Workbox, `registerType: prompt`) — **enmendado por ADR-019** (§12): precaché de la app y medios descargados de forma controlada | Control de la descarga y de la actualización | SW manual sin plugin |
| 007 | Resolución lógica 1280×720, `Scale.FIT`, horizontal | Un diseño, letterbox en cualquier pantalla | Layouts múltiples |
| 008 | ~~Sin router de URL~~ **Sustituido por ADR-011**. Se mantiene: sin librería de estado de servidor | No hay servidor | TanStack Query |
| 009 | Fuentes e iconos autoalojados | CON-05, privacidad | Google Fonts |
| 010 | Sin analítica ni *crash reporting* remoto | CON-02 | Sentry / GA |
| 011 | React Router (`createHashRouter`) con las rutas lógicas de UX-UI §2 | Decisión del equipo; el hash funciona offline y en hosting estático sin reescrituras. Resuelve UX-UI C6 | Estado `ui.screen` |
| 012 | Phaser 4 (versión de la plantilla oficial `phaserjs/template-react-ts`), cargado con `import()` diferido; **`GameManager`** serializa mount/unmount para garantizar una única instancia | Resuelve D4; JS inicial ≈ 101 KB gzip. La plantilla se usó como referencia y **no** se copió su `log.js` (envía telemetría a Phaser, viola CON-02) | Phaser 3; `EventBus` global de la plantilla |
| 014 | Tipografías autoalojadas vía `@fontsource-variable/nunito` y `@fontsource/fredoka` (OFL, solo subconjunto latino, mismo origen) | Cumple UX-UI §5.2 y CON-05; sin CDN. +71 KB de fuentes | Google Fonts; fuentes del sistema |
| 015 | UI de DOM en un escenario lógico escalable (`Stage`): 1280×720 / 720×1280, eje sobrante ampliable ≤ 25 %; sin aviso de giro. Matiza ADR-007 (que se mantiene para el canvas de Phaser) | Una maqueta en px lógicos, adaptable a cualquier pantalla; sustituye a RF-004 original | Maquetación fluida en rem; exigir orientación |
| 016 | **AudioManager** (`src/infra/audio`) sobre Web Audio API, independiente de Phaser: `AudioContext` creado solo en un gesto, decodificación previa con `OfflineAudioContext`, backend inyectable. Phaser arranca con `audio: { noAudio: true }`. Formato de entrega **MP3** | Las pantallas de DOM (el botón de sonido de las maquetas) también reproducen audio y Phaser no puede cargarse en ellas; un solo `AudioContext` evita conflictos de autoplay entre dos gestores. Sustituye M4A+OGG de ASSET-MANIFEST | `Phaser.Sound` (obliga a cargar Phaser en todas las pantallas), Howler |
| 017 | Las escenas reciben sus dependencias por inyección (`GameServices`: audio, bus, catálogo); `game/` puede importar `infra/` y `content/`, nunca `ui/` ni `state/` | Coincide con el diagrama de §2 (Phaser → AudioService) y evita singletons ocultos | Importar singletons dentro de las escenas |
| 013 | TypeScript 6.x | typescript-eslint 8.74 no soporta TS 7; revisar al migrar | TS 7 |

## 4. Estructura del repositorio (objetivo)

```
pequenos-exploradores/
├─ AGENTS.md · CLAUDE.md
├─ docs/                      # estos documentos
├─ public/
│  ├─ icons/ · manifest webmanifest (vía plugin)
│  └─ assets/ (ver ASSET-MANIFEST)
├─ content/
│  ├─ es/animals.json · fruits.json · voice.json · stickers.json
│  └─ schema/                 # esquemas Zod compartidos con scripts
├─ scripts/                   # validate-content, audit-assets, check-loudness
├─ src/
│  ├─ main.tsx · App.tsx
│  ├─ domain/                 # PURO
│  │  ├─ round/ (state machine, challenge generator)
│  │  ├─ mastery/ · unlock/ · rewards/
│  │  └─ types.ts
│  ├─ content/                # loader + tipos derivados de Zod
│  ├─ state/                  # stores Zustand + selectores
│  ├─ infra/
│  │  ├─ storage/ (adapter, versionado, migraciones, backup)
│  │  ├─ audio/ (AudioService)
│  │  └─ pwa/ (registro SW, estado de actualización)
│  ├─ shared/tokens.ts        # paleta y tamaños (fuente única; espejo CSS en styles/index.css)
│  ├─ game/                   # Phaser
│  │  ├─ GameHost.tsx · bridge.ts · config.ts
│  │  ├─ scenes/ (Boot, AnimalRound, FruitRound, Reward)
│  │  └─ objects/ (Card, EarButton, Pipa…)
│  ├─ ui/                     # React
│  │  ├─ screens/ (Start, Loading, Map, Notebook, Rest, Parents)
│  │  ├─ components/ · hooks/
│  │  └─ tokens.ts            # fuente única de diseño (Tailwind + Phaser)
│  └─ styles/
└─ tests/ (unit, integration, e2e, fixtures/saves)
```

## 5. Flujo de arranque y desbloqueo de audio

```mermaid
sequenceDiagram
    participant U as Niño/a
    participant R as React (Start)
    participant S as Storage
    participant Z as Zustand
    participant A as AudioService
    participant C as ContentLoader
    R->>S: load() + migrate() + validate()
    S-->>Z: hidratar settings/progress
    R->>C: cargar catálogo (Zod)
    U->>R: toque en «Empezar»
    R->>A: unlock() (resume AudioContext)
    A-->>R: running
    R->>A: play(voice.greeting)
    R->>R: ui.screen = map
```

## 6. Ciclo de una ronda

```mermaid
sequenceDiagram
    participant M as Mapa (React)
    participant Z as Zustand
    participant D as Dominio
    participant G as Phaser Scene
    participant A as AudioService
    M->>Z: startRound(mode)
    Z->>D: generateRound(progress, catalog, rng)
    D-->>Z: 5 Challenge[]
    Z-->>G: via GameBridge (round:start)
    loop por reto
        G->>A: play(prompt)
        G->>D: reduce(state, TAP(cardId))
        D-->>G: nuevo estado + efectos (hint, celebrate…)
        G->>A: efectos de audio
    end
    G->>Z: round:finished(resultados)
    Z->>D: updateMastery · unlocks · rewards
    Z->>Z: persistir (debounce)
    Z-->>M: ui.screen = reward → map
```

## 7. Máquina de estados del reto

```mermaid
stateDiagram-v2
    [*] --> Intro
    Intro --> Prompting: tarjetas visibles
    Prompting --> Awaiting: audio terminado
    Awaiting --> Prompting: REPLAY / inactividad 8 s
    Awaiting --> Celebrating: TAP correcto
    Awaiting --> Feedback1: TAP incorrecto (1)
    Feedback1 --> Awaiting
    Awaiting --> Hint: TAP incorrecto (2) / inactividad 20 s
    Hint --> Awaiting
    Awaiting --> Reveal: TAP incorrecto (3)
    Reveal --> Celebrating: asistido
    Celebrating --> Done: refuerzo terminado
    Done --> [*]
```

Entradas: `TAP(cardId)`, `REPLAY`, `TICK(ms)`, `AUDIO_ENDED`. Salidas (efectos declarativos): `PLAY_PROMPT`, `WOBBLE(cardId)`, `DIM(cardIds)`, `GLOW(cardId)`, `CELEBRATE(cardId)`, `RESULT{firstTry|assisted, errors}`. Phaser interpreta los efectos; el dominio no los ejecuta.

## 8. Estado (Zustand)

| Store | Contenido | Persistido |
|-------|-----------|------------|
| `settingsStore` | Volúmenes, reducir movimiento, recordatorio de descanso, locale | Sí |
| `progressStore` | Maestría por elemento, desbloqueos, niveles por modo, pegatinas, estadísticas | Sí |
| `sessionStore` | Ronda en curso, rondas seguidas, tiempo de sesión | No |
| `uiStore` | Pantalla actual, estado de carga, estado de actualización PWA, puerta adultos | No |

Persistencia: un *subscriber* escucha `settings` y `progress`, serializa un `SaveGame` y lo entrega a `storage.save()` con *debounce* de 500 ms y *flush* en `visibilitychange`/`pagehide`. Ver [DATA-MODEL](DATA-MODEL.md).

## 9. Integración React ⇄ Phaser

- `GameHost` monta un único `Phaser.Game` en un `div` y lo destruye al desmontar. El juego se crea **bajo demanda** al entrar en una ronda y se libera al salir (memoria en tablets modestas).
- `GameBridge`: emisor de eventos **tipado** (`round:start`, `round:finished`, `round:exit`, `audio:state`). Phaser no lee el store directamente; recibe datos por eventos o `init data` de la escena.
- Phaser no accede a `localStorage`. Solo el módulo `infra/storage` lo hace.
- Tokens de diseño en `shared/tokens.ts` (Phaser) y `styles/index.css` `@theme` (Tailwind 4); un test verifica que coinciden.

## 10. AudioService (implementado como `AudioManager`, ADR-016)

| Responsabilidad | Regla |
|-----------------|-------|
| Desbloqueo | `unlock()` tras primer gesto; reintento en cada gesto si el contexto se suspende (iOS al volver de segundo plano). |
| Canales | `voice`, `sfx`, `music` con volumen propio (settings). |
| Prioridad | Una sola voz a la vez (BR-06); nueva voz interrumpe con fundido de 80 ms. |
| *Ducking* | Música −12 dB mientras habla la voz. |
| Precarga | Por zona; `ready(zone)` antes de iniciar ronda. |
| Formatos | M4A (AAC) + OGG; el navegador elige. |
| Silencio de hardware | iOS puede silenciar según interruptor; la zona de adultos incluye un aviso de ayuda. |
| Ausencia de audio | Fallo de decodificación → reintento, luego el reto se salta y se registra solo en consola local. |

## 11. Contenido

`ContentLoader` importa los JSON del catálogo en build (no `fetch` en runtime, así entran en el precaché), los valida con Zod y expone un catálogo inmutable. Un script `validate-content` ejecuta las mismas validaciones en CI y además comprueba que cada ruta de asset exista y cumpla los límites de [ASSET-MANIFEST](ASSET-MANIFEST.md).

## 12. PWA y offline (implementado — ver [PWA.md](PWA.md))

- **`vite-plugin-pwa` 2.x, estrategia `injectManifest`** (`src/sw.ts`) y `registerType: 'prompt'`. La app se registra con `workbox-window` (`injectRegister: false`), sin módulos virtuales.
- **Precaché de la aplicación** (Workbox): `index.html`, JS (incluido Phaser), CSS, fuentes locales (`@fontsource`), iconos, `manifest.webmanifest` y `media-manifest.json` (≈ 2 MB). **Los MP3 no se precachean**: el SW solo los *sirve* desde la Cache API (`caches.match`), y si no están va a la red.
- **Descarga controlada de multimedia** (`infra/pwa/`): `OfflineManager` descarga a la caché `pe-media-v1` los MP3 de `media-manifest.json` (generado en el build a partir de `public/assets/audio/**`: ruta, tamaño y huella), con concurrencia 3, reintentos con retroceso, validación de tipo (`audio/*`, no HTML de un SPA), tamaño y huella, y progreso. **«Listo sin conexión» solo se declara cuando `verifyMedia` lee la caché y confirma que TODOS los archivos están y son válidos**, y la app está precacheada. Errores tipados: red, HTTP, no-audio, tamaño, `QuotaExceededError` (sin espacio), otro error de almacenamiento, lista ilegible.
- **Actualización «por aviso»**: el SW nuevo queda *waiting*; nunca se activa solo ni recarga. Solo el botón «Actualizar la aplicación» (Configuración, zona de adultos) envía `SKIP_WAITING` y recarga, y **no está disponible con un juego en pantalla** (`isSafeToUpdate`). `localStorage` no lo toca nada de esto. Tras actualizar, la caché de medios se reutiliza (se vuelve a descargar solo lo que cambió de huella).
- **Estado en la UI:** `offlineStore` (Zustand) refleja el `OfflineManager` (fuente de verdad: la Cache API). Indicador en Bienvenida (`OfflineBadge`) y panel completo en Configuración (`OfflineStatus`).
- **Sin CDN en ejecución** (CON-05): fuentes e iconos locales, CSP `default-src 'self'` + `manifest-src 'self'`; un test escanea el código y los E2E comprueban que no hay peticiones a otros orígenes.
- Manifest: `display: standalone`, `orientation: any` (no se obliga a girar), `lang: es`, iconos 192/512 y *maskable*, colores de la paleta. Iconos originales generados con `pnpm icons`.
- Audio y PWA: con el SW activo la app conoce los MP3 que existen y **no pide los que faltan** (`AudioManager.setKnownPaths`), así que no hay peticiones fallidas ni ruido en consola sin conexión.
- Se solicita `navigator.storage.persist()` al iniciar la descarga (el navegador puede ignorarlo).

> **ADR-019 · PWA con `injectManifest` y caché de medios propia.** *Decisión:* SW propio (Workbox `precacheAndRoute` + `NavigationRoute`) y descarga de MP3 desde la app a `pe-media-v1`. *Por qué:* el precaché de Workbox descarga todo en la instalación sin progreso ni confirmación verificable, y un fallo con un solo MP3 impediría instalar la app; así la app (2 MB) se instala siempre y los medios se descargan con indicador, reintento y verificación. *Dependencias de desarrollo añadidas:* `vite-plugin-pwa`, `workbox-build`, `workbox-window`, `workbox-precaching`, `workbox-routing` (MIT, mantenidas por Google/vite-pwa; sin telemetría ni red en ejecución; `workbox-window` entra en el JS inicial ≈ 3 KB). *Alternativa descartada:* `generateSW` con precaché total (sin control de la descarga).

## 13. Seguridad y privacidad

- **CSP** (meta o cabecera del hosting estático): `default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`.
- Sin cookies, sin `fetch` a terceros, sin *service worker* con `fetch` externo.
- `Referrer-Policy: no-referrer`; `Permissions-Policy` deniega cámara, micrófono, geolocalización.
- Importación de JSON: límite de tamaño (256 KB), validación Zod estricta (`.strict()`), migración y solo entonces sustitución atómica.
- Dependencias: política de mínimos; auditoría `npm audit` y revisión de licencias en CI; versiones fijadas con *lockfile*.
- Cumplimiento orientativo: diseño alineado con principios de COPPA, GDPR-K y leyes de protección de datos de menores al **no recoger datos**. Revisión legal antes de publicar en una tienda.

## 14. Manejo de errores

| Situación | Respuesta |
|-----------|-----------|
| Excepción en React | *Error boundary* → pantalla amable con botón casa → mapa. |
| Excepción en Phaser | Se destruye el juego, se vuelve al mapa; el progreso previo ya está guardado. |
| JSON de guardado corrupto | Intenta `backup`; si falla, aísla el dato en `pequenos-exploradores:save:corrupt` y arranca limpio; aviso en zona de adultos. |
| `localStorage` lleno/no disponible | Modo memoria + aviso. |
| Audio no decodificable | Reintento → omitir reto sin penalización. |

## 15. Rendimiento

- Atlas de texturas por zona (WebP + fallback PNG); sprites ≤ 512 px.
- Una sola instancia de Phaser a la vez; liberar texturas y audio al salir de la zona.
- Sin *postprocessing*; partículas limitadas (≤ 40).
- Objetivo 60 fps; *fallback* a 30 fps fijo si el *frame time* supera 28 ms durante 3 s (desactiva partículas).
- Code-splitting: Phaser se carga de forma diferida al primer reto, manteniendo el JS inicial ≤ 400 KB gzip.

## 16. Calidad en CI

`typecheck` → `lint` (incluye reglas de importación) → `test:unit` → `validate-content` → `build` → `test:e2e` (Playwright, incluye offline y cero red externa) → `lighthouse` → `audit-assets`. Detalle en [TEST-PLAN](TEST-PLAN.md).

## 17. Hosting

Sitio estático (cualquier hosting con HTTPS). Sin funciones serverless. Cabeceras de seguridad configuradas en el hosting. Despliegues atómicos y versionados.

## 18. Escenas de actividad de Phaser (ADR-018)

`AnimalsExploreScene` y `AnimalsGuessScene` dibujan; **las reglas viven fuera de Phaser** para poder probarlas sin motor:

| Capa | Pieza | Responsabilidad |
|------|-------|-----------------|
| `domain/` | `animalsGuess.ts`, `rng.ts` | Genera la partida (5 preguntas, 3 opciones distintas y de familias sonoras distintas, orden y posición aleatorios por PRNG inyectado), registra respuestas y resume (aciertos a la primera, intentos incorrectos, finalización). Puro e inmutable |
| `game/activities/` | `ExploreController`, `GuessController` | Orquestan dominio + `AudioManager` + EventBus; bloqueo de 400 ms; ayudas (GDD §4.2) |
| `game/phaser/` | `CardSprite`, `ActivityScene`, escenas, `layout.ts` | Solo dibujo, animación (respeta *reduced motion*) y entrada táctil |
| `ui/` | `PhaserActivity` | Hospeda el lienzo y coloca **botones reales transparentes** sobre cada zona tocable (teclado y lectores de pantalla); reenvía `cmd:activate` a la escena |

Decisiones:
- **Lienzo con tamaño lógico inyectado (`Scale.NONE`)**, no `RESIZE`: Phaser mediría el contenedor ya escalado por el `Stage` (doble escala). La UI mide `clientWidth/Height` y llama a `resize`; las escenas se reconstruyen en vertical u horizontal.
- **Accesibilidad:** el lienzo no es accesible; las zonas se publican por el evento `layout:targets` y la UI las refleja como botones con `pointer-events: none` (el toque llega al lienzo; el teclado activa el botón).
- **Feedback sonoro** solo con grabaciones existentes: acierto = onomatopeya + nombre del animal (GDD §4.2). No hay sonido de error. Un feedback sonoro nuevo (p. ej. «¡Muy bien!») requiere grabación declarada.

### 18.1 Un motor, dos mundos (frutas)

Las escenas de frutas **no duplican** las de animales: `ExploreScene` y `GuessScene` son genéricas y reciben una lista de `ActivityItem` (`game/activities/content.ts`); `AnimalsExploreScene`, `AnimalsGuessScene`, `FruitsExploreScene` y `FruitsGuessScene` solo la instancian con su contenido, color de borde y clave de escena. Los controladores y el dominio (`domain/guess.ts`, con `group` = familia sonora en animales y color en frutas) son los mismos.

| | Animales | Frutas |
|---|----------|--------|
| Explora (toque) | `an_<id>_onoma` | `fr_<id>_name` |
| Pista de adivina | `an_<id>_onoma` | `fr_<id>_nA` («Encuentra el mango.») |
| Premio al acertar | onomatopeya + `an_<id>_name` | `fr_<id>_name` |
| Grupo de «parecido» | familia sonora | color |

**Las frutas no tienen onomatopeyas** (ni grabadas ni inventadas): un test comprueba que ninguna clave que usan es `onoma`/`an_*`.

## 19. Persistencia (implementada)

| Capa | Pieza | Responsabilidad |
|------|-------|-----------------|
| `domain/save/` | `schema`, `defaults`, `migrations`, `reducers` | `GameSave` (Zod), valores por defecto, migraciones puras y reglas (estrellas, logros, límite de 30 sesiones). Sin DOM ni `localStorage` |
| `infra/storage/` | `StorageService` | **Único** acceso a `localStorage`. Sobre `{v, savedAt, hash, data}`, validación al leer y escribir, backup rotativo, aislamiento de datos corruptos, modo memoria/solo lectura; nunca lanza |
| `state/` | `saveStore` | **Única fuente de verdad** del `GameSave` (ajustes incluidos; ya no existe `settingsStore`). Las acciones llaman a los reducers del dominio |
| `state/` | `persistence.ts` | Hidrata al arrancar y observa la store: *debounce* 500 ms, guardado inmediato al terminar actividades y al ocultar la app |
| `ui/` | `useActivityRecorder` | Traduce eventos de la escena (`explore:tap`, `guess:complete`) a acciones de la store. Las escenas no conocen la persistencia |

Flujo de carga: sobre → versión (futura ⇒ solo lectura) → hash → migraciones → Zod; si falla, backup; si falla, aislar en `…:save:corrupt` y empezar de cero. Al hidratar se descartan ids que ya no estén en el catálogo.

## 20. Memoria, RewardsEngine y resultados

- **`domain/memory.ts`**: máquina de estados pura e inmutable (`dealMemory`, `flip`, `resolve`). Al descubrir la 2.ª carta el estado queda `locked`; `flip` devuelve el mismo objeto para toda jugada durante la comparación, así que **no puede haber condiciones de carrera** por muy rápidos que sean los toques. `MemoryController` solo añade tiempos (1100 ms en fallo, 600 ms en acierto) y audio; `MemoryScene` (con `AnimalsMemoryScene` y `FruitsMemoryScene`) solo dibuja. Misma estructura que explora/adivina (§18.1): contenido por `ActivityItem`.
- **`domain/rewards/` — `RewardsEngine`** (independiente de React, Phaser, DOM y reloj; el día llega por argumento): `rules.ts` (estrellas por actividad), `medals.ts` (las seis medallas, evaluadas sobre el estado, idempotentes) y `engine.ts` (`discover`, `finishExplore`, `recordGuess`, `recordMemory`, `totalStars`, `medals`). Cada operación devuelve un guardado nuevo y un `RoundResult` (estrellas, mejor, `newBest`, total, estrellas ganadas, medallas nuevas). Solo explorar descubre elementos; adivina y memoria no tocan el progreso de explora.
- **Flujo:** escena → evento (`memory:complete`, `guess:complete`) → `useActivityRecorder` → `saveStore.finishX` → `RewardsEngine` → guardado (inmediato) + `lastResult` (solo memoria de sesión) → `ResultsScreen`. `RewardsScreen` lee el mismo guardado.
- **Felicitaciones grabadas:** `content/es/rewards.json` (nombres de medallas y claves `vo_praise_*`) y `content/rewards.ts` (qué frase corresponde a cada resultado). Reutilizan solo frases aprobadas del ASSET-MANIFEST.
- **Carrera corregida:** el audio de un juego se corta **al desmontar `PhaserGame` (síncrono)**, no al destruir el motor (asíncrono). Antes, la destrucción tardía podía cortar la felicitación que Resultados empieza al montarse.
