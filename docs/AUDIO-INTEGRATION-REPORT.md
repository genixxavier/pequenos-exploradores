# Informe — Integración de las grabaciones de frutas, instrucciones y feedback

> Fecha: 2026-11-29 · Archivos entregados: `public/assets/audio/{animals/onomatopoeia,fruits,instructions,feedback}/` (56 MP3). **Los textos de cada audio no se han podido verificar** (no puedo escucharlos): el significado de cada archivo se dedujo de su nombre y debe confirmarse.

## 1. Dónde quedó cada cosa

| Carpeta | Archivos | Clave en la app | Dónde suena |
|---------|----------|-----------------|-------------|
| `animals/onomatopoeia/` | 15 `<id>.mp3` | `an_<id>_onoma` | Explora (al tocar), pista de Adivina, cartas de Memoria |
| `fruits/` | 12 `<id>-name.mp3` | `fr_<id>_name` | Explora (al tocar), refuerzo al acertar, cartas de Memoria |
| `fruits/` | 12 `find-<id>.mp3` | `fr_<id>_nA` | Pista de «Adivina» de frutas («Encuentra la …») |
| `instructions/` | `welcome` | `in_welcome` | Botón de sonido de la Bienvenida (y sola si ya hubo un gesto) |
| | `select-world` | `in_select-world` | Al entrar en «¿Qué quieres explorar?» |
| | `animals-explore`, `fruits-explore` | `in_<actividad>` | Al empezar Explora |
| | `animals-guess`, `fruits-guess` | `in_<actividad>` | Al empezar Adivina, **antes** de la primera pista |
| | `memory` | `in_memory` | Al empezar Memoria (animales y frutas) |
| | `listen-again` | `in_listen-again` | Tras el **1.er fallo** en Adivina, y se repite la pista |
| | `next-level` | `in_next-level` | Al final de Resultados |
| | `goodbye` | `in_goodbye` | **No se usa todavía** (no hay pantalla de despedida) |
| `feedback/` | `correct` | `fb_correct` | Al acertar en Adivina, antes del refuerzo |
| | `retry` | `fb_retry` | Tras el **2.º fallo** en adelante (y se repite la pista) |
| | `completed` / `great-job` / `excellent` | `fb_…` | Resultados con 1 / 2 / 3 estrellas |
| | `amazing` | `fb_amazing` | Resultados cuando mejoras un mejor resultado anterior |
| | `congratulations` | `fb_congratulations` | Resultados con medalla nueva, y al tocar una medalla en Recompensas |

**Claves y rutas:** las claves siguen siendo estables; `audioUrl` (`src/content/catalog.ts`) las traduce a las rutas de tus archivos. No se renombró ni movió ningún MP3.

## 2. Cambios en el catálogo (consecuencia de lo que grabaste)

- **Frutas: ahora son tus 12** — manzana, plátano, naranja, fresa, **uva**, sandía, pera, piña, mango, **papaya, aguacate, coco**. Se retiraron **limón, cereza y kiwi** (no tienen grabación) y «uvas» pasó a `grape` (singular, como tu archivo). Se añadió el color `brown` (coco).
- **La narración B (con pista) pasa a opcional**: no hay grabaciones de ella; basta la A.
- **Arte provisional de la papaya:** no existe emoji de papaya; se usa 🍈 (provisional).
- `rewards.json` sustituye las felicitaciones inventadas `vo_praise_*` por `feedback` e `instrucciones` con tus archivos. Los textos (`script`) son **hipótesis por el nombre del archivo** (p. ej. `fb_correct` = «¡Correcto!»).
- Animales: siguen sin existir los **15 nombres hablados** (`an_<id>_name`); al acertar suena `fb_correct` y la onomatopeya, y el nombre se omite sin error. `audit:assets`: **56 de 71 grabaciones presentes**, las 15 que faltan son esos nombres.

## 3. Comportamiento nuevo (y decisiones que debes confirmar)

- **Las instrucciones solo suenan si el audio ya está desbloqueado por un gesto** (los navegadores lo exigen): al entrar a una actividad desde un enlace suenan; si abres la URL directa, no (no se crea el `AudioContext` antes de tiempo). En la Bienvenida hay un botón de sonido para escucharla.
- Una instrucción **no bloquea**: si el niño toca una carta/animal, la instrucción se corta; en Adivina, si pide la pista durante la instrucción, no se repite después.
- **Ayuda en Adivina** (GDD §4.2): 1.er fallo → «escucha otra vez» + pista; 2.º fallo en adelante → «inténtalo de nuevo» + pista y brilla la correcta; acierto → «¡correcto!» + refuerzo. Nunca hay sonido de error.
- **Resultados:** estrellas → «increíble» (solo si mejoras algo previo) → «felicidades» (si hay medalla) → «siguiente nivel». Nuevo botón **«Siguiente nivel»** (explora → adivina → memoria → mapa).
- **Precarga por actividad:** cada pantalla de juego precarga solo lo suyo (30 de animales o 24 de frutas + instrucción y feedback).

## 4. Qué se probó

**Unitarias/integración (498 → 519):** rutas de cada clave; precarga por actividad; controladores con voces (instrucción antes de la pista, no se repite si el niño pide la pista, sin gesto no suena, ayuda por fallo, «correcto» antes del refuerzo, sin cues = comportamiento anterior); secuencia de resultados y siguiente nivel; instrucciones de Mundos/Bienvenida; catálogo de 12 frutas.

**E2E con las grabaciones REALES (`fullJourney.spec.ts`)**, sin fixtures: Bienvenida → Mundos → Niveles → **Explora** (instrucción + cada toque) → **Adivina** (instrucción → pista → fallo con «escucha otra vez» → aciertos con «¡correcto!» + refuerzo → 5 preguntas) → **Resultados** (2 estrellas: «buen trabajo» + «siguiente nivel») → **Siguiente nivel = Memoria** (instrucción + partida completa) → Resultados → mapa → estrellas guardadas. Se hace para **animales y para frutas**. Cada sonido se identifica comparando su **envolvente** con la del MP3 real que debería sonar (distancia < 0,12, mínima entre archivos distintos 0,20), y se verifica que todo lo que suena es un archivo real, sin osciladores, sin voz del navegador, sin errores de consola ni peticiones de audio fallidas.

## 5. Limitaciones

1. **Textos por verificar** de las 17 instrucciones/feedback y de las 12 narraciones «Encuentra…» (solo conozco los nombres de archivo). Si algún archivo dice otra cosa, basta cambiar el mapa en `src/content/rewards.ts`.
2. Duraciones: instrucciones y feedback duran 2–5,5 s (bienvenida 5,5 s; felicidades 4,6 s) y los nombres de fruta 1,9 s; con varias voces encadenadas (instrucción + «correcto» + refuerzo) una pregunta de Adivina tarda ~8 s. Si resulta largo para 5 años, conviene recortar o no encadenar.
3. Faltan los 15 nombres hablados de animales y `goodbye` no tiene uso.
4. Solo Chromium; falta validar en iPad/Safari y Android.
