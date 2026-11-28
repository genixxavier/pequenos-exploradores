# TEST-PLAN — Pequeños Exploradores

> Versión 0.1 · 2026-11-26. Estrategia de verificación trazada a [REQUIREMENTS](REQUIREMENTS.md).

## 1. Estrategia

```mermaid
flowchart TB
    E2E["E2E / PWA / dispositivos reales<br/>(pocos, lentos, alto valor)"]
    INT["Integración: stores + storage + bridge + escenas con Phaser headless"]
    UNIT["Unitarias y de propiedades: dominio, migraciones, esquemas Zod<br/>(muchas, rápidas)"]
    MAN["Manual y playtest con niños"]
    UNIT --> INT --> E2E --> MAN
```

| Nivel | Herramientas | Alcance | Objetivo de cobertura |
|-------|--------------|---------|----------------------|
| Estático | TypeScript `strict`, ESLint (reglas de importación por capas) | Todo | 0 errores |
| Unitario | Vitest | `domain/`, `infra/storage`, `content` | ≥ 90 % líneas y ramas |
| Propiedades | `fast-check` (o equivalente) | Generador de retos, maestría, migraciones | invariantes DATA-MODEL §7 |
| Componentes | Vitest + Testing Library | `ui/screens`, zona de adultos | Flujos críticos |
| Integración | Vitest (jsdom) + Phaser en modo headless/mocks | Bridge, stores, AudioService con *mock* | Contratos |
| E2E | Playwright (Chromium, WebKit, Firefox; emulación táctil) | Flujos completos, offline, red | Escenarios §5 |
| Accesibilidad | axe-core en Playwright | Zona de adultos y pantallas | 0 críticas |
| Rendimiento | Lighthouse CI, trazas Playwright | Presupuestos RNF | Umbrales §7 |
| Contenido/Assets | `validate-content`, `audit-assets`, `check-loudness` | Catálogo y recursos | 0 errores |
| Manual | Dispositivos reales, playtests | UX, audio, ergonomía | §8–9 |

> Phaser sobre canvas es difícil de afirmar por DOM: la lógica se prueba en el dominio; las escenas exponen un *test hook* (estado serializable y efectos emitidos) para que e2e verifique resultados sin depender de píxeles.

## 2. Pruebas unitarias y de propiedades (dominio)

| ID | Cubre | Caso |
|----|-------|------|
| T-D01 | RF-012 | Generar 10 000 retos con semillas distintas: objetivo ∈ opciones, sin duplicados, tamaño 3/4. |
| T-D02 | BR-04, RF-031 | Nunca el mismo objetivo en retos consecutivos; ≤ 2 repeticiones por ronda. |
| T-D03 | RF-031 | Con semilla fija, distribución por caja dentro de tolerancia estadística. |
| T-D04 | RF-015 | Nivel 1 animales: ningún distractor comparte `soundFamily`. |
| T-D05 | RF-013 | Máquina de estados: secuencia de 0, 1, 2 y 3 fallos produce los efectos esperados. |
| T-D06 | RF-016 | `TICK` simulado: repetición a 8 s, brillo a 20 s; se reinicia con interacción. |
| T-D07 | BR-01/02 | Todo reto termina; asistido no sube maestría. |
| T-D08 | BR-03 | Un fallo no baja de 1 a 0; baja de 2 a 1 solo con ayuda completa. |
| T-D09 | RF-030 | 70 % con `box ≥ 2` desbloquea 2 elementos; no excede 10; prefijo contiguo por `introOrder`. |
| T-D10 | §6.4 | Nivel 2 tras 3 rondas con ≥ 80 % a la primera. |
| T-D11 | RF-033/BR-05 | Pegatinas sin duplicados ni pérdida; especial por primer `box 3`. |
| T-D12 | RF-035 | Descanso tras N rondas según ajuste. |

## 3. Pruebas de persistencia y migraciones

| ID | Cubre | Caso |
|----|-------|------|
| T-S01 | RF-050 | Guardado → carga → igualdad profunda del estado. |
| T-S02 | RF-051 | Para cada fixture `vN.json`: migra a la actual y valida con Zod; idempotente. |
| T-S03 | RF-052 | JSON truncado → usa backup; sin backup → arranca limpio + `pequenos-exploradores:save:corrupt` poblado. |
| T-S04 | RF-052 | Hash alterado → trata como corrupto. |
| T-S05 | RF-053 | Simular `pagehide` justo tras un acierto → el dato persiste. |
| T-S06 | RF-054 | `localStorage` lanza `SecurityError`/`QuotaExceededError` → modo memoria, sin excepción. |
| T-S07 | RF-055 | `v` futuro → solo lectura; el contenido original no cambia. |
| T-S08 | RF-045 | Importación: válido → reemplaza con backup previo; inválido/oversized → rechaza sin alterar. |
| T-S09 | RNF-023 | Fuzz del esquema (campos extra, tipos erróneos, `__proto__`, números extremos) → nunca lanza ni contamina el estado. |
| T-S10 | RF-046 | Borrar todo → ninguna clave `pequenos-exploradores:*`. |
| T-S11 | DATA-MODEL §7 | Propiedad: todo `SaveGame` aceptado es consumible por el dominio sin excepciones. |
| T-S12 | RNF-022 | Solo se escriben claves `pequenos-exploradores:*`; sin cookies. |

## 3b. Pruebas de audio y motor (implementadas)

| ID | Caso |
|----|------|
| T-A01 | `AudioManager` (unitarias con backend falso): desbloqueo idempotente y síncrono dentro del gesto; precarga con progreso, concurrencia, cancelación y recursos faltantes/rotos; prioridades; cancelación del sonido anterior; polifonía de sfx; volumen/silencio/categorías; *ducking*; ciclo de vida (`visibilitychange`, interrupción iOS); `dispose` sin fugas. |
| T-A02 | Catálogo: JSON válido y 12 casos de rechazo (ids duplicados, claves de audio, huecos de `introOrder`, esquema estricto…). |
| T-A03 | Integración UI + audio: cada «Escuchar X» reproduce el archivo de SU clave; estado «sonando» real; cancelación; recurso faltante declarado; Configuración. |
| T-A04 | E2E en Chromium con MP3 de prueba: sin `AudioContext` antes del gesto; contexto `running` tras el primer toque; **huella** (duración + frecuencia) del buffer reproducido = fixture de esa clave; 0 osciladores y 0 `speechSynthesis`; corte al salir. |
| T-A05 | Phaser: Boot → Preload → Main, un solo canvas, `noAudio`, precarga que declara los faltantes y no bloquea. |
| T-A06 | Fixtures: prefijo `FIXTURE_ONLY_`, MP3 válidos, huellas únicas, ausentes de `public/` y de `src/`; el código fuente no usa síntesis ni voz del navegador. |

## 4. Pruebas de contenido y assets

| ID | Caso |
|----|------|
| T-C01 | Catálogo válido con Zod; IDs únicos; `introOrder` sin huecos. |
| T-C02 | Cada clave de audio/imagen referenciada existe en ambos formatos. |
| T-C03 | Frutas con narraciones A y B; animales con onomatopeya y nombre. |
| T-C04 | Duraciones, pesos, LUFS y *true peak* dentro de ASSET-MANIFEST §1/§4. |
| T-C05 | `LICENSES.csv` cubre todos los archivos. |
| T-C06 | Presupuesto total de precaché ≤ 20 MB. |
| T-C07 | Distractores suficientes para nivel 1 con el conjunto inicial. |

## 5. Escenarios E2E (Playwright)

Formato Gherkin resumido.

| ID | Escenario | Cubre |
|----|-----------|-------|
| T-E01 | *Dado* app recién abierta, *cuando* toco «Empezar», *entonces* el audio está `running` y aparece el mapa. | RF-001, RF-002 |
| T-E02 | Ronda completa de Animales: 5 retos, acierto a la primera → pegatina y vuelta al mapa. | RF-010…014, RF-033 |
| T-E03 | Ronda con 1, 2 y 3 fallos: wobble, brillo, revelado; reto termina asistido. | RF-013 |
| T-E04 | Botón repetir: n pulsaciones reproducen n veces sin penalizar. | RF-011 |
| T-E05 | Ronda completa de Frutas con narración A y B. | RF-020…024 |
| T-E06 | Casa durante un reto guarda progreso y vuelve en < 500 ms. | RF-003 |
| T-E07 | Cerrar pestaña a mitad de ronda; reabrir → progreso consolidado conservado. | RF-053 |
| T-E08 | **Offline:** cargar online, cortar red, recargar → todo funciona. | RF-071, CON-06 |
| T-E09 | **Cero red externa:** interceptar todas las peticiones; falla si hay una a otro origen o *fetch* en juego. | RNF-020, CON-02 |
| T-E10 | **Cookies/almacenamiento:** solo `pequenos-exploradores:*` en `localStorage`; ninguna cookie. | RNF-022 |
| T-E11 | CSP activa: inyectar script inline falla; sin `eval`. | RNF-021 |
| T-E12 | Puerta de adultos: mantener + suma correcta accede; fallos bloquean 30 s. | RF-040 |
| T-E13 | Ajustes persisten tras recarga (volúmenes, descanso, reducir movimiento). | RF-041…043 |
| T-E14 | Exportar → borrar todo → importar → progreso restaurado. | RF-045/046 |
| T-E15 | Actualización: publicar versión nueva → queda *waiting*; no recarga durante ronda; se aplica desde ajustes. | RF-072 |
| T-E16 | Portrait muestra aviso de giro sin romper estado. | RF-004 |
| T-E17 | Multitoque y ráfaga de toques: se procesa un único toque por 400 ms. | RNF-012 |
| T-E18 | Descanso tras 3 rondas; se puede ignorar. | RF-035 |
| T-E19 | Desbloqueo: simular dominio de 4 elementos → aparecen 2 nuevos con mini-introducción. | RF-030/032 |
| T-E20 | Segundo plano/primer plano durante audio: se detiene y se reanuda con repetición del prompt. | UX §9 |

## 6. Matriz de dispositivos

| Dispositivo (objetivo) | SO/Navegador | Rol |
|------------------------|--------------|-----|
| iPad (gama media, ≥ 2019) | iPadOS Safari y PWA instalada | **Referencia 1** |
| Tablet Android gama media | Chrome y PWA instalada | **Referencia 2** |
| iPhone reciente | iOS Safari | Compatibilidad |
| Móvil Android pequeño (pantalla ~ 5.5″) | Chrome | Tamaño mínimo táctil |
| Portátil/escritorio | Chrome, Edge, Firefox, Safari | Desarrollo/familias |
| Tablet económica / antigua (gama baja) | Chrome | Prueba de rendimiento y *fallback* |

## 7. Rendimiento y presupuestos

| Métrica | Umbral | Herramienta |
|---------|--------|-------------|
| Frame time p95 en ronda | ≤ 20 ms | Traza en dispositivo de referencia |
| Primera carga (4G simulado) | ≤ 5 s | Lighthouse |
| Carga desde caché | ≤ 2 s | Playwright |
| JS inicial gzip | ≤ 400 KB | `size-limit`/análisis del bundle |
| Precaché total | ≤ 20 MB | `audit-assets` |
| Memoria pico en ronda | ≤ 250 MB | Perfil en dispositivo |
| Latencia de toque a respuesta visual | ≤ 100 ms | Medición en dispositivo |
| Lighthouse Performance / A11y / PWA | ≥ 90 | Lighthouse CI |

## 8. Pruebas manuales en dispositivo

Checklist por hito (F2, F4, F5, F6):

- [ ] Audio claro y sin cortes en altavoz de tablet; volumen por defecto razonable.
- [ ] Desbloqueo de audio en iOS tras segundo plano y llamada entrante simulada.
- [ ] Interruptor de silencio en iPhone: comportamiento documentado.
- [ ] Gestos del sistema desde bordes no interrumpen el juego.
- [ ] Giro de pantalla durante un reto.
- [ ] Instalación como PWA, icono *maskable* correcto, arranque sin barra del navegador.
- [ ] Modo avión tras instalar: toda la funcionalidad.
- [ ] Batería/temperatura tras 20 min de juego.
- [ ] Revisión de daltonismo con simulador en cada fruta.
- [ ] Revisión de cada animación con *reducir movimiento* activado.
- [ ] Ninguna pantalla infantil muestra texto necesario (UX-06).

## 9. Protocolo de playtest con niños

**Principios éticos**
- Participación solo con **consentimiento informado de tutores** por escrito; el niño puede parar cuando quiera.
- Sesión de 10–15 min acompañada por un tutor y un facilitador.
- **No se graba** audio/vídeo identificable de niños; se anotan observaciones con códigos anónimos (P01, P02…). No se recogen nombres, edades exactas ni datos de contacto vinculados a observaciones.
- Se juega en dispositivos propios del proyecto, sin cuentas.
- El facilitador no ayuda salvo bloqueo > 20 s; se anota cada intervención.

**Guion**
1. Calentamiento sin pantalla (2 min).
2. Tarea 1: «Toca para empezar y elige a dónde ir».
3. Tarea 2: una ronda de Animales.
4. Tarea 3: una ronda de Frutas.
5. Tarea 4: «¿Cómo escuchas otra vez?» (descubrir el botón de repetir).
6. Cierre: preferencia (¿cuál te gustó más?) usando dos tarjetas.

**Métricas**

| Métrica | Meta |
|---------|------|
| Completa una ronda sin ayuda del adulto | ≥ 80 % |
| Aciertos a la primera tras 3 rondas | ≥ 70 % |
| Encuentra el botón «repetir» | ≥ 90 % (UX-01) |
| Accede a la zona de adultos | 0 de 10 (UX-02) |
| Incidentes de frustración sostenida | 0 |
| Toques accidentales en «casa» | ≤ 1 / sesión |
| Atención sostenida (no distraído) | ≥ 3 min |

Muestras: informal 3–5 niños en F2; formal ≥ 10 en F6. Los hallazgos se clasifican (crítico/mayor/menor) y se priorizan antes de v1.0.

## 10. Auditoría de privacidad (previa al lanzamiento)

- [ ] Árbol de dependencias revisado: ningún SDK de analítica, anuncios o telemetría.
- [ ] `grep` del *bundle* por dominios externos y por APIs de ubicación, cámara, micrófono, `navigator.sendBeacon`.
- [ ] Test T-E09 y T-E10 verdes.
- [ ] CSP y cabeceras verificadas en el hosting real.
- [ ] Manifest sin `id`/identificadores personales.
- [ ] Texto de privacidad en zona de adultos coherente con el comportamiento real.
- [ ] Revisión legal documentada.

## 11. Gestión de defectos

| Severidad | Definición | Regla |
|-----------|------------|-------|
| S1 Crítico | Pérdida de progreso, pantalla en blanco, red externa, dato personal | Bloquea release; arreglo inmediato |
| S2 Mayor | Imposible completar un reto, audio ausente, frustración sostenida | Bloquea release |
| S3 Menor | Pulido visual, animación incorrecta | Planificado |
| S4 Cosmético | Preferencias | Backlog |

## 12. Criterios de salida por fase

| Fase | Criterio |
|------|----------|
| F0 | Spikes documentados; CI verde |
| F1 | T-D*, T-S*, T-C* en verde; cobertura ≥ 90 % |
| F2 | T-E01…04, T-E06, T-E08, T-E09 verdes; playtest informal sin S1/S2 |
| F3 | T-E05 verde; revisión daltonismo |
| F4 | Todos los RF «Must» con test; T-E12…14, T-E18, T-E19 verdes |
| F5 | Presupuestos §7 cumplidos; T-E10, T-E11, T-E15…17, T-E20 verdes; axe sin críticas |
| F6 | Playtest formal cumple §9; auditoría §10 firmada; 0 S1/S2 abiertos |

## 13. Trazabilidad (resumen)

| Requisito | Pruebas |
|-----------|---------|
| RF-001/002 | T-E01 |
| RF-010…016 | T-D01/04/05/06, T-E02/03/04 |
| RF-020…025 | T-C03, T-E05, manual daltonismo |
| RF-030…036 | T-D09…12, T-E19, T-E18 |
| RF-040…048 | T-E12…15, T-S08/10 |
| RF-050…055 | T-S01…12, T-E07 |
| RF-060…062 | T-C01…07 |
| RF-070…072 | T-E08, T-E15, Lighthouse |
| RNF-001…006 | §7 |
| RNF-010…016 | §8, §9, axe, T-E17 |
| RNF-020…023 | T-E09/10/11, T-S09 |
