# Informe — AnimalsExploreScene y AnimalsGuessScene

> Fecha: 2026-11-26 · Alcance: los dos juegos de animales sobre Phaser, con el catálogo de 15 animales y el `AudioManager`. **Sin persistencia, sin frutas ni memoria, sin backend.**

## 1. Lo más importante

- **El catálogo tenía 10 animales, no 15.** Añadí 5 (león, elefante, mono, abeja, pollito) con su guion y familia sonora. Es una **decisión de contenido pendiente de tu aprobación** (GDD y REQUIREMENTS decían 10; los actualicé con la nota). Si prefieres otros animales, es cambiar `content/es/animals.json` y el mapa de glifos.
- **Siguen faltando todas las grabaciones reales: 63 MP3** (antes 53). Sin ellas, tocar un animal no suena y se declara «Audio faltante». Las pruebas usan fixtures `FIXTURE_ONLY_*` (ahora 37 + un sonido largo de 6 s); no van a `public/` ni al build.
- El arte es **provisional (emoji)** con la etiqueta «Arte provisional» visible.

## 2. Qué hace cada escena

**Conoce a los animales** (`AnimalsExploreScene`): 15 tarjetas (≥ 160 px, separación 24 px) en 5×3 horizontal o 3×5 vertical. Al tocar una: suena **su onomatopeya grabada**, la tarjeta se anima (giro + escala; con *reduced motion*, solo parpadeo) y muestra un anillo mientras suena. Un sonido nuevo cancela el anterior; bloqueo de 400 ms tras cada toque; si falta el MP3, la tarjeta lo declara.

**¿Quién hace ese sonido?** (`AnimalsGuessScene`):
- Partida de **5 preguntas**, cada una con **3 opciones visualmente distintas** (glifo propio) y de **familias sonoras distintas**, así que solo una respuesta es correcta. Los 5 objetivos son distintos.
- **Preguntas y posición de la correcta aleatorias** (PRNG inyectado; `Math.random` por defecto, semilla en pruebas).
- La pista es **solo la onomatopeya grabada**: no hay nombre ni onomatopeya escrita (ni en el lienzo ni en el DOM ni en `aria-label`). Botón grande de **repetir sin límite**.
- **Sin temporizadores ni penalizaciones.** Fallo: la tarjeta se mueve suave, se atenúa y se repite la pista (sin sonido de error). Tras 2 fallos brilla la correcta. Siempre termina en acierto.
- **Feedback positivo audiovisual:** salto de la tarjeta + estrellas, anillo, progreso de 5 puntos y, al acertar, suena la onomatopeya y luego **el nombre grabado** (GDD §4.2). Al final, confeti y «¡Lo lograste!» con «Jugar otra vez».
- **Registro** (en memoria; la persistencia es otra fase): por pregunta, acierto a la primera, fallos y finalización → eventos `guess:answer` / `guess:complete`, resumen en `uiStore.lastGuessSummary`. Una opción incorrecta repetida **no cuenta dos veces**.

## 3. Arquitectura (ADR-018 en ARCHITECTURE §18)

Reglas en `domain/` (puro) y `game/activities/` (controladores sin Phaser); las escenas solo dibujan. La UI coloca botones reales transparentes sobre cada zona para **teclado y lectores de pantalla**; el toque táctil llega al lienzo. El lienzo recibe su tamaño lógico desde la UI (no `RESIZE`: habría doble escala con el `Stage`) y se reorganiza al girar.

## 4. Verificación

| Comando | Resultado |
|---------|-----------|
| `typecheck` / `lint` / `format:check` | OK |
| `pnpm test` | **292 pruebas OK** (nuevas ≈ 50: dominio con 200 semillas, layout, controladores con audio falso, arte) |
| `validate:content` | 15 animales, 11 frutas |
| `pnpm build` | OK; JS inicial 142 KB gzip; Phaser diferido 363 KB gzip |
| `pnpm test:e2e` | **445 pruebas OK** (5 viewports), incluidas ~14 nuevas por perfil de animales |

E2E con audio real en Chromium: tocar cada uno de los 15 animales reproduce el archivo de su clave; la pista de «adivina» es una onomatopeya y está entre las opciones; repetir mantiene la misma; un fallo no avanza ni castiga; una partida completa de 5 aciertos reproduce onomatopeya + nombre y muestra el final; el orden y la posición varían entre cargas; teclado (Tab + Enter); girar el dispositivo conserva las 15 tarjetas; sin MP3 el juego sigue siendo jugable sin inventar sonidos; 0 osciladores y 0 `speechSynthesis`.

## 5. Limitaciones y decisiones a revisar

1. **Grabaciones (63) y arte reales** pendientes; los fixtures no prueban calidad.
2. **Solo Chromium**; falta validar en iPad/Safari y Android reales (toque, audio, rendimiento del lienzo).
3. **Animales 11–15** sin aprobar. La familia sonora de los nuevos (`trumpet`, `chatter`, `chirp`) es mía.
4. **Resultados** no conecta con la partida: `ResultsScreen` sigue siendo la maqueta; el resumen real está en `uiStore.lastGuessSummary` para cuando exista la fase de progreso.
5. **Ayudas de GDD §4.2 no implementadas:** el 3.er fallo asistido y la repetición por inactividad (8 s/20 s) — esta última se omitió a propósito por «sin temporizadores».
6. **Nombre del animal al acertar** depende de `an_<id>_name` (también sin grabar).
7. **Lienzo y accesibilidad:** el contenido de Phaser no es leído por lectores de pantalla; los botones superpuestos cubren esa función y deben probarse con VoiceOver/TalkBack.
8. **Pruebas sensibles a la carga:** subí el `expect.timeout` de Playwright a 10 s y las que observan estados efímeros usan un sonido de prueba de 6 s.
