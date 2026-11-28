# Informe — Persistencia en localStorage

> Fecha: 2026-11-27 · Alcance: `StorageService`, `GameSave` v1, migraciones, recuperación de errores e integración con Zustand. **Solo `localStorage`; sin backend, cookies ni IndexedDB.**

## 1. Contradicciones con los documentos y cómo se resolvieron

| Petición | Documento | Decisión |
|----------|-----------|----------|
| Clave `pequenos-exploradores:save` | DATA-MODEL/AGENTS/RNF-022 decían prefijo `pe:` | Se siguió la petición y **se actualizaron los documentos** (también `…:save:backup` y `…:save:corrupt`; `pe:meta` se eliminó por redundante) |
| Persistir «elementos descubiertos, progreso por nivel, mejores resultados, estrellas, logros, estadísticas, recentSessions (30)» | El `GameSave` de DATA-MODEL §3 no tenía esos campos (tenía cajas de maestría, desbloqueos, pegatinas, minutos) | Como v1 nunca se había escrito, **se enmendó §3.1** con lo que el juego tiene hoy. Lo omitido queda **reservado para v2** (ver doc) |
| Ajustes del modelo (3 volúmenes, `reducedMotion`…) | La UI solo tiene 3 interruptores y 1 volumen | `settings` = `masterVolume`, `animalSounds`, `narration`, `music` |
| Reinicio «con confirmación» | DATA-MODEL §4.7: puerta de adultos + doble confirmación | Una confirmación explícita; la **puerta de adultos (RF-040) sigue pendiente** |

## 2. Qué se implementó

- **Modelo `GameSave` v1** (`src/domain/save/schema.ts`): `schemaVersion`, ajustes, `progress.discovered` (animales/frutas), `progress.levels` (estrellas, mejor resultado, partidas, completadas por actividad), `achievements`, `stats` y `recentSessions` **limitado a 30**. Zod estricto: campos desconocidos (p. ej. nombre, correo) y fechas con hora se rechazan. Los valores por defecto salen del propio esquema.
- **Reglas puras** (`reducers.ts`): estrellas provisionales, mejores resultados que nunca bajan, logros, límite de sesiones, poda de ids que ya no existen en el catálogo. Inmutables.
- **`StorageService`** (`src/infra/storage/`): único módulo que toca `localStorage`. Sobre versionado con hash FNV-1a; validación al leer **y** al escribir (un estado inválido no se escribe); backup rotativo; JSON corrupto → backup → si no, se aísla en `:corrupt` y se parte de cero; versión futura → solo lectura (no se sobrescribe); `QuotaExceededError`/`SecurityError`/sin `localStorage` → **modo memoria** sin excepciones, y se vuelve a persistente cuando se puede escribir.
- **Migraciones** (`migrations.ts`): ejecutor puro `vN → vN+1` con error controlado. Hoy la lista está vacía (solo existe la v1); se prueba con migraciones inyectadas.
- **Zustand sin duplicar fuentes de verdad:** `saveStore` guarda el `GameSave` entero y es lo único que leen la UI y el audio. **Se eliminó `settingsStore`.** `persistence.ts` solo observa la store.
- **Cuándo se guarda:** *debounce* 500 ms para configuración y descubrimientos; **al instante** al terminar una partida de «adivina» y al salir de «explora» tras tocar algo; y en `visibilitychange`/`pagehide`.
- **UI:** `SettingsModal` lee/escribe la store; «Reiniciar progreso» abre una confirmación («Cancelar» / «Sí, borrar»; Esc vuelve atrás) que conserva la configuración y borra también backup y dato aislado; avisos para adultos (sin almacenamiento, dato dañado, recuperado del backup, versión más nueva). Las estrellas de la selección de niveles son ahora las reales (memoria: 0) y desapareció el cartel «Estrellas de ejemplo».
- **Qué NO se guarda:** medios, estados de animación o de sesión, datos personales, horas (solo `YYYY-MM-DD`). Hay tests de contenido y de código fuente.

## 3. Verificación

| Comando | Resultado |
|---------|-----------|
| `typecheck` / `lint` / `format:check` | OK |
| `pnpm test` | **382 pruebas OK** |
| `pnpm test:e2e` | **620 pruebas OK** (5 viewports; incluye 11 por perfil de persistencia) |

**Unitarias:** esquema (defaults, rechazos, sin PII/medios), estrellas, descubrimientos, partidas, mejores resultados que no bajan, **límite de 30 sesiones**, inmutabilidad, migraciones encadenadas; `StorageService` con un `localStorage` falso (carga, recarga, hash, backup, corrupto, futura, cuota, `SecurityError`, rotación, solo claves con prefijo, tamaño < 20 KB, reinicio sin resurrección, `clearAll`); persistencia (debounce, guardado inmediato, `visibilitychange`/`pagehide`, recarga, poda del catálogo, modo memoria y recuperación); aislamiento (solo `infra/storage` menciona `localStorage`; nada usa `sessionStorage`/IndexedDB/cookies).
**Integración (UI):** la configuración sobrevive a una «recarga»; reinicio con Cancelar/Esc/confirmar; avisos según el estado; actividades guardan (explora frutas al salir; adivina frutas completa → guardado inmediato → estrellas tras recargar).
**E2E (Chromium real):** configuración tras `reload`; forma del guardado; explorar y estrellas tras recargar; partida completa de adivina persistida; reinicio con confirmación (sin copias residuales); solo claves con prefijo, sin cookies ni `sessionStorage`; JSON corrupto, backup, versión futura, cuota llena y `localStorage` inaccesible.

## 4. Limitaciones y decisiones a revisar

1. **Reglas de estrellas provisionales** (decisión C1 abierta). Descubrir también ocurre al acertar en «adivina», lo que puede subir las estrellas de «explora».
2. **Puerta de adultos (RF-040) pendiente:** el reinicio solo pide una confirmación; un niño podría llegar a ella.
3. **Exportar/importar** (§4.6) y el «Borrar todo» completo no están implementados.
4. **ResultsScreen y RewardsScreen** siguen siendo maquetas: no leen el guardado (logros y sesiones se guardan pero aún no se muestran).
5. **Dos pestañas** abiertas a la vez: gana la última que escribe (sin sincronización entre pestañas).
6. **Sin migraciones reales** todavía: el ejecutor está probado, pero la primera migración llegará con v2.
7. **Aviso de «recuperado/dañado»** se muestra siempre que se abre Configuración en esa sesión (no se descarta).
8. `package.json` pasó de `0.0.0` a `0.1.0` para que `appVersion` sea coherente (un test los compara).
