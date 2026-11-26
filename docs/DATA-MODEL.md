# DATA-MODEL — Pequeños Exploradores

> Versión 0.1 · 2026-11-26. Dos familias de datos: **catálogo** (estático, empaquetado) y **guardado** (dinámico, `localStorage`, versionado). Todo esquema se define con Zod; aquí se especifica en forma de tablas y JSON de ejemplo.

## 1. Visión general

```mermaid
erDiagram
    CATALOG ||--o{ ANIMAL : contiene
    CATALOG ||--o{ FRUIT : contiene
    CATALOG ||--o{ STICKER : contiene
    CATALOG ||--o{ VOICE_LINE : contiene
    SAVEGAME ||--|| SETTINGS : incluye
    SAVEGAME ||--|| PROGRESS : incluye
    SAVEGAME ||--|| COLLECTION : incluye
    SAVEGAME ||--|| STATS : incluye
    PROGRESS ||--o{ ITEM_PROGRESS : "por elemento"
    ITEM_PROGRESS }o--|| ANIMAL : "refiere (itemId)"
    ITEM_PROGRESS }o--|| FRUIT : "refiere (itemId)"
    COLLECTION ||--o{ STICKER_OWNED : contiene
    STICKER_OWNED }o--|| STICKER : refiere
```

**Datos que NO existen jamás:** nombre, edad, fecha de nacimiento, foto, voz del niño, correo, ubicación, identificador de dispositivo/instalación, marcas de tiempo exactas de uso por minuto. Las marcas temporales guardadas se truncan a **día** (`YYYY-MM-DD`).

## 2. Catálogo (estático)

Ubicación: `content/<locale>/*.json`. Validado por Zod en build y en carga.

### 2.1 Animal
| Campo | Tipo | Regla |
|-------|------|-------|
| `id` | string | `^[a-z][a-z0-9-]{1,23}$`, único (p. ej. `cow`) |
| `kind` | `"animal"` | literal |
| `name` | string | Para adultos/cuaderno interno |
| `soundFamily` | enum | `low`, `high`, `bark`, `quack`, `buzz`, `roar`… (agrupa sonidos similares) |
| `habitat` | enum | `farm`, `jungle`, `sea`… |
| `assets.image` | string | Ruta/atlas-frame |
| `assets.sound` | string | Clave de audio (onomatopeya) |
| `assets.nameVoice` | string | Clave de voz del nombre |
| `introOrder` | int ≥ 1 | Orden de desbloqueo |
| `locale` | string | `es` |

```json
{ "id": "cow", "kind": "animal", "name": "Vaca", "soundFamily": "low",
  "habitat": "farm", "introOrder": 3,
  "assets": { "image": "animals/cow", "sound": "an_cow_onoma", "nameVoice": "an_cow_name" } }
```

> **Implementado:** `content/es/animals.json` y `fruits.json` con la envoltura `{ schemaVersion: 1, locale: "es", items: [...] }`, validados por `src/content/schema.ts` (Zod estricto; ids únicos, `introOrder` 1..n, convención de claves de audio, ≥ 3 familias sonoras). Se añadió `script` (texto que debe decir cada grabación) a animales y frutas, y `nameVoice` a las frutas.

### 2.2 Fruta
| Campo | Tipo | Regla |
|-------|------|-------|
| `id` | string | igual que animal (`apple`) |
| `kind` | `"fruit"` | literal |
| `name` | string | |
| `color` | enum | `red`, `yellow`, `orange`, `green`, `purple`… |
| `shape` | enum | `round`, `long`, `crescent`, `pear`, `cluster`… |
| `assets.image` | string | |
| `assets.narrations[]` | array | `{ type: "A"\|"B"\|"C", voice: string }`; mínimo A y B |
| `introOrder` | int | |

```json
{ "id": "banana", "kind": "fruit", "name": "Plátano", "color": "yellow", "shape": "long",
  "introOrder": 2,
  "assets": { "image": "fruits/banana",
    "narrations": [ { "type": "A", "voice": "fr_banana_nA" },
                    { "type": "B", "voice": "fr_banana_nB" } ] } }
```

### 2.3 Pegatina y línea de voz
- `Sticker`: `{ id, image, rarity: "common"|"special", unlockedBy: "round"|"mastery:<itemId>" }`.
- `VoiceLine`: `{ id, category: "greeting"|"praise"|"encourage"|"hint"|"rest"|"end", audio, variantGroup }` (para rotar variantes sin repetir).

### 2.4 Validaciones de catálogo (bloquean el build)
1. IDs únicos por tipo; `introOrder` sin huecos ni duplicados dentro de cada tipo.
2. Cada ruta de asset existe y cumple formato/peso ([ASSET-MANIFEST](ASSET-MANIFEST.md)).
3. Cada fruta tiene narración A y B.
4. Cada animal tiene sonido y voz de nombre.
5. ≥ 4 elementos con `introOrder ≤ 4` por modo (conjunto inicial).
6. Existen suficientes distractores de familias distintas para el nivel 1.

## 3. Guardado (`SaveGame`)

### 3.1 Esquema v1

| Campo | Tipo | Regla / valor por defecto |
|-------|------|---------------------------|
| `schemaVersion` | `1` | Entero positivo |
| `appVersion` | string | Semver de la app que escribió |
| `createdDay` | `YYYY-MM-DD` | Día de primera ejecución |
| `updatedDay` | `YYYY-MM-DD` | Último guardado |
| `settings.voiceVolume` | 0–1 | 0.8 |
| `settings.sfxVolume` | 0–1 | 0.6 |
| `settings.musicVolume` | 0–1 | 0.3 |
| `settings.reducedMotion` | `"system"\|"on"\|"off"` | `"system"` |
| `settings.breakReminderMin` | `0\|10\|15\|20` | 15 |
| `settings.supportSubtitles` | boolean | false |
| `settings.locale` | string | `"es"` |
| `progress.items` | `Record<itemId, ItemProgress>` | `{}` |
| `progress.unlocked.animals` | `string[]` | 4 iniciales |
| `progress.unlocked.fruits` | `string[]` | 4 iniciales |
| `progress.modes.animals` | `{ level: 1\|2, roundsCompleted: int }` | `{1,0}` |
| `progress.modes.fruits` | `{ level: 1\|2, roundsCompleted: int }` | `{1,0}` |
| `progress.introSeen` | `string[]` | itemIds con mini-introducción vista |
| `collection.stickers` | `{ id, earnedDay }[]` | `[]` |
| `stats.roundsPlayed` | int | 0 |
| `stats.totalPlayMinutes` | int | 0 (agregado, sin granularidad) |

`ItemProgress`: `{ box: 0..3, seen: int, firstTry: int, assisted: int, lastSeenDay: YYYY-MM-DD }`.

```json
{
  "schemaVersion": 1, "appVersion": "1.0.0",
  "createdDay": "2026-12-20", "updatedDay": "2026-12-21",
  "settings": { "voiceVolume": 0.8, "sfxVolume": 0.6, "musicVolume": 0.3,
                "reducedMotion": "system", "breakReminderMin": 15,
                "supportSubtitles": false, "locale": "es" },
  "progress": {
    "items": { "cow": { "box": 2, "seen": 6, "firstTry": 4, "assisted": 0, "lastSeenDay": "2026-12-21" } },
    "unlocked": { "animals": ["dog","cat","cow","duck"], "fruits": ["apple","banana","orange","strawberry"] },
    "modes": { "animals": { "level": 1, "roundsCompleted": 3 }, "fruits": { "level": 1, "roundsCompleted": 1 } },
    "introSeen": ["dog","cat","cow","duck","apple","banana","orange","strawberry"]
  },
  "collection": { "stickers": [ { "id": "st_001", "earnedDay": "2026-12-21" } ] },
  "stats": { "roundsPlayed": 4, "totalPlayMinutes": 14 }
}
```

## 4. Persistencia versionada

### 4.1 Claves de `localStorage`

| Clave | Contenido |
|-------|-----------|
| `pe:save` | Sobre (*envelope*) con el guardado actual |
| `pe:save:backup` | Último guardado válido anterior (rotación) |
| `pe:save:corrupt` | Último dato irrecuperable aislado para diagnóstico del adulto (se purga al borrar datos) |
| `pe:meta` | `{ "schemaVersion": n }` lectura rápida |

Prefijo `pe:` exclusivo (RNF-022). Sin cookies ni `sessionStorage`/IndexedDB para datos.

### 4.2 Sobre (*envelope*)
```json
{ "v": 1, "savedAt": "2026-12-21", "hash": "fnv1a:9c1f…", "data": { /* SaveGame */ } }
```
`hash` detecta truncados/ediciones accidentales (no es seguridad). Peso esperado < 20 KB.

### 4.3 Algoritmo de carga

```mermaid
flowchart TD
    A[Leer pe:save] --> B{¿Existe?}
    B -- No --> N[Crear SaveGame por defecto]
    B -- Sí --> C[JSON.parse]
    C -- Falla --> R[Probar backup]
    C --> D{v > versión actual?}
    D -- Sí --> RO[Modo solo lectura<br/>no sobrescribir<br/>aviso adultos]
    D -- No --> E[Migrar v→v+1… hasta actual]
    E --> F{Hash y Zod válidos?}
    F -- Sí --> OK[Hidratar stores]
    F -- No --> R
    R --> G{Backup válido?}
    G -- Sí --> OK
    G -- No --> Q[Aislar en pe:save:corrupt<br/>crear por defecto<br/>aviso adultos]
    N --> OK
    Q --> OK
```

### 4.4 Algoritmo de guardado
1. Construir `SaveGame` desde los stores (`settings`, `progress`, `collection`, `stats`).
2. Validar con Zod (si falla: no escribir, conservar último bueno, registrar error local).
3. Si hay `pe:save` válido → copiarlo a `pe:save:backup`.
4. Escribir `pe:save` y `pe:meta`.
5. Capturar `QuotaExceededError`/`SecurityError` → modo memoria + aviso a adultos.

Disparadores: *debounce* 500 ms tras cambios, *flush* inmediato en `visibilitychange` (hidden) y `pagehide`, y tras cerrar ronda.

### 4.5 Migraciones

- Cada migración es una **función pura** `migrate_vN_to_vN+1(data: unknown): unknown` registrada en una lista ordenada.
- Cada versión conserva su esquema Zod (`SaveGameV1`, `SaveGameV2`…) para validar entrada y salida.
- Reglas: nunca borrar datos de progreso sin sustituto; campos nuevos con valor por defecto; renombres explícitos; incrementar `schemaVersion` solo si cambia la forma.
- Cada migración tiene **fixtures** de entrada reales en `tests/fixtures/saves/vN.json` y test de ida (migrar) y de idempotencia (validar tras migrar).
- Política de compatibilidad: la app lee todas las versiones anteriores; nunca escribe versiones inferiores.
- Versión futura desconocida → solo lectura (RF-055).

| Versión | Cambio | Estado |
|---------|--------|--------|
| 1 | Esquema inicial | Diseño |
| 2+ | Reservado (p. ej. nuevas zonas, nivel 3 de frutas) | — |

### 4.6 Exportar / importar
- Exporta un archivo `pequenos-exploradores-AAAA-MM-DD.json` con el sobre completo. Se genera localmente (`Blob`), sin red.
- Importa: límite 256 KB → `JSON.parse` → Zod `.strict()` → migrar → vista previa en zona de adultos → confirmar → escritura atómica (con *backup* del actual).
- El archivo no contiene datos personales (ver §1).

### 4.7 Borrado
«Borrar todo» elimina todas las claves `pe:*` y reinicia stores. Requiere puerta de adultos + doble confirmación.

## 5. Datos de sesión (no persistidos)

`Round { id, mode, challenges: Challenge[], index, startedAtMs }` · `Challenge { targetId, optionIds[], narrationType?, attempts: [] , result? }` · `sessionRoundsInRow`, `sessionStartMs`. Se pierden al cerrar; el progreso ya consolidado queda guardado tras cada reto resuelto (actualización de `ItemProgress`) y tras cada ronda (pegatina, desbloqueos).

## 6. Reglas de maestría y selección

### 6.1 Cajas de maestría (`box` 0–3)

| Resultado del reto | Efecto sobre `box` |
|--------------------|--------------------|
| Acierto a la primera | `+1` (máx. 3) |
| Acierto tras 1 fallo (sin ayuda fuerte) | sin cambio |
| Asistido (2+ fallos o ayuda mostrada) | sin cambio |
| 2+ fallos y ayuda completa | `−1` solo si `box ≥ 2` (BR-03: nunca de 1 a 0 por un fallo aislado) |

`seen`, `firstTry`, `assisted` se incrementan siempre según el caso.

### 6.2 Selección del objetivo

- Pesos por caja: `box 0 → 5`, `1 → 3`, `2 → 2`, `3 → 1`.
- Mezcla por ronda (5 retos): ~60 % elementos con `box ≤ 1`, ~30 % con `box ≥ 2` (repaso), ~10 % recién desbloqueados.
- Restricción: el objetivo no puede coincidir con el del reto anterior (BR-04) ni repetirse más de 2 veces por ronda.
- Aleatoriedad con *PRNG* inyectable y semilla (tests deterministas).

### 6.3 Distractores
- Del conjunto desbloqueado, sin duplicados, sin el objetivo.
- Nivel 1 (animales): distinta `soundFamily`. Frutas: distinta `color` o `shape` al objetivo cuando exista alternativa.
- Si el conjunto desbloqueado es insuficiente → relajar la restricción (nunca generar menos de 3 opciones).

### 6.4 Desbloqueo
- **Elementos:** cuando ≥ 70 % de los elementos desbloqueados del modo tienen `box ≥ 2`, se añaden los 2 siguientes por `introOrder` (máx. 10 por modo en v1).
- **Nivel 2:** 3 rondas consecutivas con ≥ 80 % a la primera.
- **Pegatinas:** 1 por ronda completada (selección sin repetición hasta agotar el álbum) + 1 especial al llegar a `box 3` por primera vez en un elemento.

## 7. Invariantes (verificados por tests de propiedades)

1. `0 ≤ box ≤ 3` siempre.
2. `unlocked ⊆ catálogo` y `introOrder` de lo desbloqueado forma un prefijo contiguo.
3. Toda pegatina en `collection` existe en el catálogo y no hay duplicados.
4. `firstTry + assisted ≤ seen`.
5. `schemaVersion` del guardado escrito = versión actual de la app.
6. Cualquier `SaveGame` aceptado por Zod es utilizable por el dominio sin excepciones.
