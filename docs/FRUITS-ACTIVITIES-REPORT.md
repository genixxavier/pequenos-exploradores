# Informe — FruitsExploreScene y FruitsGuessScene

> Fecha: 2026-11-27 · Alcance: los dos juegos de frutas sobre los motores existentes y un catálogo de 12 frutas. **Sin persistencia, sin memoria, sin backend.**

## 1. Lo más importante

- **Catálogo de 12 frutas.** Había 11; añadí el **kiwi** (verde, arte propio). Es una decisión de contenido **pendiente de tu aprobación** (se anotó en GDD, REQUIREMENTS y ASSET-MANIFEST).
- **Siguen faltando todas las grabaciones reales: 66 MP3** (30 de animales + 36 de frutas: nombre y narraciones A y B de cada una). Sin ellas, nada suena y se declara «Audio faltante»/`missing`; no se sustituye por otro sonido. Las pruebas usan fixtures `FIXTURE_ONLY_*` (54), fuera de `public/` y del build.
- **Las frutas no usan onomatopeyas**, ni grabadas ni inventadas: solo nombres y narraciones habladas.
- Arte provisional (emoji) con la etiqueta «Arte provisional».

## 2. Qué hace cada escena

**Conoce las frutas:** 12 tarjetas (≥ 160 px). Al tocar una suena **su nombre grabado** (`fr_<id>_name`), se anima y muestra el anillo «sonando». Mismos bloqueo de 400 ms, cancelación y aviso de audio faltante que en animales.

**¿Dónde está la fruta?:** partidas de **5 preguntas**. Suena la narración grabada **«Encuentra el mango.»** (`fr_mango_nA`), con **3 alternativas visuales distintas** (frutas de colores distintos, una sola correcta, sin nombre en pantalla), botón de **repetir sin límite**, validación de la respuesta y los mismos feedback y ayudas que en animales: un fallo no avanza ni castiga (se repite la pista); tras 2 fallos brilla la correcta; al acertar, salto + estrellas + progreso y suena el nombre; al final, «¡Lo lograste!» y «Jugar otra vez». Sin temporizadores. Orden de preguntas y posición de la correcta, aleatorios.

## 3. Cómo se evitó duplicar la lógica

Se generalizó lo que era de animales en lugar de copiarlo (ARCHITECTURE §18.1):

| Antes | Ahora |
|-------|-------|
| `domain/animalsGuess.ts` con `soundFamily` | `domain/guess.ts` con `group` (familia sonora o color) |
| Controladores con `Animal[]` | Controladores con `ActivityItem[]` (`game/activities/content.ts`: `animalItems`, `fruitItems`) |
| Escenas de animales | `ExploreScene`/`GuessScene` genéricas + 4 subclases de ~10 líneas |
| `GameScreen` con maquetas DOM de frutas | Misma `PhaserActivity` para los 4 juegos |

Cambios de contrato: `explore:tap` ahora lleva `itemId` (antes `animalId`) y las zonas tocables son `kind: 'item'`.

## 4. Verificación

| Comando | Resultado |
|---------|-----------|
| `typecheck` / `lint` / `format:check` | OK |
| `pnpm test` | **304 pruebas OK** |
| `pnpm test:e2e` | ver §5 |

**Unitarias (nuevas):** catálogo de 12 frutas y guion «Encuentra el …»; adaptadores (frutas sin `onoma`, claves declaradas en el manifiesto); dominio con frutas en 200 semillas (3 colores distintos, una correcta, aleatoriedad); partida siempre terminable.
**Integración (nueva, `fruitsActivities.test.tsx`):** la cadena real UI → EventBus → controlador → dominio → `AudioManager` con un anfitrión de escena falso que monta los mismos controladores: cada una de las 12 frutas reproduce su nombre, nunca se pide una onomatopeya, audio faltante, «Narración» y volumen de Configuración, cancelación, salir corta la voz; adivina: pista `nA`, 3 opciones sin nombre, repetir, fallo/acierto, partida de 5 y «Jugar otra vez», y jugabilidad sin grabaciones. Un caso confirma que animales usa los mismos motores.
**E2E (`fruits.spec.ts`, 5 viewports, audio real en Chromium):** 12 tarjetas táctiles; cada fruta reproduce su archivo; animación; solo se reproducen archivos `fr_*`; faltante declarado; teclado; liberar el motor; pista `nA` identificada por huella; repetir; fallo sin castigo; partida de 5 con nombre al acertar y final; aleatoriedad; sin temporizadores; jugable sin grabaciones; 0 osciladores y 0 `speechSynthesis`.

Se retiraron las pruebas DOM de las maquetas de frutas (ya no existen) y `sound.test.tsx`, cuyo contenido se reemplazó por el de integración nuevo. Los componentes `SoundButton`/`FruitCard` siguen existiendo y probados, pero ya no los usa ninguna pantalla.

## 5. Limitaciones y decisiones a revisar

1. **Grabaciones (66) y arte reales** pendientes; los fixtures no prueban calidad.
2. **Narración B** («…Es naranja y dulce») está en el catálogo pero **no se usa**: las partidas usan solo la A (nivel 1). Pendiente de definir cuándo entra.
3. **Solo Chromium;** falta validar en iPad/Safari y Android.
4. **Kiwi** sin aprobar; el guion «Encuentra el kiwi.» es mío, con el patrón del ASSET-MANIFEST.
5. **Resultados** sigue siendo maqueta; el resumen real está en `uiStore.lastGuessSummary` (compartido por animales y frutas).
6. Las alternativas visuales se distinguen por arte y color; cuando haya sprites reales conviene revisar que fruta de igual color (p. ej. manzana/fresa) no coincida en una pregunta: ya se garantiza por regla de dominio (colores distintos).
