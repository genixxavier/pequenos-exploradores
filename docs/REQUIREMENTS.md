# REQUIREMENTS — Pequeños Exploradores

> Versión 0.1 · 2026-11-26. Prioridad MoSCoW: **M** Must · **S** Should · **C** Could · **W** Won't (v1).
> Cada requisito tiene ID estable, referenciado desde [TEST-PLAN](TEST-PLAN.md).

## 1. Restricciones no negociables

| ID | Restricción |
|----|-------------|
| CON-01 | Sin backend, base de datos remota, autenticación ni APIs externas. |
| CON-02 | Sin publicidad, SDKs de terceros, analítica, telemetría ni *crash reporters* remotos. |
| CON-03 | Sin datos personales: ni nombre, edad, foto, voz del niño, correo, ubicación ni identificadores de dispositivo. |
| CON-04 | Stack: React, TypeScript, Vite, Phaser, Zustand, Tailwind CSS, Zod, `localStorage`, PWA. |
| CON-05 | Todo recurso (fuentes, imágenes, audio, scripts) se sirve desde el mismo origen. Sin CDN. |
| CON-06 | Jugable offline tras la primera carga. |
| CON-07 | Ningún enlace saliente ni apertura de navegador desde el área infantil. |

## 2. Requisitos funcionales

### 2.1 Arranque y navegación

| ID | Requisito | P | Criterio de aceptación |
|----|-----------|---|------------------------|
| RF-001 | Pantalla inicial «Toca para empezar» que desbloquea el audio. | M | *Dado* primer toque, *cuando* se pulsa el botón, *entonces* el `AudioContext` está `running` y suena el saludo. |
| RF-002 | Mapa con dos zonas (Granja, Huerto), cuaderno y engranaje de adultos. | M | Todos los destinos accesibles con un toque; ningún texto imprescindible. |
| RF-003 | Botón «casa» en toda ronda para volver al mapa sin penalización. | M | Pulsar casa guarda el progreso parcial y vuelve al mapa en < 500 ms. |
| RF-004 | La interfaz se adapta a móvil, tablet y escritorio en **ambas orientaciones, sin pedir girar el dispositivo** (modificado por decisión del equipo; ver ADR-015). | M | En vertical y apaisado no hay scroll, recortes ni aviso de rotación; los controles quedan dentro del viewport (e2e en 5 viewports). |
| RF-005 | Pantalla de carga con progreso visual no textual. | M | Barra/cesta refleja el avance real de precarga. |

### 2.2 Modo Animales

| ID | Requisito | P | Criterio de aceptación |
|----|-----------|---|------------------------|
| RF-010 | Cada reto reproduce una vez la onomatopeya grabada del animal objetivo. | M | Audio inicia ≤ 300 ms tras mostrar las tarjetas; no solapa con otra voz. |
| RF-011 | Botón «repetir» ilimitado y siempre visible. | M | Pulsarlo reproduce de nuevo; no cuenta como fallo ni consume tiempo. |
| RF-012 | 3 opciones (nivel 1) o 4 (nivel 2), sin repetidas, incluyendo siempre el objetivo. | M | Test de propiedad: 10 000 retos generados cumplen unicidad y presencia del objetivo. |
| RF-013 | Ayuda gradual a 1.er, 2.º y 3.er fallo según GDD §4.2. | M | Secuencia verificada por test de la máquina de estados. |
| RF-014 | Al acertar: animación, repetición del sonido y nombre hablado. | M | Los tres eventos ocurren en orden y se pueden saltar con un toque solo tras 1 s. |
| RF-015 | Distractores de nivel 1 de familias sonoras distintas. | S | Ningún distractor comparte `soundFamily` con el objetivo. |
| RF-016 | Inactividad 8 s repite sonido; 20 s resalta la respuesta. | S | Test con reloj simulado. |

### 2.3 Modo Frutas

| ID | Requisito | P | Criterio de aceptación |
|----|-----------|---|------------------------|
| RF-020 | Cada reto reproduce una narración grabada con el nombre de la fruta. | M | Audio disponible para cada fruta desbloqueada; falta de audio bloquea el build. |
| RF-021 | Narraciones tipo B (nombre + pista de color/forma). | M | Cada fruta tiene al menos una narración tipo A y una tipo B. |
| RF-022 | Botón «repetir narración» ilimitado. | M | Igual que RF-011. |
| RF-023 | Ayudas graduales idénticas al modo Animales. | M | Comparten el mismo motor de ronda. |
| RF-024 | Al acertar, la fruta va a la cesta y se dice su nombre. | M | Animación ≤ 1.2 s; se respeta *reducir movimiento*. |
| RF-025 | Frutas distinguibles por silueta además de color. | M | Revisión de arte con simulador de daltonismo (deuteranopía/protanopía). |
| RF-026 | Narración tipo C (solo pista). | C | v1.1. |

### 2.4 Progresión y recompensas

| ID | Requisito | P | Criterio de aceptación |
|----|-----------|---|------------------------|
| RF-030 | Conjunto inicial de 4 elementos por modo; expansión según maestría. | M | Test de dominio: al cumplir 70 % con maestría ≥ 2 se añaden 2 elementos. |
| RF-031 | Selección de retos ponderada por maestría, sin repetir objetivo consecutivo. | M | Test estadístico con semilla fija. |
| RF-032 | Mini-introducción al desbloquear un elemento nuevo. | S | Se muestra una sola vez por elemento. |
| RF-033 | Pegatina al completar una ronda. | M | Se guarda en colección; no se pierde nunca. |
| RF-034 | Cuaderno de campo con elementos descubiertos; tocar reproduce su audio. | M | Elementos no descubiertos aparecen en silueta y no son interactivos. |
| RF-035 | Pantalla de descanso tras 3 rondas seguidas (configurable). | S | No bloquea; se puede ignorar con un toque. |
| RF-036 | Sin rachas, ranking, monedas ni pérdidas. | M | Revisión de diseño en cada fase. |

### 2.5 Zona de adultos

| ID | Requisito | P | Criterio de aceptación |
|----|-----------|---|------------------------|
| RF-040 | Acceso protegido por puerta para adultos (mantener + suma). | M | Un niño de 5 años no accede en playtest (0/10). |
| RF-041 | Ajuste de volumen voz/efectos/música. | M | Persiste; efecto inmediato. |
| RF-042 | Recordatorio de descanso: off/10/15/20 min. | S | Respeta el valor guardado. |
| RF-043 | Opción «reducir movimiento». Por defecto sigue `prefers-reduced-motion`. | M | Animaciones sustituidas por fundidos. |
| RF-044 | Resumen de progreso por elemento. | S | Muestra nivel de maestría y rondas jugadas. |
| RF-045 | Exportar/importar progreso como archivo JSON local. | S | Archivo validado con Zod; importación inválida no altera datos. |
| RF-046 | Borrar todos los datos con doble confirmación. | M | Tras borrar, `localStorage` no contiene claves `pequenos-exploradores:*`. |
| RF-047 | Información de privacidad legible por adultos. | M | Texto indica «sin datos personales, sin red». |
| RF-048 | Control de instalación/actualización de la PWA. | S | La actualización solo se aplica desde aquí o al reiniciar la app. |

### 2.6 Persistencia

| ID | Requisito | P | Criterio de aceptación |
|----|-----------|---|------------------------|
| RF-050 | Guardado versionado y validado con Zod. | M | Ver [DATA-MODEL §4](DATA-MODEL.md#4-persistencia-versionada). |
| RF-051 | Migraciones encadenadas puras entre versiones. | M | Fixtures de cada versión migran a la actual en tests. |
| RF-052 | Copia de seguridad rotatoria y recuperación ante corrupción. | M | Con JSON corrupto el juego arranca con el *backup* o con estado limpio sin crashear. |
| RF-053 | Guardado con *debounce* y *flush* en `visibilitychange`/`pagehide`. | M | Cerrar la pestaña tras un acierto no pierde el acierto. |
| RF-054 | Funciona si `localStorage` no está disponible (memoria). | S | Aviso en zona de adultos; sin errores. |
| RF-055 | Datos de versión futura no se sobrescriben. | M | Modo solo lectura + aviso. |

### 2.7 Contenido

| ID | Requisito | P | Criterio de aceptación |
|----|-----------|---|------------------------|
| RF-060 | Catálogo de contenido en JSON validado con Zod en build y en carga. | M | Build falla si hay IDs duplicados o referencias a assets inexistentes. |
| RF-061 | Estructura de contenido por *locale* (`es` en v1). | S | Añadir un locale no requiere cambios de código. |
| RF-062 | 15 animales (ampliado desde 10, pendiente de aprobación) y 12 frutas (ampliado desde 10, pendiente de aprobación) en v1.0. | M | Ver [ASSET-MANIFEST](ASSET-MANIFEST.md). |

### 2.8 PWA

| ID | Requisito | P | Criterio de aceptación |
|----|-----------|---|------------------------|
| RF-070 | Instalable (manifest, iconos, `display: standalone`, `orientation: landscape`). | M | Lighthouse PWA instalable. |
| RF-071 | Precaché completo de la app y assets de v1. | M | Con red cortada tras primera carga, todas las rondas funcionan. |
| RF-072 | Actualización sin interrumpir una ronda. | M | El *service worker* nuevo queda *waiting* hasta confirmación adulta o reinicio. |

## 3. Requisitos no funcionales

| ID | Categoría | Requisito | Medida |
|----|-----------|-----------|--------|
| RNF-001 | Rendimiento | 60 fps en tablet gama media (≥ 2019). | p95 frame time ≤ 20 ms. |
| RNF-002 | Rendimiento | Primera carga online. | ≤ 5 s en 4G simulado (App shell interactiva). |
| RNF-003 | Rendimiento | Carga posterior desde caché. | ≤ 2 s hasta «Toca para empezar». |
| RNF-004 | Peso | Precaché total. | ≤ 20 MB; JS inicial ≤ 400 KB gzip. |
| RNF-005 | Latencia | Respuesta visual a un toque. | ≤ 100 ms. |
| RNF-006 | Memoria | Pico en ronda. | ≤ 250 MB en dispositivo de referencia. |
| RNF-010 | Usabilidad | Área táctil mínima. | ≥ 96 × 96 px CSS (recomendado 120). |
| RNF-011 | Usabilidad | Separación entre objetivos táctiles. | ≥ 24 px. |
| RNF-012 | Usabilidad | Toques accidentales: ignorar multitoque y ráfagas. | Un reto procesa un único toque por 400 ms. |
| RNF-013 | Accesibilidad | Contraste de UI de adultos. | WCAG 2.2 AA. |
| RNF-014 | Accesibilidad | Sin dependencia del color únicamente. | Revisión daltonismo. |
| RNF-015 | Accesibilidad | Sin parpadeos > 3 Hz. | Revisión de animaciones. |
| RNF-016 | Accesibilidad | Zona de adultos operable con teclado y lector de pantalla. | axe sin violaciones críticas. |
| RNF-020 | Privacidad | Cero peticiones de red a otros orígenes. | Test e2e que falla ante cualquier request externo. |
| RNF-021 | Privacidad | CSP estricta. | `default-src 'self'`; sin `unsafe-eval`. |
| RNF-022 | Privacidad | Solo claves `pequenos-exploradores:*` en `localStorage`; sin cookies. | Test e2e. |
| RNF-023 | Seguridad | Importación de JSON hostil no ejecuta código ni rompe el estado. | Test de fuzzing del esquema. |
| RNF-030 | Compatibilidad | Safari iOS/iPadOS ≥ 16.4, Chrome Android ≥ 110, Chrome/Edge/Firefox/Safari actuales. | Matriz de dispositivos. |
| RNF-031 | Compatibilidad | Audio: MP3/M4A + OGG con fallback. | Reproduce en toda la matriz. |
| RNF-040 | Mantenibilidad | Dominio puro sin dependencias de Phaser/React. | Regla de lint de importaciones. |
| RNF-041 | Mantenibilidad | Cobertura de dominio y persistencia. | ≥ 90 % líneas y ramas. |
| RNF-042 | Mantenibilidad | TypeScript `strict`, sin `any` implícito. | CI falla si no. |
| RNF-050 | Robustez | Una excepción no deja pantalla en blanco. | *Error boundary* con vuelta al mapa. |
| RNF-051 | Robustez | Sin pérdida de progreso por cierre brusco. | RF-053. |

## 4. Reglas de negocio

| ID | Regla |
|----|-------|
| BR-01 | Un reto siempre termina en acierto (con ayuda si hace falta). |
| BR-02 | Un acierto asistido no incrementa maestría. |
| BR-03 | La maestría nunca baja de 0 y, una vez introducido un elemento, un fallo aislado no la reduce de 1 a 0. |
| BR-04 | El objetivo de un reto nunca es igual al del reto anterior. |
| BR-05 | Las pegatinas obtenidas no se pierden jamás. |
| BR-06 | La voz nunca se solapa con otra voz; una nueva voz interrumpe la anterior con fundido de 80 ms. |
| BR-07 | Ninguna pantalla infantil requiere leer. |

## 5. Matriz de trazabilidad (resumen)

| Área | Requisitos | Documento principal |
|------|------------|---------------------|
| Diseño de juego | RF-010…036 | [GDD](GDD.md) |
| UX | RNF-010…016 | [UX-UI](UX-UI.md) |
| Datos | RF-050…055 | [DATA-MODEL](DATA-MODEL.md) |
| Arquitectura | RNF-040…042, CON-* | [ARCHITECTURE](ARCHITECTURE.md) |
| Assets | RF-060…062 | [ASSET-MANIFEST](ASSET-MANIFEST.md) |
| Verificación | todos | [TEST-PLAN](TEST-PLAN.md) |
