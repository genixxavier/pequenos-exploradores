# Validación con las onomatopeyas reales

> Fecha: 2026-11-28 · Archivos: `public/assets/audio/animals/onomatopoeia/<id>.mp3` (entregados por el propietario).

## Qué se hizo

- **La app ya usa tus archivos.** La clave sigue siendo `an_<id>_onoma`, pero su URL es `…/animals/onomatopoeia/<id>.mp3` (`audioUrl` en `src/content/catalog.ts`). No se renombró ni se tocó ningún MP3.
- **Catálogo ajustado a lo grabado:** tus 15 archivos incluyen **gallina** y **lobo**, y no elefante ni mono (que había añadido yo). Los sustituí: `hen` («¡Coc coc coc!», familia `cluck`) y `wolf` («¡Auuu!», familia `howl`, hábitat nuevo `forest`). Siguen siendo 15 animales y el guion de esas dos frases es mío (pendiente de tu aprobación).
- `pnpm audit:assets`: **15 de 70 grabaciones presentes**. Faltan los nombres hablados (`an_<id>_name`), las frutas y las 4 felicitaciones.

## Validación automática (E2E con los archivos reales, sin fixtures)

`tests/e2e/realAudio.spec.ts`, en Chromium y los 5 viewports: cada archivo existe, se sirve como audio (no como HTML), decodifica y dura entre 0,3 y 10 s; al **tocar cada animal suena ESE archivo** (misma duración que el MP3 decodificado por el navegador, y no es silencio); «adivina» y «memoria» reproducen archivos reales y repetir funciona; y no hay errores de consola ni peticiones fallidas. 0 osciladores y 0 `speechSynthesis`.

Duraciones medidas: dog 1,03 s · cat 5,09 s · cow 2,32 s · duck 1,58 s · sheep 0,86 s · pig 1,31 s · horse 1,59 s · rooster 2,43 s · donkey 5,09 s · **frog 8,10 s** · lion 2,42 s · hen 1,22 s · **wolf 5,18 s** · bee 2,59 s · chick 1,82 s.

## Observaciones sobre las grabaciones (a revisar)

1. **Duración:** rana (8,1 s), lobo y gato/burro (≈ 5 s) son largas para una pista de «adivina» a 5 años, y en «memoria» el sonido de una carta tapa la siguiente. Conviene recortarlas (≈ 1–3 s) o ajustar la app para cortarlas.
2. **Volumen:** no se normalizaron; unas pueden sonar más fuerte que otras (el objetivo del ASSET-MANIFEST es ≈ −16 LUFS).
3. **Formato:** MP3 de 256 kbps (pesan 17–260 KB cada uno) con frecuencias de 22–48 kHz y mono/estéreo mezclados. Funcionan, pero ocupan más de lo necesario para el presupuesto offline.
4. Existe la carpeta vacía `animals/instructions/` (no se usa todavía).

## Cómo probarlo tú en el navegador

`pnpm dev` y abre `http://localhost:5173/#/play/animals-explore` (toca un animal; el primer toque desbloquea el audio), `#/play/animals-guess` y `#/play/animals-memory`. Sin los nombres hablados, al acertar solo suena la onomatopeya (el nombre se omite sin error).

## Estado de la verificación (2026-11-28)

- **Pasa:** `typecheck`, `lint`, `format:check` y 490 de 492 pruebas unitarias/de integración a la primera (las 2 restantes pasan al repetirlas por separado: eran de carga). `validate:content` y `audit:assets` (15 de 70 presentes).
- **E2E con archivos reales:** en una pasada limpia de escritorio los 15 animales reprodujeron su archivo real. **Las repeticiones posteriores fueron inestables** (entre 3 y 40 pruebas fallaron con «escena no visible» en 10–20 s) mientras el ordenador tenía carga 12–17 por otras aplicaciones, con pasadas de 20 min a 2 h en lugar de ~10 min. Cada una de esas pruebas pasa si se ejecuta sola y la escena aparece en ~1 s en reposo, por lo que lo atribuyo al entorno, **pero no queda demostrado**: conviene repetir la suite completa (`pnpm test:e2e`) con la máquina en reposo o en CI.
- Cambios hechos durante esta validación: ruta `animals/onomatopoeia/<id>.mp3`, catálogo con gallina y lobo, helper `serveNoAudio` para los tests de «audio faltante» (los archivos reales ya existen), precarga acotada por actividad (30 animales / 24 frutas en lugar de 70) y margen de espera de Playwright a 20 s.
