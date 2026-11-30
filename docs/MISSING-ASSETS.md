# Recursos de audio faltantes

> **Generado por `pnpm audit:assets --write-doc`.** No editar a mano.
> Estado: **56 de 71** grabaciones existen; **faltan 15**.

El juego declara estos MP3 en el catálogo (`content/es/*.json`) pero **no hay grabaciones reales todavía**.
Mientras falten, el botón de sonido no reproduce nada y muestra la marca «Audio faltante». Las pruebas usan
fixtures identificados (`tests/fixtures/audio/FIXTURE_ONLY_*.mp3`), que **nunca** se publican.

## Especificación de entrega (por archivo)

| Parámetro | Valor |
|-----------|-------|
| Formato | MP3, mono, 44,1 kHz, 96 kbps CBR |
| Duración | Onomatopeya ≤ 2,0 s · narración ≤ 4,5 s |
| Sonoridad | −16 LUFS integrados, pico real ≤ −1 dBTP |
| Recorte | Silencio inicial ≤ 50 ms; sin ruido de sala ni respiraciones audibles |
| Voz | Humana, cálida, ritmo pausado (no TTS). Onomatopeyas expresivas pero inteligibles |
| Ubicación | `public/assets/audio/animals/` o `public/assets/audio/fruits/`, nombre = clave + `.mp3` |
| Licencia | Cesión de derechos escrita; registrar en `source-assets/LICENSES.csv` |

## Archivos por grabar (15)

| Clave | Tipo | Texto a decir | Ruta |
|-------|------|---------------|------|
| `an_dog_name` | Narración / nombre | «El perro.» | `public/assets/audio/animals/an_dog_name.mp3` |
| `an_cat_name` | Narración / nombre | «El gato.» | `public/assets/audio/animals/an_cat_name.mp3` |
| `an_cow_name` | Narración / nombre | «La vaca.» | `public/assets/audio/animals/an_cow_name.mp3` |
| `an_duck_name` | Narración / nombre | «El pato.» | `public/assets/audio/animals/an_duck_name.mp3` |
| `an_sheep_name` | Narración / nombre | «La oveja.» | `public/assets/audio/animals/an_sheep_name.mp3` |
| `an_pig_name` | Narración / nombre | «El cerdo.» | `public/assets/audio/animals/an_pig_name.mp3` |
| `an_horse_name` | Narración / nombre | «El caballo.» | `public/assets/audio/animals/an_horse_name.mp3` |
| `an_rooster_name` | Narración / nombre | «El gallo.» | `public/assets/audio/animals/an_rooster_name.mp3` |
| `an_donkey_name` | Narración / nombre | «El burro.» | `public/assets/audio/animals/an_donkey_name.mp3` |
| `an_frog_name` | Narración / nombre | «La rana.» | `public/assets/audio/animals/an_frog_name.mp3` |
| `an_lion_name` | Narración / nombre | «El león.» | `public/assets/audio/animals/an_lion_name.mp3` |
| `an_hen_name` | Narración / nombre | «La gallina.» | `public/assets/audio/animals/an_hen_name.mp3` |
| `an_wolf_name` | Narración / nombre | «El lobo.» | `public/assets/audio/animals/an_wolf_name.mp3` |
| `an_bee_name` | Narración / nombre | «La abeja.» | `public/assets/audio/animals/an_bee_name.mp3` |
| `an_chick_name` | Narración / nombre | «El pollito.» | `public/assets/audio/animals/an_chick_name.mp3` |

Prioridad sugerida: primero las 6 onomatopeyas de las maquetas (perro, gato, vaca, cerdo, pato, oveja) y los nombres de
las 6 frutas de las maquetas (manzana, plátano, mango, piña, sandía, naranja).
