# UX-UI — Pequeños Exploradores

> Versión 0.1 · 2026-11-26. Guía de experiencia e interfaz para niños de 5 años y para adultos cuidadores.

## 1. Principios de UX infantil

| # | Principio | Aplicación |
|---|-----------|-----------|
| 1 | **Pre-lectura** | Iconos, voz y animación comunican todo; el texto solo en zona de adultos. |
| 2 | **Un objetivo por pantalla** | Cada pantalla infantil pide una sola acción. |
| 3 | **Tocar es suficiente** | Solo *tap*. Sin arrastrar, pellizcar, mantener ni deslizar. |
| 4 | **Errores perdonados** | Tocar mal nunca castiga ni reinicia. Se guía con ayudas suaves. |
| 5 | **Feedback inmediato y multisensorial** | Visual (≤ 100 ms) + audio + movimiento. |
| 6 | **Previsibilidad** | Misma ubicación para repetir, casa y tarjetas en todas las rondas. |
| 7 | **Sin presión** | Sin temporizadores visibles, sin cuentas atrás, sin urgencia. |
| 8 | **Salida segura** | El niño no puede salir de la app ni abrir enlaces; el adulto accede a ajustes con una puerta. |

## 2. Navegación

> Alineada con las **vistas de referencia** ([§13](#13-vistas-de-referencia-docsvistas)). Donde difiera de los wireframes del §3, mandan las vistas.

```mermaid
flowchart TD
    W["01 Bienvenida · JUGAR"] --> WS["02 Selección de mundo"]
    W -. engranaje .-> CFG["10 Configuración (modal)"]
    WS --> LA["03 Actividades · Animales"]
    WS --> LF["03 Actividades · Frutas"]
    WS -. Mis recompensas .-> RW["Recompensas"]
    LA --> A1["04 Explora animales"]
    LA --> A2["05 Adivina el sonido"]
    LA --> A3["08 Memoria"]
    LF --> F1["06 Explora frutas"]
    LF --> F2["07 Dónde está la fruta"]
    LF --> A3
    A2 --> R["09 Resultados"]
    F2 --> R
    A3 --> R
    A1 -. al terminar .-> R
    R -- Volver a jugar --> LA
    R -- Ir al inicio --> W
    R -. 3 rondas seguidas .-> D[Descanso]
    D --> WS
    A1 & A2 & A3 & F1 & F2 -- ‹ atrás --> WS
    CFG -- Cerrar --> W
```

Pantallas y rutas lógicas (`Ruta` indicada en cada vista): `/` · `/worlds` · `/worlds/animals` · `/worlds/fruits` · `/play/animals-explore` · `/play/animals-guess` · `/play/fruits-explore` · `/play/fruits-guess` · `/play/memory` · `/results`. Son identificadores de pantalla; si se implementan como estado (`ui.screen`) o como *hash router* se decide en F0 (afecta a ADR-008).

## 3. Wireframes (landscape 16:9)

> Wireframes **iniciales de la fase de planificación**; las maquetas definitivas están en `docs/vistas/` y prevalecen ([§13](#13-vistas-de-referencia-docsvistas)).

### 3.1 Mapa
```
┌──────────────────────────────────────────────────────────────┐
│ ⚙(pequeño, esquina)                          📒 Cuaderno      │
│                                                              │
│        ┌───────────────┐        ┌───────────────┐            │
│        │  🐄  GRANJA   │        │  🍎  HUERTO   │            │
│        │   (ilustr.)   │        │   (ilustr.)   │            │
│        └───────────────┘        └───────────────┘            │
│   Pipa 🦜 («¿A dónde vamos?»)                                │
└──────────────────────────────────────────────────────────────┘
```

### 3.2 Reto de animales
```
┌──────────────────────────────────────────────────────────────┐
│ 🏠                                              👂 (repetir)  │
│                                                              │
│    ┌─────────┐    ┌─────────┐    ┌─────────┐                 │
│    │  🐄     │    │  🐕     │    │  🐓     │   (3 tarjetas)  │
│    └─────────┘    └─────────┘    └─────────┘                 │
│                                                              │
│  ● ● ○ ○ ○  (progreso: 5 puntos)                 Pipa 🦜     │
└──────────────────────────────────────────────────────────────┘
```

### 3.3 Reto de frutas
Igual que 3.2, con fondo de puesto de mercado, botón **🔊 repetir narración** en lugar de la oreja y cesta en la parte inferior donde «aterriza» la fruta acertada.

### 3.4 Zona de adultos
Pantalla de estilo normal (no infantil): lista de ajustes con texto, controles accesibles con teclado, botón «Cerrar» visible. Secciones: Sonido · Movimiento · Descansos · Progreso · Datos (exportar/importar/borrar) · Aplicación (instalar/actualizar) · Privacidad.

## 4. Medidas y ergonomía táctil

| Elemento | Mínimo | Recomendado |
|----------|--------|-------------|
| Tarjetas de respuesta | 160 × 160 px | 220 × 220 px |
| Botones de acción (repetir, casa, cuaderno) | 96 × 96 px | 120 × 120 px |
| Separación entre objetivos | 24 px | 40 px |
| Engranaje de adultos | 56 px (adrede pequeño y en la esquina) | — |
| Margen de seguridad en bordes | 32 px + *safe-area* | — |

Medidas en resolución lógica 1280×720 escalada con `FIT`. Las dimensiones mínimas se verifican tras el escalado en el dispositivo más pequeño soportado (móvil horizontal de ~ 360 px de alto → las tarjetas se reducen a 3 por fila máximo y se prueban en playtest).

**Anti-toques accidentales**
- Un solo puntero activo; se ignoran toques adicionales.
- Bloqueo de 400 ms tras cada toque válido.
- `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none`, desactivar menú contextual, `overscroll-behavior: none`, sin zoom por doble toque.
- El borde de pantalla (16 px) no es interactivo, para evitar gestos del sistema.

## 5. Identidad visual

### 5.1 Paleta oficial (tokens) — **fuente de verdad**

> Aprobada por el equipo de diseño; **sustituye** a cualquier paleta anterior. Se define una sola vez en `tokens.ts` (ver [ARCHITECTURE §9](ARCHITECTURE.md)) y la consumen Tailwind y Phaser. No se usan colores fuera de esta paleta y sus tintes.

| Token | Hex | Rol | Dónde se usa |
|-------|-----|-----|--------------|
| `nature` | `#65B741` | **Naturaleza** | Botón «Jugar», mundo/actividad Explora, progreso, interruptores activos, fondo de la pantalla de resultados |
| `joy` | `#FFD166` | **Alegría** | Botón «Premios», marco del título, estrellas, acentos y brillo de ayuda |
| `sound` | `#4DB7E5` | **Sonidos** | Todo lo que reproduce audio: botón de escuchar/repetir, «Escuchar pista», actividad Adivina, mundo Animales |
| `fruit` | `#FF9864` | **Frutas** | Mundo Frutas, tarjetas y rótulos del Huerto |
| `reward` | `#A78BFA` | **Premios** | Memoria (reverso de cartas), actividad Memoria, confeti, recompensas |

**Semántica de color (regla fija):** azul = escuchar; verde = avanzar/jugar; amarillo = premio/celebración; naranja = frutas; violeta = memoria/recompensas. El niño aprende a asociar color con función, por lo que **no se reutiliza un color para otro rol**.

**Tintes de fondo por zona** (derivados de la paleta, versión clara al ~15–20 %): menta (`nature`) para mundos, resultados y configuración; crema (`joy`) para Adivina y Frutas; lavanda (`reward`) para Memoria. Tarjetas siempre blancas con borde del tinte de su zona. Los hex exactos de los tintes y de los textos oscuros se toman de las vistas (aprox.) y se confirman al crear `tokens.ts`.

**Texto sobre color:** títulos y rótulos usan la versión **oscura** del color de la zona (verde oscuro, marrón, violeta oscuro, como en las vistas). 

> ⚠️ **Contraste:** el texto blanco sobre `nature` (≈ 2.5 : 1) y sobre `sound` (≈ 2.3 : 1), tal como aparece en las vistas 01, 07 y 09, **no alcanza** 3 : 1 (mínimo para texto grande, WCAG 2.2 AA). Decisión pendiente en F0: (a) oscurecer esos fondos solo cuando llevan texto, o (b) usar texto oscuro (`ink`) o contorno en el texto. Los botones infantiles deben seguir entendiéndose por icono + voz aunque el texto no se lea.

Reglas generales: contorno/borde visible en tarjetas; contraste tarjeta/fondo ≥ 3 : 1; nunca informar solo por color.

### 5.2 Tipografía — **fuente de verdad**
- **Titulares y botones:** **Nunito ExtraBold** (primaria) con **Fredoka** como alternativa/acento lúdico para el título del juego y rótulos grandes. Decisión final de cuál lleva cada rol en F0 con una prueba de legibilidad en tablet; **no mezclar más de dos familias**.
- **Textos secundarios (subtítulos, ayudas para adultos):** Nunito en peso Regular/SemiBold.
- Ambas son OFL y se **autoalojan** (subconjunto latino con acentos y `ñ`, `¿`, `¡`); prohibido Google Fonts por CDN (CON-05).
- Tamaños: títulos de pantalla ≥ 40 px lógicos, rótulos de tarjeta ≥ 28 px, botones ≥ 32 px; zona de adultos base 18 px y escalable.
- El texto es **apoyo visual y siempre va acompañado de voz**; ninguna acción depende de leerlo (BR-07).

### 5.3 Iconografía
Iconos grandes, rellenos, un solo concepto: 👂 repetir, 🔊 narración, 🏠 casa, 📒 cuaderno, ⚙ ajustes. Siempre con animación de «pulsable» (latido sutil) en reposo, salvo *reducir movimiento*.

## 6. Movimiento y tiempos

| Evento | Animación | Duración |
|--------|-----------|----------|
| Aparición de tarjetas | Escalado con rebote suave, escalonado 80 ms | 300 ms |
| Pulsación | Escala 0.95 → 1.05 → 1 | 180 ms |
| Fallo | Balanceo ±6° (sin sonido de error) | 400 ms |
| Ayuda | Brillo y latido en la tarjeta correcta | continuo hasta tocar |
| Acierto | Salto + partículas suaves (≤ 40) | 800 ms |
| Transición de pantalla | Fundido | 250 ms |

*Reducir movimiento*: sustituye saltos/rebotes por fundido y cambio de brillo; sin partículas.

## 7. Audio UX

- **Voz de Pipa:** única, cálida, ritmo lento (~ 2 sílabas/s), pausas claras.
- **Onomatopeya:** grabada, 1–2 s, sin música debajo.
- **Efectos:** suaves, nunca estridentes; sin sonido de «error» (solo un «pop» neutro opcional).
- **Volumen:** valores por defecto seguros (voz 80 %, efectos 60 %, música 30 %); picos ≤ −1 dBTP, sonoridad ≈ −16 LUFS.
- **Pistas visuales de audio:** el botón de repetir se ilumina mientras suena la voz.

## 8. Onboarding y primera experiencia

1. Pantalla «Toca para empezar» con botón gigante y animación de altavoz.
2. Pipa saluda («¡Hola, explorador!») y señala el mapa.
3. Primera ronda con 3 tarjetas, ayudas más generosas (la ayuda de 2.º fallo aparece al 1.º).
4. Sin tutoriales de texto ni pop-ups.

## 9. Estados de la interfaz

| Estado | Comportamiento |
|--------|----------------|
| Carga | Cesta que se llena + Pipa; sin porcentajes. |
| Sin audio (silencio de hardware) | Los iconos pulsan; el adulto ve aviso en ajustes. Los retos siguen siendo jugables por pista visual. |
| Offline | Sin cambios visibles (todo funciona). |
| Error | Pantalla amable con botón casa; sin códigos ni texto técnico para el niño. |
| Actualización disponible | Solo visible en zona de adultos. |
| Pausa/segundo plano | Audio se detiene al ocultar la app; al volver, se reanuda el reto repitiendo el prompt. |

## 10. Puerta para adultos

- Gesto: mantener pulsadas **dos esquinas opuestas** durante 3 s *y* resolver una suma de dos números (p. ej. `7 + 8`) mostrada en texto con teclado numérico.
- Cambia cada vez; 3 fallos bloquean 30 s.
- Objetivo: que un niño de 5 años no pase (criterio 0/10 en playtest) sin frustrar a un adulto.
- No se usa para comprar ni para salir de la app: solo ajustes y datos.

## 11. Accesibilidad

| Área | Medida |
|------|--------|
| Visual | Daltonismo: silueta + color; contraste AA en UI adulta. |
| Auditiva | Cada reto tiene pista visual alternativa en la ayuda (la tarjeta correcta brilla); el adulto puede activar subtítulos de apoyo (texto breve del audio) en el modo «acompañado». |
| Motriz | Objetivos grandes, tolerancia a toques imprecisos, sin gestos complejos. |
| Cognitiva | Una acción por pantalla, repetición ilimitada, ritmo propio. |
| Sensorial | Sin parpadeos, *reducir movimiento*, volumen controlado. |
| Adultos | Zona de adultos con semántica ARIA, foco visible, navegación por teclado. |

## 12. Criterios de aceptación UX

| ID | Criterio |
|----|----------|
| UX-01 | ≥ 90 % de niños en playtest identifican el botón «repetir» sin explicación en 3 rondas. |
| UX-02 | 0/10 niños acceden a la zona de adultos. |
| UX-03 | Ningún niño toca por accidente «casa» más de 1 vez por sesión en promedio. |
| UX-04 | Todas las pantallas infantiles son comprensibles con el sonido apagado salvo el estímulo auditivo (la ayuda visual lo suple). |
| UX-05 | Tarjetas ≥ 160 px y botones ≥ 96 px en el dispositivo mínimo. |
| UX-06 | Ninguna pantalla infantil contiene texto necesario para progresar. |

## 13. Vistas de referencia (`docs/vistas/`)

> Diez maquetas aprobadas. **Son la referencia visual obligatoria** junto con la paleta (§5.1) y la tipografía (§5.2). Toda pantalla nueva o cambio visual debe consultarlas primero. Las ilustraciones de las maquetas son **emojis provisionales**; en producción se sustituyen por sprites originales coherentes entre todas las pantallas (los emojis de sistema no se pueden distribuir: licencia y aspecto distinto por plataforma).

| # | Archivo | Ruta · Componente/Escena | Comportamiento clave |
|---|---------|--------------------------|----------------------|
| 01 | `Vista 01 — Pantalla de bienvenida.png` | `/` · `WelcomeScreen` | Título en cartel, guía (loro) y animales/frutas decorativos, botón **JUGAR** grande verde, engranaje arriba a la derecha. Al pulsar JUGAR se desbloquea el audio y suena el saludo. |
| 02 | `Vista 02 — Selección del mundo.png` | `/worlds` · `WorldSelectionScreen` | «¿Qué quieres explorar?»: dos tarjetas grandes **Los animales** (azul) y **Las frutas** (naranja). Enlace «Mis recompensas». Dos mundos **independientes**, cada uno con su progreso y actividades. |
| 03 | `Vista 03 — Selección de actividades.png` | `/worlds/animals` · `LevelSelectionScreen` | Camino de 3 nodos: **Nivel 1 Explora**, **Nivel 2 Adivina**, **Nivel 3 Memoria**, con estrellas (0–3). **Ningún nivel se bloquea**: el niño elige libremente sin frustrarse. |
| 04 | `Vista 04 — Exploración de animales.png` | `/play/animals-explore` · `AnimalsExploreScene` | Cuadrícula 3×2 de animales con nombre y botón de sonido. Tocar el animal o su botón reproduce **al instante** la onomatopeya y lanza una animación. Paginación por puntos. |
| 05 | `Vista 05 — Adivina el sonido.png` | `/play/animals-guess` · `AnimalsGuessScene` | **Pantalla más importante.** «¿Quién hace ese sonido?», botón grande de sonido, 3 tarjetas **sin nombre ni onomatopeya visibles**; barra de progreso y contador ★ 2/5. |
| 06 | `Vista 06 — Exploración de frutas.png` | `/play/fruits-explore` · `FruitsExploreScene` | Igual que 04 con frutas; tocar reproduce el **nombre** de la fruta. |
| 07 | `Vista 07 — Escucha y encuentra la fruta.png` | `/play/fruits-guess` · `FruitsGuessScene` | «¿Dónde está la fruta?», guía (loro), botón **Escuchar pista**, 3 frutas. Narración tipo «Encuentra la manzana» / «¿Dónde está el mango?». |
| 08 | `Vista 08 — Juego de memoria.png` | `/play/memory` · `MemoryScene` | Parejas con reverso violeta «?», «Parejas encontradas: 1 de 4». Al voltear un animal suena su onomatopeya; al voltear una fruta, su nombre. |
| 09 | `Vista 09 — Recompensas y finalización.png` | `/results` · `ResultsScreen` | «¡Lo lograste!», trofeo, 3 estrellas, «¡Eres un gran explorador!», confeti; botones **Volver a jugar** e **Ir al inicio**. |
| 10 | `Vista 10 — Configuración.png` | — · `SettingsModal` | Modal para el adulto: interruptores **Sonidos de animales**, **Narraciones**, **Música ambiental**; deslizador **Volumen**; **Reiniciar progreso** y **Cerrar**. |

### 13.1 Patrones comunes extraídos de las vistas
- **Atrás:** círculo blanco con «‹» arriba a la izquierda en todas las pantallas (04–08 como icono; 02 como círculo).
- **Titular centrado** en la parte superior + subtítulo corto (voz equivalente).
- **Tarjetas:** blancas, esquinas muy redondeadas, borde del tinte de la zona; contenido centrado.
- **Botón de sonido:** círculo `sound` con altavoz; siempre el mismo icono y color.
- **Progreso:** barra (`nature`) + ★ n/5 en Adivina; puntos de paginación en Explora.
- **Fondo por zona:** menta (mundos/resultados/ajustes), crema (Adivina y Frutas), lavanda (Memoria).
- **Botones primarios:** píldora grande con icono + texto, sombra inferior tipo «botón físico».
- **Navegación sin salida:** nunca hay callejones; siempre se puede volver atrás o ir al inicio.

### 13.2 Decisiones de las vistas que **modifican o amplían** otros documentos
Estas diferencias entre las vistas y la documentación inicial deben resolverse **actualizando los documentos** (no ignorando las vistas). Quedan registradas aquí hasta que se propaguen.

| # | Las vistas indican | Documentación actual | Impacto / acción propuesta |
|---|--------------------|----------------------|---------------------------|
| C1 | Tres actividades por mundo: **Explora**, **Adivina**, **Memoria**, libres y con estrellas. | GDD solo define «Escucha y encuentra» por modo; memoria era idea de v2. | Añadir **Explora** (sin reto, exploración libre) y **Memoria** al alcance de v1. Actualizar GDD §4–§6, REQUIREMENTS (nuevos RF), ROADMAP (F2–F4) y TEST-PLAN. |
| C2 | «Nivel 1/2/3» = **tipo de actividad**, nunca bloqueado. | «Nivel 1/2» = dificultad (3 vs 4 opciones) y desbloqueo por rondas. | Renombrar la dificultad interna a **«dificultad»** (3→4 opciones) para no confundir con «nivel» de la UI. Revisar DATA-MODEL `modes.level`. |
| C3 | **Estrellas** (0–3) por actividad y en resultados; trofeo. | Pegatinas y cuaderno de campo; sin estrellas. | Definir regla de estrellas (p. ej. por aciertos a la primera) y si las pegatinas se mantienen. «Mis recompensas» sustituye al «Cuaderno». Actualizar DATA-MODEL (`stars` por actividad) y GDD §7. **Sin pérdida de estrellas jamás.** |
| C4 | Guía = **loro** (🦜). | Pipa la **tucana**. | Cambiar a loro (nombre pendiente, D1 del ROADMAP). Afecta GDD §2 y ASSET-MANIFEST. |
| C5 | Hay **texto visible** (títulos, nombres bajo cada tarjeta, subtítulos). | BR-07 / UX-06: ninguna pantalla requiere leer. | Compatible si el texto es **apoyo y va con voz**; reformular BR-07 como «ninguna acción *depende* de leer». En **Adivina el sonido (05) no se muestra nombre** (se mantiene). |
| C6 | Rutas por pantalla (`/worlds`, `/play/...`). | ADR-008: sin router. | **Resuelto:** React Router con `createHashRouter` (ARCHITECTURE ADR-011). |
| C7 | Ajustes con **3 interruptores + 1 volumen** y «Reiniciar progreso». | 3 volúmenes + recordatorio de descanso, exportar/importar, puerta de adultos. | Mantener los controles de las vistas en v1; el resto (descansos, exportar/importar, progreso) como **secciones adicionales** del modal. **Reiniciar progreso** exige puerta de adultos + confirmación (RF-046). Actualizar DATA-MODEL `settings` (`animalSounds`, `narration`, `music` booleanos + `masterVolume`). |
| C8 | Engranaje **visible y grande** en la bienvenida. | Engranaje discreto (56 px). | Puede mantenerse visible, pero **el modal no se abre sin la puerta de adultos** (RF-040) para evitar que un niño reinicie el progreso. |
| C9 | Pantalla de **resultados** con «Volver a jugar» / «Ir al inicio». | «Recompensa» → mapa. | Adoptar la de las vistas. El descanso (§2) sigue siendo opcional. |
| C10 | Mundo **Animales** muestra Perro, Gato, Vaca, Cerdo, Pato, Oveja; **Frutas** incluye **Mango**. | Catálogo v1 con otro orden de animales y sin mango (mango en v1.1). | Alinear orden de introducción y catálogo con las vistas (subir mango a v1 o sustituirlo en la maqueta). |
| C11 | Memoria muestra **perro y manzanas** mezclados. | Sin diseño de memoria. | Definir si Memoria es por mundo (solo animales / solo frutas) o mixta; la maqueta parece provisional. Pendiente de decisión. |
| C12 | Texto blanco sobre `nature` y `sound`. | Contraste AA exigido. | **Resuelto** con texto `on-*` (§14.2 D1). |

> Mientras C1–C12 estén abiertos, **los demás documentos no son la verdad en esos puntos**: prevalecen las vistas y este documento.

## 14. Sistema de diseño implementado (React + Tailwind)

> Estado: implementado en `src/styles/index.css` (tokens `@theme`), `src/shared/tokens.ts` (espejo para Phaser) y `src/ui/components/`. Informe de verificación: [UI-SYSTEM-REPORT](UI-SYSTEM-REPORT.md).

### 14.1 Tokens
| Familia | Tokens |
|---------|--------|
| Color | Paleta oficial (`nature`, `joy`, `sound`, `fruit`, `reward`, `ink`), cantos `*-edge`, texto sobre color `on-*`, texto de título `deep-*`, tintes (`mint`, `cream`, `lavender`, `sky-tint`, `peach`) |
| Tipografía | `font-display` = Fredoka 600/700 (títulos, botones); `font-sans` = Nunito variable (apoyo). Autoalojadas (`@fontsource*`, subconjunto latino). Escala: `caption 22`, `body 28`, `label 32`, `button 40`, `title 56`, `display 88` (px lógicos) |
| Tamaño táctil | `spacing-touch 112`, `touch-lg 128`, botón `xl` 160, tarjeta 300×200 |
| Espaciado | `gap 24`, `gutter 48` + escala Tailwind |
| Bordes | `border-chunky` (6 px), radios `card 40`, `panel 56`, `pill` |
| Sombras | `shadow-card`, `shadow-panel`; cantos «físicos» de botón (`--edge`) |
| Movimiento | `animate-pulse-soft`, `animate-bob`, `animate-wave` — solo bajo `motion-safe` y con respaldo `prefers-reduced-motion` global |

### 14.2 Decisiones que modifican las maquetas
| # | Maqueta | Implementación | Motivo |
|---|---------|----------------|--------|
| D1 | Texto **blanco** sobre verde/azul | Texto oscuro `on-*` (≥ 4.5:1) | Blanco sobre `nature` ≈ 2,5:1 y sobre `sound` ≈ 2,3:1. **Resuelve C12.** Un test lo comprueba |
| D2 | Botón de sonido pequeño en tarjeta | 96 px lógicos | Mínimo táctil del proyecto |
| D3 | Estrellas llenas/vacías | Vacías = contorno punteado (forma), no solo opacidad | Daltonismo |
| D4 | Interruptores solo por color | Icono ✓/✕ dentro del pulgar | No depender del color |
| D5 | Tarjetas de «adivina» sin etiqueta | `aria-label` neutro «Opción n de N» | No revelar la respuesta a lectores de pantalla |
| D6 | Pantalla «Mis recompensas» sin maqueta | Diseño provisional marcado en pantalla | Pendiente de aprobación (C3) |

### 14.3 Escenario adaptable (ADR-015)
La UI de DOM se maqueta en un **escenario lógico** (`<Stage>`): 1280×720 apaisado o 720×1280 vertical, escalado para encajar. Si el dispositivo es más alargado (19,5:9) o más cuadrado (4:3), el eje sobrante se **amplía hasta un 25 %** para no dejar bandas. **No hay aviso de girar** (sustituye a RF-004 original): el diseño se adapta a ambas orientaciones con la variante `portrait:` de Tailwind. Tamaño físico de los botones grandes (128 lógicos): ≈ 102 px en tablet 1024×768, ≈ 69 px en móvil apaisado (≥ 44 px mínimo habitual; **por debajo de los 96 px de RNF-010 en móviles pequeños**).

### 14.4 Componentes
`Button`/`ButtonLink` · `IconButton`/`IconButtonLink` · `SoundButton` (redondo/píldora, estado «sonando») · `ProgressBar` · `StarRating` · `AnimalCard` · `FruitCard` (sobre `SpeciesCard`) · `PlaceholderArt` · `LevelNode` · `ScreenHeader` · `Toggle` · `Slider` · `Modal` · `Stage` · `Confetti` · iconos SVG propios.

Reglas: nombre accesible obligatorio en botones de icono; sin controles anidados; foco visible con doble anillo (`focus-ring`); nunca informar solo por color.

### 14.5 Pantallas ↔ vistas
| Vista | Pantalla | Ruta |
|-------|----------|------|
| 01 | `WelcomeScreen` | `/` |
| 02 | `WorldSelectionScreen` | `/worlds` |
| 03 | `LevelSelectionScreen` | `/worlds/:world` |
| 04–08 | `GameScreen` (maqueta, sin lógica) | `/play/:activity` |
| 09 | `ResultsScreen` | `/results` |
| — | `RewardsScreen` (provisional) | `/rewards` |
| 10 | `SettingsModal` | engranaje de `/` |
| — | `EngineCheckScreen` (técnica) | `/dev/engine` |

### 14.6 Placeholders
Toda ilustración provisional usa `PlaceholderArt`: lleva `data-placeholder="true"`, es decorativa (`aria-hidden`) y muestra la etiqueta visible **«Provisional»** (se oculta solo con `VITE_HIDE_PLACEHOLDER_TAGS=true`). Los datos de ejemplo (estrellas, progreso 2/5) se rotulan en pantalla. `GameScreen` muestra el banner «MAQUETA · sin lógica de nivel». Los glifos son emojis: **no distribuibles** en producción.

### 14.7 Pendiente
Puerta para adultos antes de abrir `SettingsModal` (RF-040, C8); «Reiniciar progreso» deshabilitado hasta que exista persistencia; hover/ratón sin tratamiento específico; sprites originales; validación en dispositivos táctiles reales.
