# ROADMAP — Pequeños Exploradores

> Versión 0.1 · 2026-11-26. Las fechas son **estimaciones** para un equipo pequeño (1–2 desarrolladores + apoyo de arte/audio); sirven para ordenar, no para comprometer.

## 1. Visión por fases

```mermaid
gantt
    title Plan estimado (v1.0)
    dateFormat  YYYY-MM-DD
    axisFormat  %d %b
    section Fundaciones
    F0 Preproducción y spikes        :f0, 2026-12-07, 10d
    section Núcleo
    F1 Dominio + persistencia        :f1, after f0, 14d
    section Vertical slice
    F2 Modo Animales jugable         :f2, after f1, 14d
    section Contenido
    F3 Modo Frutas                   :f3, after f2, 10d
    section Experiencia
    F4 Progresión, recompensas, adultos :f4, after f3, 14d
    section Calidad
    F5 PWA, accesibilidad, rendimiento :f5, after f4, 10d
    section Lanzamiento
    F6 Contenido final, playtests, v1.0 :f6, after f5, 14d
```

Los *assets* (arte y grabaciones) corren en paralelo desde F1 (ver §3).

## 2. Fases

### F0 — Preproducción y spikes

> **Estado:** scaffold, CI mínimo y spike 1 (Phaser en React) **hechos** — ver [PHASE-1-REPORT](PHASE-1-REPORT.md). Pendientes: spikes 2–4 (audio iOS/Android, PWA offline, toques), gray-box y piloto de voz.
**Objetivo:** eliminar riesgos técnicos y de producción antes de construir.

- Scaffold Vite + React + TS (`strict`) + Tailwind + Zustand + Zod + Phaser + plugin PWA, con **versiones verificadas en la documentación vigente** y fijadas.
- Spike 1: Phaser dentro de React (montaje/desmontaje limpio, `Scale.FIT`, 1280×720).
- Spike 2: audio en iOS Safari y Android Chrome (desbloqueo, interrupciones, interruptor de silencio, segundo plano).
- Spike 3: PWA offline real (precaché de ~15 MB) en iPad y Android; actualización `prompt`.
- Spike 4: toques en tablet (multitoque, gestos del borde, `touch-action`).
- Prototipo de papel / *gray-box* de un reto con 2 animales y audio provisional.
- Piloto de **grabación de voz** (1 animal + 1 fruta) con loudness y exportación completos.
- CI mínimo: typecheck, lint, tests, build.

**Salida:** informe de spikes, decisiones ADR confirmadas, pipeline de audio probado, CI verde.

### F1 — Dominio y persistencia
- Dominio puro: generador de retos, máquina de estados, maestría, selección, desbloqueos, recompensas.
- Catálogo + esquemas Zod + `validate-content`.
- Capa de storage: sobre, hash, backup, migraciones (v1), modo memoria, solo lectura, import/export.
- Stores Zustand y suscripción de guardado.
- Tests unitarios y de propiedades; fixtures de guardados.

**Salida:** cobertura ≥ 90 % en dominio y storage; CLI/script de simulación de rondas con semilla.

### F2 — Vertical slice: modo Animales
- Pantallas Start, Carga, Mapa (provisional), `GameHost`, `AnimalRoundScene`.
- `AudioService` completo (canales, ducking, prioridad de voz).
- 4 animales con arte y audio definitivos; ayudas graduales; botón repetir; casa.
- Primer playtest informal (3–5 niños) para validar comprensión y ergonomía.

**Salida:** ronda de Animales completa, jugable offline en tablet; hallazgos de playtest registrados.

### F3 — Modo Frutas
- `FruitRoundScene` reutilizando el motor de ronda.
- 4 frutas iniciales con narraciones A y B; cesta y celebración.
- Revisión de daltonismo y de pistas.

**Salida:** dos modos jugables con el conjunto inicial.

### F4 — Progresión, recompensas y zona de adultos
- Desbloqueos, mini-introducciones, nivel 2.
- Pegatinas, pantalla de recompensa, cuaderno de campo.
- Descanso configurable.
- Zona de adultos: puerta, ajustes, progreso, exportar/importar, borrar, privacidad.
- Pipa animada (versión final).

**Salida:** experiencia completa con contenido inicial; todos los RF «Must» implementados.

### F5 — PWA, accesibilidad y rendimiento
- Manifest, iconos, instalación, actualización controlada, aviso de purga de Safari.
- Auditoría de accesibilidad (axe, teclado, daltonismo, *reducir movimiento*).
- Optimización: atlas, *code-splitting*, memoria, 60 fps en dispositivo de referencia.
- CSP y verificación de cero red externa (e2e).
- Lighthouse PWA/Performance/Accessibility ≥ 90.

**Salida:** presupuestos RNF cumplidos; e2e verde en la matriz de navegadores.

### F6 — Contenido final, playtests y lanzamiento v1.0
- Resto de contenido hasta 10 animales + 10 frutas, 40 pegatinas, música y efectos finales.
- Playtests formales con consentimiento (≥ 10 niños de 5 años) según [TEST-PLAN §9](TEST-PLAN.md#9-protocolo-de-playtest-con-niños).
- Corrección de hallazgos, regresión completa, auditoría de licencias.
- Revisión legal de privacidad y, si aplica, requisitos de tienda/hosting.
- Despliegue estático con cabeceras de seguridad.

**Salida:** v1.0 etiquetada; checklist de lanzamiento firmado.

## 3. Pistas paralelas

| Pista | F0 | F1 | F2 | F3 | F4 | F5 | F6 |
|-------|----|----|----|----|----|----|----|
| Arte | Estilo y guía | 4 animales | Fondos granja | 4 frutas | Pipa, pegatinas, UI | Pulido | Resto + atlas finales |
| Audio | Piloto | Guion final | Animales 1–4 | Frutas 1–4 | Voz general, SFX | Mezcla | Resto + música |
| Diseño | Prototipo | Reglas | Ajuste ayudas | Pistas | Adultos | Accesibilidad | Playtests |

## 4. Hitos

| Hito | Fase | Criterio |
|------|------|----------|
| M0 «Se puede» | F0 | Spikes superados, CI verde |
| M1 «Se simula» | F1 | Simulación de rondas con dominio probado |
| M2 «Se juega» | F2 | Ronda de Animales jugable y testeada con niños |
| M3 «Dos modos» | F3 | Animales + Frutas |
| M4 «Completo» | F4 | Todos los Must implementados |
| M5 «Sólido» | F5 | RNF cumplidos |
| M6 «v1.0» | F6 | Playtests aprobados, lanzamiento |

## 5. Definition of Done (por historia)

1. Cumple sus criterios de aceptación en [REQUIREMENTS](REQUIREMENTS.md).
2. Tests (unitarios/integración/e2e) añadidos y en verde.
3. Sin `any`, sin `console.log`, sin dependencias nuevas sin ADR.
4. Documentación afectada actualizada.
5. Sin peticiones de red externas, sin datos personales.
6. Revisado en un dispositivo táctil real cuando toca la interacción.

## 6. Riesgos

| ID | Riesgo | Prob. | Impacto | Mitigación |
|----|--------|:----:|:------:|------------|
| R1 | Política de audio/autoplay y silenciado en iOS | Alta | Alto | Spike en F0; botón de arranque; aviso a adultos; pista visual siempre |
| R2 | Purga de caché/`localStorage` en Safari | Media | Alto | PWA instalada, `storage.persist()`, exportar/importar, copia de seguridad |
| R3 | Calidad de grabaciones (ruido, claridad) | Media | Alto | Piloto en F0, checklist, escucha en tablet |
| R4 | Demasiada dificultad o frustración | Media | Alto | Ayudas graduales, playtests tempranos (F2) |
| R5 | Rendimiento en tablets antiguas | Media | Medio | Presupuestos, atlas, un solo juego Phaser, *fallback* de partículas |
| R6 | Niños salen de la app / abren zona de adultos | Media | Medio | Puerta de adultos, PWA standalone, sin enlaces |
| R7 | Cambios de API en dependencias | Baja | Medio | Versiones fijas, verificar documentación antes de actualizar |
| R8 | Licencias de arte/audio | Baja | Alto | `LICENSES.csv` y CI |
| R9 | Presupuesto de peso excedido | Media | Medio | `audit-assets` en CI, compresión |
| R10 | Cumplimiento normativo infantil | Baja | Alto | Diseño sin datos + revisión legal pre-lanzamiento |

## 7. Decisiones abiertas

| # | Pregunta | Fase límite |
|---|----------|-------------|
| D1 | Nombre y diseño definitivo de la guía (Pipa) | F2 |
| D2 | Género neutro en frases de la guía («explorador/a») | F2 |
| D3 | ¿Voz de locutora, locutor o ambos? | F0 |
| D4 | ~~¿Phaser 3 o 4?~~ **Resuelta: Phaser 4** (ADR-012) | — |
| D5 | Hosting y dominio | F5 |
| D6 | ¿Subtítulos de apoyo para adultos en v1 o v1.1? | F4 |
| D7 | Publicación en tiendas (PWA envuelta) vs solo web | F6 |

## 8. Más allá de v1.0 (ideas, sin compromiso)

- v1.1: narración tipo C (solo pista), más animales/frutas, sonidos reales de animales además de onomatopeyas.
- v1.2: nuevas zonas (Selva, Mar), nuevo locale (inglés).
- v2: modo «parejas» sonido-imagen, arrastrar a la cesta, cuaderno con curiosidades.
- Siempre sujeto a CON-01…07: nada de cuentas, red ni datos personales.
