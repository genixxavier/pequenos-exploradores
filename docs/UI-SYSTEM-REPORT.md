# Informe — Sistema de diseño infantil y pantallas

> Fecha: 2026-11-26 · Alcance: sistema de diseño (tokens, componentes) y 7 pantallas en React + Tailwind. **Sin lógica de niveles, audio, persistencia ni puerta de adultos.** Detalle de diseño: [UX-UI §14](UX-UI.md#14-sistema-de-diseño-implementado-react--tailwind).

## 1. Entregado

| Pedido | Resultado |
|--------|-----------|
| Colores, tipografías, tamaños, sombras, bordes, espaciado | Tokens en `src/styles/index.css` (`@theme`) + espejo `src/shared/tokens.ts`. Paleta oficial; Fredoka y Nunito autoalojadas |
| `Button`, `SoundButton`, `ProgressBar`, `AnimalCard`, `FruitCard`, `StarRating` | En `src/ui/components/`. Extras necesarios: `ButtonLink`, `IconButton(Link)`, `SpeciesCard`, `PlaceholderArt`, `LevelNode`, `ScreenHeader`, `Toggle`, `Slider`, `Modal`, `Stage`, `Confetti`, iconos SVG |
| `WelcomeScreen`, `WorldSelectionScreen`, `LevelSelectionScreen`, `GameScreen`, `ResultsScreen`, `RewardsScreen`, `SettingsModal` | En `src/ui/screens/`. `GameScreen` cubre las 5 actividades (vistas 04–08) como maqueta |
| 1280×720 y adaptación sin girar | `Stage`: 1280×720 apaisado / 720×1280 vertical, escalado y con estiramiento ≤ 25 % por eje. Sin aviso de rotación |
| Botones grandes, textos mínimos, táctil, teclado, alternativas visuales | Ver §3 |
| Placeholders identificados | `PlaceholderArt` + etiqueta «Provisional» + banner «MAQUETA» + rótulos de datos de ejemplo |

Rutas: `/`, `/worlds`, `/worlds/:world`, `/play/:activity`, `/results`, `/rewards`, `/dev/engine` (técnica). Navegación con React Router (hash).

## 2. Verificaciones (ejecutadas al final)

| Comando | Resultado |
|---------|-----------|
| `pnpm typecheck` | OK |
| `pnpm lint` | OK, 0 avisos |
| `pnpm format:check` | OK |
| `pnpm test` | **140 pruebas, 8 archivos, OK** |
| `pnpm build` | OK |
| `pnpm test:e2e` | **235 pruebas OK** en 5 viewports |

**Unitarias/RTL:** tokens (espejo CSS⇄TS, 14 pares de contraste ≥ 4.5:1, tamaños táctiles), `computeStage` y `<Stage>`, cada componente (clic, Enter/Espacio, deshabilitado, ARIA, límites de valores, sin controles anidados, «adivina» no revela nombres), `Modal` (Esc, trampa de foco, restauración), las 11 rutas (un `h1`, un `<main>`, un escenario, nombres accesibles, enlaces correctos, niveles sin bloqueos, placeholders marcados) y `SettingsModal`.

**E2E (Chromium) en 5 perfiles:** escritorio 1280×720, tablet apaisada, tablet vertical, móvil vertical (Pixel 7) y móvil apaisado. Por cada pantalla × perfil: título visible; escenario dentro del viewport; **sin scroll**; ningún control fuera de pantalla; orientación del escenario = orientación del viewport; **sin texto de «girar»**; cero errores/avisos de consola (incluida CSP); **axe (WCAG 2.2 AA) sin violaciones serias/críticas**; tamaño táctil mínimo (≥ 96 px en tablet/escritorio, ≥ 44 px en móvil). Además: flujo táctil completo, teclado (Tab/Enter, foco visible, modal con trampa y retorno de foco, Espacio en interruptor, flechas en volumen), alternativa visual del sonido, y que el nombre del animal no aparece en el DOM de «adivina». Se ejecutan también las pruebas de integración React + Phaser y de privacidad de la fase anterior.

Se hicieron capturas en `test-results/screens/<perfil>/` (se regeneran con `pnpm test:e2e`; no se versionan) y se revisaron manualmente frente a `docs/vistas/`.

**Hallazgos corregidos durante la verificación:** contraste insuficiente en textos de nota (opacidad 80 %); desborde en vertical de los niveles; botón de sonido solapado con la ilustración; pieza de confeti sobre el título; banner de maqueta sobre tarjetas; centrado del escenario cuando es más grande que el viewport. Un fallo de maquetación en CSS (`relative` anulando `absolute` en componentes con clase de posición) se resolvió envolviendo en contenedores posicionados.

Build: JS inicial 109 KB gzip (límite 400), CSS 7 KB gzip, fuentes 71 KB, Phaser diferido 357 KB gzip.

## 3. Cómo se cubre cada requisito de accesibilidad

| Requisito | Medida |
|-----------|--------|
| Botones grandes | Mínimo 112 px lógicos (`md`), 128 (`lg`), 160 (`xl`); tarjetas 300×200; separación ≥ 24 |
| Textos mínimos | Un titular + subtítulo breve por pantalla; el texto nunca es imprescindible: icono + sonido + forma |
| Táctil | Solo toque; `touch-action: manipulation`; retroalimentación de pulsación; sin selección ni menú contextual |
| Teclado | Todo es `button`/`a`/`switch`/`input range` nativo; foco visible (doble anillo); modal con trampa de foco y Esc |
| Alternativas visuales al audio | `SoundButton` muestra ondas y `data-playing`; ayuda de tarjeta con indicador de forma; sin depender del color (estrellas, interruptores, estados) |
| Movimiento reducido | Animaciones solo con `motion-safe` y anulación global con `prefers-reduced-motion` |

## 4. Limitaciones y decisiones a revisar

1. **Puerta de adultos pendiente (RF-040).** `SettingsModal` se abre directamente desde el engranaje. Debe protegerse antes de exponer «Reiniciar progreso». Hoy ese botón está **deshabilitado** (no hay progreso).
2. **Tamaño táctil en móviles pequeños.** En móvil apaisado (≈ 390 px de alto) los botones grandes miden ≈ 69 px físicos: cumplen un mínimo de 44 px pero **no los 96 px de RNF-010**. Tablets y escritorio sí cumplen. Requiere decisión (reducir contenido por pantalla en móvil o aceptar la excepción).
3. **Texto oscuro en lugar de blanco** sobre verde y azul (contraste). Se aparta de las maquetas; documentado en UX-UI §14.2.
4. **«Mis recompensas» no tiene maqueta aprobada**; el diseño es provisional y está rotulado. Persisten abiertos C1–C3, C10 y C11 de UX-UI §13.2 (estrellas frente a pegatinas, contenido de Memoria, mango).
5. **Estrellas, progreso y resultados son datos de ejemplo**, rotulados en pantalla donde procede.
6. **Emojis como arte provisional:** no son distribuibles y se ven distintos en cada plataforma. Hay que sustituirlos por sprites originales.
7. **`/dev/engine`** es una ruta técnica incluida en el build; conviene retirarla o protegerla antes del lanzamiento.
8. **Dependencias añadidas:** `@fontsource-variable/nunito`, `@fontsource/fredoka` (OFL, mismo origen) y `@axe-core/playwright` (solo desarrollo). ADR-014.
9. **Solo Chromium** se probó en e2e (WebKit/Safari no instalado). Falta validar en iPad/iPhone y Android reales, incluido el comportamiento de `100vh`/barras del navegador.
10. **Sin tratamiento de hover/ratón** ni de modo de alto contraste.
11. En móviles muy alargados, el escenario base no se estira más del 25 %; fuera de ese rango quedan márgenes planos del color de la pantalla.

## 5. Siguiente paso sugerido

Resolver los puntos 1 y 2, aprobar la maqueta de recompensas (C3) y continuar con la fase de **dominio y persistencia** del ROADMAP, que dará datos reales a estrellas, progreso y ajustes.
