# Informe — Memoria, RewardsEngine, medallas, Resultados y Recompensas

> Fecha: 2026-11-28 · Alcance: `MemoryScene` (animales y frutas), `RewardsEngine`, seis medallas, `ResultsScreen` animada, `RewardsScreen` real y felicitaciones grabadas. **Sin pegatinas, sin desbloqueos ni maestría.**

## 1. Decisiones que debes revisar

1. **Cambio de forma del guardado ⇒ `schemaVersion` 2 con migración.** La memoria y las medallas cambian el modelo (`achievements` → `medals`, seis niveles, sesiones de memoria). Hay una migración v1 → v2 **pura y probada** con fixtures; tras migrar se reescribe el guardado y el sobre v1 queda como backup. La v1 está congelada en `schemaV1.ts`.
2. **Las estrellas de «adivina» cambian de regla.** Tu regla (3★ solo con 5/5; 2★ con ≥ 3/5) sustituye a la mía anterior (4/5 daba 3★). La migración **recalcula** las estrellas guardadas desde el mejor resultado: un 4/5 que valía 3★ pasa a 2★. No se pierde ningún otro dato.
3. **Reglas de memoria y de explora (las definí yo, pendientes de tu aprobación):** memoria — 1★ completar, 2★ con ≤ 8 comparaciones fallidas, 3★ con ≤ 3 (con 4 parejas; escala con el número de parejas). Explora — 1/2/3★ al descubrir un tercio, dos tercios y todos los elementos. Siguen sujetas a la decisión C1 (estrellas vs pegatinas).
4. **Solo explorar descubre elementos.** Antes, acertar en «adivina» también marcaba el elemento como descubierto y subía las estrellas de «explora», lo que mezclaba reglas. Ahora cada actividad tiene su progreso: es lo que pedías con «reglas separadas».
5. **Seis medallas** (nombres y condiciones en DATA-MODEL §3.1): Primer paso, Amigo de los animales, Amigo de las frutas, Oído de oro (5/5 animales), Ojo de fruta (5/5 frutas) y Gran memoria (3★ en memoria). Los nombres son míos, pendientes de aprobación.
6. **Felicitaciones grabadas: solo frases ya aprobadas** del ASSET-MANIFEST: 1★ «¡Lo lograste!», 2★ «¡Muy bien!», 3★ «¡Perfecto!», medalla «¡Genial!» (`vo_praise_02/01/05/04`). **Faltan sus 4 MP3** (ahora faltan **70** en total). No se inventaron textos.

## 2. Qué se implementó

- **Memoria** (`MemoryScene` + `AnimalsMemoryScene`/`FruitsMemoryScene`): 4 parejas (8 cartas) de grupos distintos; al descubrir una carta suena su grabación (onomatopeya / nombre de fruta); **el tablero se bloquea durante la comparación** (estado `locked` síncrono en el dominio); fallo → se tapan sin sonido de error ni penalización; la partida siempre termina; «Jugar otra vez».
- **`RewardsEngine`** (`domain/rewards/`): independiente de Phaser y React; estrellas por actividad, **mejor resultado siempre conservado**, **estrellas acumuladas sin duplicados** (suma del mejor de cada nivel, máx. 18), medallas idempotentes y un `RoundResult` por partida.
- **ResultsScreen** real: estrellas que aparecen una a una, confeti que cae, «¡Mejor resultado!» (solo si mejora algo previo), total acumulado, medallas nuevas y felicitación grabada (estrellas y, después, medalla). Con «reducir movimiento» no se anima nada. Sin partida reciente ofrece «Jugar» (ya no hay datos de ejemplo).
- **RewardsScreen** real: seis medallas (ganadas con nombre; tocar una reproduce su felicitación) y estrellas acumuladas. Las ganadas nunca se pierden.
- **Selección de niveles:** la memoria enlaza a la de cada mundo con sus estrellas reales. Se eliminó la maqueta `/play/memory` y el último banner de «MAQUETA».
- **Bug real corregido (carrera de audio):** al salir de un juego, la destrucción asíncrona del motor cortaba el audio de la pantalla siguiente, y la felicitación de Resultados no sonaba. Ahora el audio se corta de forma síncrona al desmontar `PhaserGame`.

## 3. Verificación

| Comando | Resultado |
|---------|-----------|
| `typecheck` / `lint` / `format:check` | OK |
| `pnpm test` | **489 pruebas OK** |
| `pnpm test:e2e` | Suite completa (700 pruebas, 5 viewports): **695 OK y 5 fallos de axe en `/rewards`** (`aria-label` sobre un `<p>`), corregidos con `role="img"`; tras la corrección se reejecutaron las 75 pruebas de pantallas/resultados/recompensas/memoria: **todas OK**. No se repitió la suite completa tras ese último cambio |
| `validate:content` / `audit:assets` | OK · 70 MP3 declarados, 0 presentes |

**Límites y repetición (unitarias):** todos los umbrales de las tres reglas (0..5 de 5, 0/3/4/8/9 fallos, 1/3 de 15…), valores negativos, NaN, totales 0 y otros tamaños; repetir una partida 12 veces no suma estrellas; mejorar suma solo la diferencia; una partida peor no baja el mejor resultado ni quita medallas.
**Consistencia del progreso:** 8 semillas × 120 operaciones aleatorias con invariantes (guardado siempre válido, estrellas/mejores/partidas monótonas, medallas solo se acumulan, contadores = partidas de los niveles, total = suma de niveles ≤ 18, sesiones ≤ 30 y con estrellas según su regla); migración v1 → v2 (3 fixtures); el guardado de «adivina» es coherente (estrellas = regla(mejor resultado)).
**Memoria:** dominio (reparto, estado, bloqueo con índices inválidos/NaN/repetidos, 100 partidas aleatorias que siempre terminan) y controlador con relojes falsos (bloqueo síncrono, ráfagas, restart/dispose cancelan comparaciones pendientes, audio por carta, sin grabación).
**Integración (UI):** memoria animales/frutas, bloqueo, partida perfecta y con 4 fallos (2★), repetir conserva el mejor; Resultados (1/2/3★ animadas con su frase, mejor resultado, repetición sin mejora, medallas y orden de las dos frases, sin grabación, corte al salir); Recompensas; niveles.
**E2E (Chromium real, 5 viewports):** 8 cartas táctiles; suena el archivo real de cada carta; ráfaga síncrona de 8 toques durante la comparación (solo se destapan 2 y hay una única comparación); partidas completas de animales y frutas jugadas **solo con lo observable (vista y sonido)**; estrellas según los fallos; frase de felicitación identificada por huella; animación (opacidad 0 → 1 con `star-pop`) y **sin animación con `prefers-reduced-motion`**; guardado, repetición, recarga y estrellas en niveles/Recompensas; medalla «Gran memoria» y su felicitación al tocarla; reinicio de progreso.

## 4. Limitaciones

1. **70 MP3 reales pendientes** (4 nuevos de felicitación) y arte provisional (emoji, incluidas las medallas).
2. La memoria **solo tiene 4 parejas**: no hay progresión de dificultad todavía.
3. Solo Chromium; falta validar en iPad/Safari y Android.
4. `ResultsScreen` usa el resultado de la sesión: tras **recargar** la página en `/results` se ve el estado vacío (lo persistente son niveles, medallas y estadísticas).
5. Pendientes de antes: puerta de adultos (RF-040), exportar/importar, pegatinas y la decisión C1.
6. El test E2E de «Gran memoria» depende del azar (≤ 3 fallos); reintenta hasta 6 partidas y se marca como omitido (no fallido) si no hay suerte.
