# Informe — Infraestructura de Phaser, AudioManager y catálogo

> Fecha: 2026-11-26 · Alcance: escenas de Phaser, EventBus tipado, ciclo de vida, `AudioManager`, catálogo JSON validado y conexión del botón de sonido. **Sin mecánicas de juego, sin backend ni APIs externas.**

## 1. Resumen y lo más importante

- El botón de sonido **reproduce de verdad el MP3 de la onomatopeya**: carga el archivo, lo decodifica con Web Audio y lo reproduce. No hay texto, `speechSynthesis` ni tonos: un test escanea `src/` y los e2e instrumentan el navegador para demostrarlo.
- **No existen grabaciones reales todavía.** Faltan los **53 MP3** declarados por el catálogo (10 onomatopeyas, 10 nombres de animal, 11 nombres de fruta y 22 narraciones). Están listados con su guion y especificación en [MISSING-ASSETS.md](MISSING-ASSETS.md). Mientras falten, el botón **no suena** y muestra la marca «Audio faltante»; no se sustituye por otro sonido.
- Para probar la reproducción real se usan **17 fixtures MP3** (`tests/fixtures/audio/FIXTURE_ONLY_*.mp3`): señales sintéticas, una frecuencia y duración distintas por clave. Están marcados, **no están en `public/` ni en el build** (verificado: 0 en `dist/`) y solo los sirve Playwright.

## 2. Qué se implementó

| Pieza | Ubicación | Notas |
|-------|-----------|-------|
| `EventBus` tipado | `src/shared/typedEmitter.ts`, `src/game/EventBus.ts` | Sin React/Phaser; `once`, `off`, `listenerCount`, `clear`. Sustituye al `GameBridge` anterior |
| `BootScene`, `PreloadScene`, `MainScene` | `src/game/phaser/scenes/` | Boot → Preload (barra sin texto) → Main. Dependencias inyectadas (`GameServices`) |
| `PhaserGame` | `src/game/PhaserGame.tsx` | Antes `GameHost`. Sigue montado por el `GameManager` (una sola instancia, cola mount/unmount) |
| Ciclo de vida | `gameManager.ts`, `createPhaserGame.ts` | Al destruir: `audio.stopAll`, evento `game:destroyed`, cancelación de la precarga, desuscripción de listeners; Phaser con `noAudio` |
| `AudioManager` | `src/infra/audio/` | Ver §3 |
| Catálogo | `content/es/animals.json`, `fruits.json`, `src/content/` | 10 animales + 11 frutas, Zod estricto (§4) |
| Integración UI | `src/ui/audio/`, `src/ui/hooks/` | `AudioProvider`, `useSoundPlayback`, `usePreloadAudio`, `useAudioSettingsSync` |
| Scripts | `scripts/` | `validate:content`, `audit:assets`, `fixtures:audio` |

### 2.1 Por qué el audio no usa `Phaser.Sound` (ADR-016)
Las pantallas de DOM (Explora, Adivina…) también reproducen sonido y no cargan Phaser. Un `AudioManager` propio sobre Web Audio da **un solo `AudioContext`** para React y para las escenas. Esto enmienda el ADR-005 original y cambia el formato de entrega a **MP3** (por tu indicación), en lugar de M4A+OGG.

## 3. AudioManager

| Requisito | Implementación |
|-----------|----------------|
| Desbloqueo por interacción | `AudioContext` creado **solo** en `unlock()` dentro del gesto (`play()` lo invoca antes de su primer `await`). `installUnlockOnGesture` escucha `pointerup/touchend/click/keydown` y se desinstala al lograrlo. Si el contexto sigue suspendido, no se da por desbloqueado. iOS: buffer vacío de arranque y re-bloqueo si el sistema interrumpe |
| Precarga | `preload()` con concurrencia limitada, progreso, `AbortSignal` e informe `{loaded, missing, failed}`. Decodifica con `OfflineAudioContext` (no necesita gesto ni crea contexto) |
| MP3 locales | `fetch` al mismo origen. Distingue 404, respuesta HTML de un SPA (→ faltante), error de red, vacío y no decodificable |
| Volumen | Maestro + `voice`/`sfx`/`music`, silencio, acotado a 0..1 (NaN → 0). Conectado a Configuración |
| Prioridades | `AUDIO_PRIORITY` (low/normal/high/critical). La voz es monofónica: una nueva con prioridad ≥ interrumpe; con prioridad menor es **rechazada** |
| Cancelación | La voz anterior se corta con fundido de 80 ms; peticiones solapadas → la antigua queda `superseded`; `stop`/`stopKey`/`stopChannel`/`stopAll`; sfx polifónico (máx. 6) |
| Categorías y *ducking* | `onomatopoeia`/`narration`/`sfx`/`music` activables; la música baja ≈ −12 dB mientras habla una voz |
| Limpieza | `dispose()`: detiene voces, aborta descargas, quita listeners (incluidos los del documento), libera buses, cierra el contexto y bloquea usos posteriores. Pantalla de juego: se corta la voz al salir |
| Segundo plano | `attachLifecycle`: al ocultar la app detiene voces y suspende; al volver reanuda |

## 4. Catálogo

`CatalogSchema` (Zod estricto + `superRefine`): ids únicos y con formato, `introOrder` 1..n sin huecos, claves de audio con la convención `an_<id>_onoma` / `fr_<id>_nA`…, narraciones A y B por fruta, ≥ 4 elementos por modo, ≥ 3 familias sonoras. Un JSON inválido **falla en alto** al arrancar con un mensaje legible (`z.prettifyError`). `buildAudioManifest` deriva los 53 recursos y `recordingScripts` el guion de cada grabación. Se añadió el **mango** (maquetas, C10) como 11.ª fruta, pendiente de aprobación.

## 5. Verificaciones (ejecutadas al final)

| Comando | Resultado |
|---------|-----------|
| `pnpm typecheck` / `lint` / `format:check` | OK, 0 errores |
| `pnpm test` | **243 pruebas, 13 archivos, OK** |
| `pnpm validate:content` | Catálogo válido: 10 animales, 11 frutas |
| `pnpm build` | OK. JS inicial **141 KB gzip** (límite 400); Phaser diferido 358 KB gzip |
| `pnpm test:e2e` | **340 pruebas OK** (5 viewports) |
| `pnpm audit:assets` | 53 declarados · **0 presentes · 53 faltan** (informativo; con `--strict` falla) |

**Unitarias/integración (nuevas ≈ 100):** `AudioManager` con backend falso (desbloqueo, precarga, prioridades, cancelación, volumen, categorías, ducking, ciclo de vida, dispose); catálogo (válido + 12 rechazos); `runPreload`; fixtures; `TypedEmitter`; y el flujo UI + audio (cada «Escuchar X» reproduce el archivo de su clave, estado «sonando» real, cancelación, faltante declarado, Configuración, salir de la pantalla).

**E2E con audio real en Chromium:** antes del gesto no hay `AudioContext` y no hay avisos de autoplay; tras el primer toque pasa a `running`; para cada uno de los 6 animales, el buffer iniciado coincide con la **huella** del archivo de esa clave (duración ±120 ms, frecuencia ±8 %, pico > 0,2); las huellas de los 6 son distintas entre sí; un sonido nuevo cancela el anterior; salir de la pantalla corta el audio; frutas y «adivina» reproducen su archivo; **0 osciladores y 0 `speechSynthesis`** en todos; sin archivos reales el botón no suena y declara «Audio faltante»; solo se piden recursos del mismo origen; sin errores de CSP. En Phaser: Boot → Preload → Main con un solo canvas, la precarga decodifica sin crear `AudioContext`, declara 36 faltantes (con fixtures) o 53 (sin ellos) y no bloquea.

## 6. Limitaciones y decisiones a revisar

1. **Faltan las 53 grabaciones reales** (prioridad: las 10 onomatopeyas, empezando por las 6 de las maquetas). Hasta entonces el producto no emite sonido de animales. Los fixtures **no demuestran calidad ni reconocibilidad** de audio, solo que la tubería carga, decodifica y reproduce el archivo correcto.
2. **Solo Chromium.** No se ha probado en Safari/iOS (el desbloqueo con interruptor de silencio, interrupciones y `webkitAudioContext` están contemplados pero sin validar en dispositivo real) ni Android.
3. **MP3 sin trim de relleno:** el decodificador añade ≈ 40 ms de silencio inicial; las grabaciones finales deben exportarse con la cabecera LAME/Xing para que el navegador lo recorte (a revisar con el locutor).
4. **404 en producción:** si el hosting devuelve 404 real (y no HTML de SPA) para los MP3 inexistentes, el navegador registrará errores de red en consola hasta que existan las grabaciones. Se tratan como «faltantes».
5. **Maquetas sin lógica:** el objetivo de «Adivina» es fijo (vaca; narración de manzana); las tarjetas de opciones no suenan.
6. **Dependencias nuevas (solo desarrollo):** `tsx` (ejecutar scripts TS) y `@breezystack/lamejs` (generar los MP3 de prueba; el paquete `lamejs` original falla en Node). `esbuild` (dependencia de `tsx`) quedó con su script de instalación pendiente de aprobación en pnpm; funciona sin él.
7. **Ajustes sin persistencia:** los de Configuración (categorías, volumen) se aplican al audio pero no se guardan (llega con la fase de persistencia).
8. **Música y efectos:** el canal está implementado y probado, pero no hay música ni efectos en el catálogo.
9. **Regla de capas ajustada:** `game/` puede importar `infra/` y `content/` (ADR-017), según el diagrama de ARCHITECTURE §2; antes el lint lo prohibía por error.

## 7. Cómo añadir las grabaciones reales

1. Grabar según [MISSING-ASSETS.md](MISSING-ASSETS.md) (texto, formato, loudness).
2. Copiar cada MP3 a `public/assets/audio/animals|fruits/<clave>.mp3`.
3. `pnpm audit:assets --write-doc` actualiza el listado; con `--strict` se puede exigir que no falte ninguno en CI.
4. No hay que tocar código: el catálogo ya apunta a esas rutas.
