# GDD — Pequeños Exploradores

> Documento de diseño de juego. Versión 0.1 (borrador de planificación) · 2026-11-26
> Documentos relacionados: [REQUIREMENTS](REQUIREMENTS.md) · [UX-UI](UX-UI.md) · [DATA-MODEL](DATA-MODEL.md) · [ASSET-MANIFEST](ASSET-MANIFEST.md) · [ARCHITECTURE](ARCHITECTURE.md)

## 1. Visión

**Pequeños Exploradores** es un videojuego 2D, sin texto necesario para jugar, en el que niños de 5 años se convierten en exploradores que descubren el mundo a través del oído y la observación:

- **Animales:** el niño escucha la onomatopeya grabada de un animal («¡Muuu!») y toca al animal correcto.
- **Frutas:** el niño escucha una narración («Encuentra la manzana. Es roja y redonda») y toca la fruta correcta.

Funciona sin conexión una vez instalado (PWA), sin cuentas, sin anuncios, sin servidores y sin datos personales. El progreso vive solo en el dispositivo (`localStorage`).

### 1.1 Pilares de diseño

| # | Pilar | Consecuencia práctica |
|---|-------|-----------------------|
| P1 | **Escuchar primero** | Todo estímulo y toda instrucción son audio; el texto es solo para adultos. |
| P2 | **Sin fracaso** | No hay vidas, tiempo límite, puntuaciones negativas ni sonidos de «error». Siempre se termina acertando. |
| P3 | **Todo se toca** | Solo toques simples (tap). Sin arrastrar, mantener ni deslizar en el juego infantil. |
| P4 | **Calma** | Ritmo propio del niño, animaciones suaves, sin urgencia, sin mecánicas de retención. |
| P5 | **Privado por diseño** | Cero red en tiempo de juego, cero telemetría, cero identificadores personales. |

### 1.2 Público

- **Jugador:** niño/a de 5 años (4–6 tolerable). Pre-lector, motricidad fina en desarrollo, atención sostenida de 3–8 min, juego a menudo acompañado por un adulto.
- **Adulto cuidador:** instala, configura volumen y descansos, consulta progreso, borra datos. Accede por una «puerta para adultos».
- **Plataforma:** tablet y móvil (iPadOS/iOS Safari, Android Chrome) y escritorio. Orientación **horizontal** primero.
- **Idioma v1:** español neutro latinoamericano. Contenido preparado para otros locales (ver [ASSET-MANIFEST](ASSET-MANIFEST.md)).

### 1.3 Objetivos de aprendizaje

| Área | Objetivo observable |
|------|---------------------|
| Discriminación auditiva | Asociar una onomatopeya con su animal entre 3–4 opciones. |
| Vocabulario | Asociar el nombre hablado de una fruta con su imagen. |
| Atención a atributos | Usar pistas de color/forma («es amarilla y larga») para elegir. |
| Autonomía | Completar una ronda sin ayuda del adulto. |

No se promete ninguna eficacia pedagógica clínica; el juego es de refuerzo lúdico.

## 2. Fantasía y tono

El niño lleva una **mochila de explorador** y un **cuaderno de campo**. Una guía, **Pipa la tucana** (nombre y arte provisionales), habla con voz cálida, frases cortas y siempre positivas.

**Mundo (mapa):** dos zonas desbloqueadas desde el inicio.

- 🐄 **Granja Sonora** → modo Animales.
- 🍎 **Huerto Mágico** → modo Frutas.

Zonas futuras (post v1): Selva, Mar (ver [ROADMAP](ROADMAP.md)).

## 3. Bucle central

```mermaid
flowchart LR
    A[Mapa] --> B[Elegir zona]
    B --> C[Ronda de 5 retos]
    C --> D[Reto: escuchar y tocar]
    D --> E{¿Acierta?}
    E -- Sí --> F[Celebración + refuerzo del nombre/sonido]
    E -- No --> G[Ayuda gradual]
    G --> D
    F --> H{¿Quedan retos?}
    H -- Sí --> D
    H -- No --> I[Pegatina + cuaderno de campo]
    I --> A
```

- **Ronda:** 5 retos (~2–4 min).
- **Sesión:** tras 3 rondas seguidas, Pipa propone un descanso (configurable por adultos; nunca bloquea).

## 4. Modo Animales — «Escucha y encuentra»

### 4.1 Reto
1. Aparecen **3 tarjetas** de animales (4 en nivel 2) en una escena de granja.
2. Suena **una vez** la onomatopeya grabada del animal objetivo. Un botón grande con una oreja 👂 permite **repetirla** sin límite.
3. El niño toca una tarjeta.

### 4.2 Reglas de ayuda (aprendizaje sin error)

| Intento | Respuesta del juego |
|---------|--------------------|
| Acierto | Animal salta/baila, se repite su onomatopeya + voz: «¡Es la vaca! ¡Muuu!». |
| 1.er fallo | La tarjeta pulsada se mueve suave (sin sonido de error); Pipa: «¡Casi! Escucha otra vez». Se repite el sonido. |
| 2.º fallo | Tarjetas incorrectas se atenúan; la correcta **brilla y late**. |
| 3.er fallo | Pipa señala la correcta y la «toca» ella; cuenta como *asistido* (no suma maestría). |
| Inactividad 8 s | Se repite el sonido. 20 s: brilla la correcta. |

### 4.3 Niveles

| Nivel | Opciones | Distractores | Desbloqueo |
|-------|----------|--------------|------------|
| 1 | 3 | Animales de familias sonoras distintas | Inicio |
| 2 | 4 | Cualquiera del conjunto desbloqueado | 3 rondas con ≥ 80 % a la primera |

## 5. Modo Frutas — «Encuentra la fruta»

### 5.1 Reto
1. Aparece un **puesto del huerto** con 3–4 frutas.
2. Pipa narra una instrucción grabada. Botón de repetir narración siempre visible.
3. El niño toca la fruta.

### 5.2 Tipos de narración

| Tipo | Ejemplo | Nivel |
|------|---------|-------|
| A — Nombre | «Encuentra la manzana». | 1 |
| B — Nombre + pista | «Encuentra la manzana. Es roja y redonda». | 1–2 |
| C — Solo pista | «Busco algo amarillo y alargado…». | 3 (v1.1) |

Las pistas usan **color y forma** (nunca solo color: accesibilidad daltonismo; cada fruta es distinguible por silueta).

### 5.3 Ayudas y celebración
Mismas reglas de ayuda que en Animales. Al acertar: la fruta va a la cesta con animación y Pipa dice su nombre y una frase de refuerzo («¡La manzana! Es roja y crujiente»).

## 6. Progresión

- **Conjunto inicial:** 4 animales + 4 frutas.
- **Expansión:** cuando ≥ 70 % de los elementos desbloqueados alcanzan maestría ≥ 2, se añaden **2 elementos nuevos** (presentados primero con una mini-introducción sin reto).
- **Maestría por elemento (0–3 estrellas internas):** ver reglas en [DATA-MODEL §6](DATA-MODEL.md#6-reglas-de-maestría-y-selección).
- **Selección de retos:** 60 % en aprendizaje, 30 % repaso, 10 % nuevos; nunca el mismo objetivo dos retos seguidos.
- **Contenido v1:** 15 animales (ampliado desde 10, pendiente de aprobación) + 12 frutas (ampliado desde 10, pendiente de aprobación).

## 6b. Modo Memoria — «Encuentra las parejas» (implementado)

Mismas reglas para animales y frutas. Empieza con **4 parejas** (8 cartas boca abajo). Al descubrir una carta suena su grabación (onomatopeya del animal / nombre de la fruta). Con dos cartas descubiertas el tablero queda **bloqueado** hasta resolver la comparación: si coinciden se quedan boca arriba; si no, se tapan sin sonido de error ni penalización. La partida siempre termina. Estrellas: 1 por completar, 2 con ≤ 8 comparaciones fallidas, 3 con ≤ 3 (DATA-MODEL §3.1).

## 7. Recompensas

- **Estrellas por actividad (0–3)** con reglas separadas (adivina, memoria y explora; DATA-MODEL §3.1), **estrellas acumuladas** (mejor resultado de cada nivel, máx. 18; sin duplicar repeticiones) y **seis medallas**. Al terminar: resultados con estrellas animadas, confeti y **felicitación grabada** (`vo_praise_*`). La decisión «estrellas vs pegatinas» (C1) sigue abierta: las pegatinas siguen sin implementarse.

- **Pegatina** al terminar cada ronda (variable, de un álbum de 40).
- **Cuaderno de campo:** álbum visual de elementos descubiertos; tocar una entrada reproduce su sonido/nombre.
- **Prohibido:** rachas, ranking, monedas, tiendas, cuentas atrás, pérdida de recompensas, notificaciones push, recompensas aleatorias de pago (*loot boxes*).

## 8. Tono y guion de voz

Frases de 3–7 palabras, vocabulario de 5 años, entonación alegre. Nunca: «mal», «error», «incorrecto», «no».

| Situación | Ejemplos |
|-----------|----------|
| Inicio de ronda | «¡Vamos a explorar!» |
| Acierto | «¡Muy bien!», «¡Lo lograste!», «¡Eso es!» |
| Ánimo | «¡Casi! Escucha otra vez.», «¡Inténtalo otra vez!» |
| Fin de ronda | «¡Qué gran exploradora o explorador!» (se graban ambas variantes o forma neutra: «¡Qué gran explorador… y qué gran exploradora!») |
| Descanso | «¡A descansar un ratito!» |

El guion completo y grabable está en [ASSET-MANIFEST §6](ASSET-MANIFEST.md#6-guion-de-voz).

## 9. Zona de adultos

Acceso: icono discreto de engranaje + **puerta para adultos** (mantener 3 s dos esquinas + resolver una suma simple como `7 + 8`, mostrada como texto, imposible para un pre-lector).

Contenido: volúmenes (voz/efectos/música), recordatorio de descanso (off/10/15/20 min), reducir movimiento, progreso (resumen por elemento), exportar/importar progreso, borrar todo, instalar/actualizar app, información de privacidad.

## 10. Escenas

| Escena | Motor | Descripción |
|--------|-------|-------------|
| Arranque / «Toca para empezar» | React | Desbloquea audio (política de autoplay), saludo de Pipa. |
| Carga | React | Cesta que se llena. Precarga de assets de la zona. |
| Mapa | React/DOM | Dos zonas + cuaderno + engranaje. |
| Ronda Animales | Phaser | Reto de sonidos. |
| Ronda Frutas | Phaser | Reto de narración. |
| Recompensa | Phaser | Pegatina y cierre. |
| Cuaderno | React/DOM | Álbum. |
| Descanso | React/DOM | Pantalla tranquila. |
| Zona de adultos | React/DOM | Ajustes y datos. |

## 11. Dirección de arte y audio

- **Arte:** vectorial 2D plano, formas redondeadas, contornos suaves, paleta cálida con alto contraste entre fondo y elemento. Un elemento = una silueta inconfundible.
- **Animación:** squash & stretch ligero; duración 200–600 ms; respeta *reducir movimiento*.
- **Audio:** voz humana grabada (no TTS) para onomatopeyas y narración; música ambiente muy suave y opcional; efectos cortos. Jerarquía: voz > efectos > música (con *ducking*).

## 12. Cómo se mide el éxito

Sin telemetría. Se evalúa mediante **playtests presenciales** con consentimiento de tutores (ver [TEST-PLAN §9](TEST-PLAN.md#9-protocolo-de-playtest-con-niños)):

- ≥ 80 % de niños completan una ronda sin ayuda adulta.
- ≥ 70 % de aciertos a la primera tras 3 rondas en el conjunto inicial.
- 0 incidentes de frustración sostenida (llanto, abandono por enfado).

## 13. Fuera de alcance (v1)

Cuentas, multijugador, tienda, publicidad, analítica, sincronización en la nube, reconocimiento de voz, lectura de texto, chat, enlaces externos desde el área infantil, minijuegos de arrastrar, idiomas adicionales.
