# ASSET-MANIFEST — Pequeños Exploradores

> Versión 0.1 · 2026-11-26. Inventario, convenciones, especificaciones técnicas y guion de grabación. Alimenta el catálogo descrito en [DATA-MODEL §2](DATA-MODEL.md#2-catálogo-estático).

## 1. Presupuestos

| Concepto | Límite |
|----------|--------|
| Precaché total | ≤ 20 MB |
| Audio total v1 | ≤ 8 MB |
| Imágenes total v1 | ≤ 8 MB |
| JS inicial (gzip) | ≤ 400 KB |
| Una onomatopeya | ≤ 2.0 s · ≤ 60 KB por formato |
| Una narración de fruta | ≤ 4.5 s · ≤ 120 KB por formato |
| Una imagen de elemento | ≤ 512 × 512 px · ≤ 60 KB |

## 2. Estructura de carpetas

```
public/assets/
├─ audio/
│  ├─ animals/onomatopoeia/  <id>.mp3            (clave an_<id>_onoma)  ← entregado
│  ├─ animals/               an_<id>_name.mp3     (nombre hablado)       ← PENDIENTE
│  ├─ fruits/    <id>-name.mp3  find-<id>.mp3      (claves fr_<id>_name / fr_<id>_nA) ← entregado
│  ├─ feedback/  amazing · completed · congratulations · correct · excellent · great-job · retry  (fb_<nombre>) ← entregado
│  ├─ instructions/ animals-explore · animals-guess · fruits-explore · fruits-guess · memory · listen-again
│  │             · next-level · select-world · welcome · goodbye  (in_<nombre>) ← entregado
│  ├─ sfx/       sfx_<nombre>.*
│  └─ music/     mu_<nombre>.*
├─ img/
│  ├─ atlas/     farm.{webp,png,json} · orchard.* · ui.* · rewards.*
│  ├─ bg/        bg_farm · bg_orchard · bg_map (WebP, 1280×720 + @2x opcional)
│  └─ characters/pipa.*
├─ icons/        icon-192 · icon-512 · icon-maskable-512 · apple-touch-180
└─ fonts/        (OFL, autoalojadas, subconjunto latino)
source-assets/   (fuera de public: SVG/PSD/WAV originales, no se despliegan)
```

## 3. Convenciones de nombre

- Minúsculas, `snake_case`, sin acentos ni espacios. IDs de elementos en inglés (`cow`, `apple`) para estabilidad; el nombre hablado va en español.
- Prefijos: `an_` animal · `fr_` fruta · `vo_` voz general · `sfx_` efecto · `mu_` música · `st_` pegatina.
- El nombre del archivo = clave de audio en el catálogo (sin extensión). El build comprueba que existan ambos formatos.

## 4. Especificaciones técnicas

### 4.1 Audio
| Parámetro | Valor |
|-----------|-------|
| Master | WAV 48 kHz / 24 bit (en `source-assets`) |
| Entrega voz | **MP3** mono 44,1 kHz 96 kbps CBR (ADR-016; sustituye a M4A+OGG). El estado de las grabaciones está en [MISSING-ASSETS](MISSING-ASSETS.md) |
| Entrega música | M4A AAC 128 kbps estéreo + OGG, bucle sin clic |
| Sonoridad | −16 LUFS integrados (voz), pico real ≤ −1 dBTP |
| Música | −24 LUFS (más baja que la voz) |
| Recorte | Silencio inicial ≤ 50 ms; cola con fundido de 30 ms |
| Ruido de fondo | Grabación en espacio tratado; sin respiraciones audibles ni ruido de sala |
| Verificación | Script `check-loudness` en CI sobre masters y entregables |

### 4.2 Imagen
| Parámetro | Valor |
|-----------|-------|
| Fuente | SVG/vectorial (en `source-assets`) |
| Entrega | Atlas WebP + PNG de respaldo (Phaser), resolución 2× para tarjetas (512 px) |
| Fondo | Transparencia en sprites; fondos opacos en WebP calidad 80 |
| Silueta | Cada elemento reconocible en silueta (prueba en negro sólido) |
| Daltonismo | Revisado en simulación deuteranopía/protanopía/tritanopía |

### 4.3 Iconos PWA
192, 512, *maskable* 512 (zona segura 80 %), Apple touch 180. Sin texto, sin marcas de terceros.

## 5. Catálogo v1.0

### 5.1 Animales (10)

| Orden | ID | Nombre | Onomatopeya (grabación) | `soundFamily` | Zona |
|------:|----|--------|-------------------------|---------------|------|
| 1 | `dog` | Perro | «¡Guau guau!» | `bark` | Granja |
| 2 | `cat` | Gato | «¡Miau!» | `high` | Granja |
| 3 | `cow` | Vaca | «¡Muuu!» | `low` | Granja |
| 4 | `duck` | Pato | «¡Cuac cuac!» | `quack` | Granja |
| 5 | `sheep` | Oveja | «¡Beee!» | `bleat` | Granja |
| 6 | `pig` | Cerdo | «¡Oink oink!» | `grunt` | Granja |
| 7 | `horse` | Caballo | «¡Iiiijiii!» | `neigh` | Granja |
| 8 | `rooster` | Gallo | «¡Quiquiriquí!» | `crow` | Granja |
| 9 | `donkey` | Burro | «¡Iáaa, iáaa!» | `bray` | Granja |
| 10 | `frog` | Rana | «¡Croac croac!» | `croak` | Granja |
| 11 | `lion` | León | «¡Roaaar!» | `roar` | Selva |
| 12 | `hen` | Gallina | «¡Coc coc coc!» | `cluck` | Granja |
| 13 | `wolf` | Lobo | «¡Auuu!» | `howl` | Bosque |
| 14 | `bee` | Abeja | «¡Bzzz!» | `buzz` | Granja |
| 15 | `chick` | Pollito | «¡Pío pío!» | `chirp` | Granja |

*Actualización: las grabaciones entregadas incluyen gallina y lobo (no elefante ni mono), así que el catálogo usa esos 15. **Ruta de las onomatopeyas:** `public/assets/audio/animals/onomatopoeia/<id>.mp3` (la clave sigue siendo `an_<id>_onoma`). Del 11 al 15: añadidos al pedirse un catálogo de 15 animales para «Conoce a los animales» y «¿Quién hace ese sonido?». Son **decisión de contenido pendiente de aprobación** (GDD/REQUIREMENTS decían 10); sus grabaciones también faltan.*

*Candidatos v1.1:* búho, serpiente.

Archivos por animal: `an_<id>_onoma.{m4a,ogg}` + `an_<id>_name.{m4a,ogg}` («La vaca»). Imagen: `animals/<id>` en atlas `farm`.

### 5.2 Frutas (12)

| Orden | ID | Nombre | Color | Forma | Nombre hablado | Narración A («Encuentra la …») |
|------:|----|--------|-------|-------|----------------|-------------------------------|
| 1 | `apple` | Manzana | red | round | `fruits/apple-name.mp3` | `fruits/find-apple.mp3` |
| 2 | `banana` | Plátano | yellow | long | `fruits/banana-name.mp3` | `fruits/find-banana.mp3` |
| 3 | `orange` | Naranja | orange | round | `fruits/orange-name.mp3` | `fruits/find-orange.mp3` |
| 4 | `strawberry` | Fresa | red | heart | `fruits/strawberry-name.mp3` | `fruits/find-strawberry.mp3` |
| 5 | `grape` | Uva | purple | cluster | `fruits/grape-name.mp3` | `fruits/find-grape.mp3` |
| 6 | `watermelon` | Sandía | green | halfmoon | `fruits/watermelon-name.mp3` | `fruits/find-watermelon.mp3` |
| 7 | `pear` | Pera | green | pear | `fruits/pear-name.mp3` | `fruits/find-pear.mp3` |
| 8 | `pineapple` | Piña | yellow | oval | `fruits/pineapple-name.mp3` | `fruits/find-pineapple.mp3` |
| 9 | `mango` | Mango | orange | oval | `fruits/mango-name.mp3` | `fruits/find-mango.mp3` |
| 10 | `papaya` | Papaya | orange | oval | `fruits/papaya-name.mp3` | `fruits/find-papaya.mp3` |
| 11 | `avocado` | Aguacate | green | pear | `fruits/avocado-name.mp3` | `fruits/find-avocado.mp3` |
| 12 | `coconut` | Coco | brown | round | `fruits/coconut-name.mp3` | `fruits/find-coconut.mp3` |

*Las 12 frutas son las de las grabaciones entregadas (2026-11-29). **No hay** grabaciones de limón, cereza ni kiwi (se retiraron del catálogo) ni narración B (con pista): la B pasa a opcional.* Archivos por fruta: `fr_<id>_name` → `fruits/<id>-name.mp3` y `fr_<id>_nA` → `fruits/find-<id>.mp3` («Encuentra la …», texto por verificar). Al acertar suena `fb_correct` y el nombre de la fruta.


> Nota: dos frutas pueden compartir color o forma (p. ej. plátano y limón: amarillo). Las pistas de narración deben distinguir **dentro del conjunto desbloqueado**; la lógica de distractores (DATA-MODEL §6.3) evita mezclarlas cuando hay alternativas.

## 6. Guion de voz

Una sola voz cálida, adulta, español neutro, ritmo pausado. Se graban **variantes** para evitar repetición.

### 6.1 Frases generales

| Clave | Texto |
|-------|-------|
| `vo_greeting_01` | «¡Hola, explorador! ¡Vamos a descubrir cosas!» |
| `vo_map_01` | «¿A dónde vamos hoy?» |
| `vo_round_start_01…03` | «¡Vamos a explorar!» / «¡Empezamos!» / «¡Qué emoción!» |
| `vo_praise_01…06` | «¡Muy bien!» / «¡Lo lograste!» / «¡Eso es!» / «¡Genial!» / «¡Perfecto!» / «¡Qué bien lo haces!» |

> **Felicitaciones usadas por la pantalla de resultados** (declaradas en `content/es/rewards.json`, MP3 en `public/assets/audio/voice/`): 1 estrella → `vo_praise_02` «¡Lo lograste!»; 2 → `vo_praise_01` «¡Muy bien!»; 3 → `vo_praise_05` «¡Perfecto!»; medalla nueva (o al tocarla en Recompensas) → `vo_praise_04` «¡Genial!». Solo se reutilizan frases ya aprobadas. Las otras dos (`03`, `06`) no se usan todavía y no se piden.
| `vo_encourage_01…04` | «¡Casi! Escucha otra vez.» / «¡Inténtalo de nuevo!» / «¡Tú puedes!» / «Mira con calma.» |
| `vo_hint_01…02` | «¡Mira cómo brilla!» / «¡Aquí está!» |
| `vo_replay_hint_01` | «Toca la oreja para escuchar otra vez.» (solo primera ronda) |
| `vo_round_end_01…03` | «¡Qué gran exploración!» / «¡Terminaste la ronda!» / «¡Has ganado una pegatina!» |
| `vo_rest_01` | «¡A descansar un ratito!» |
| `vo_new_item_01` | «¡Mira, un amigo nuevo!» (animales) / «¡Mira, una fruta nueva!» (frutas) |

### 6.2 Por elemento
- **Animal:** `an_<id>_onoma` (solo el sonido) y `an_<id>_name` («La vaca.»). Refuerzo: name + onoma.
- **Fruta:** `fr_<id>_name`, `fr_<id>_nA`, `fr_<id>_nB` según la tabla 5.2. Frase de refuerzo opcional por fruta («Es roja y crujiente») → `fr_<id>_fact` (C, v1.1).

### 6.3 Reglas de grabación
- Frases ≤ 7 palabras; vocabulario de 5 años; sin ironía ni negaciones.
- Género: evitar marcar género del niño (usar «explorador» como genérico solo en la bienvenida o grabar variante inclusiva «exploradores»; decisión abierta en ROADMAP).
- Onomatopeyas con interpretación expresiva pero **inteligible**; una toma limpia, sin solapar.
- Cada toma se escucha en altavoz de tablet antes de aprobarse (no solo con auriculares).

## 7. Efectos y música

| ID | Descripción | Duración |
|----|-------------|----------|
| `sfx_tap` | Pulsación suave | < 150 ms |
| `sfx_pop` | Tarjeta que aparece | < 200 ms |
| `sfx_wobble` | Balanceo neutro (no negativo) | < 300 ms |
| `sfx_success` | Campanilla alegre | ≤ 1 s |
| `sfx_sticker` | Pegatina | ≤ 1.2 s |
| `sfx_whoosh` | Transición | < 400 ms |
| `mu_map_loop` | Música de mapa, bucle suave | 60–90 s |
| `mu_farm_loop`, `mu_orchard_loop` | Ambiente de zona (opcional, muy baja) | 60–90 s |

Sin sonidos de «error», alarma o zumbido. Todos bajo −1 dBTP.

## 8. Pegatinas (v1: 40)

Álbum de 40 pegatinas: 30 *common* (por ronda, temáticas: sol, nube, hoja, estrella, mochila, lupa…) + 10 *special* (una por elemento al llegar a `box 3` cada vez por primera vez: animal/fruta). IDs `st_001…st_040`, 256 × 256 px en atlas `rewards`.

## 9. Licencias y procedencia

| Regla | Detalle |
|-------|---------|
| Voz y onomatopeyas | Grabadas por locutor/a con **cesión de derechos escrita** para uso en app, sin límite de tiempo. No se usa voz de niños identificables. |
| Música/efectos | Creación propia o CC0 / licencia comercial permisiva; sin *Share-Alike* ni atribuciones que obliguen a enlaces salientes. |
| Arte | Creación propia o con licencia comercial documentada. |
| Fuentes | Licencia OFL autoalojada. |
| Registro | Archivo `source-assets/LICENSES.csv`: `archivo, autor, licencia, URL de origen, fecha, notas`. CI falla si un asset no figura. |

## 10. Esquema del manifiesto de assets (para el build)

`content/asset-manifest.json` generado por `scripts/audit-assets`:

```json
{ "audio": [ { "key": "an_cow_onoma", "files": ["audio/animals/an_cow_onoma.m4a","audio/animals/an_cow_onoma.ogg"],
               "durationMs": 1400, "bytes": [31200, 28900], "lufs": -16.1, "truePeak": -1.4 } ],
  "images": [ { "key": "animals/cow", "atlas": "farm", "w": 512, "h": 512 } ],
  "totals": { "audioBytes": 0, "imageBytes": 0, "precacheBytes": 0 } }
```

CI verifica: ambos formatos presentes, límites de duración/peso/sonoridad, claves referenciadas por el catálogo, licencia registrada y presupuesto total.

## 11. Checklist de entrega de un nuevo elemento

- [ ] Imagen SVG fuente + frame en atlas, silueta legible.
- [ ] Audio(s) grabados, normalizados, ambos formatos, escuchados en tablet.
- [ ] Entrada en `content/es/*.json` con `introOrder` correcto.
- [ ] Licencia registrada en `LICENSES.csv`.
- [ ] `validate-content` y `audit-assets` en verde.
- [ ] Revisión de daltonismo (frutas) y de familia sonora (animales).
