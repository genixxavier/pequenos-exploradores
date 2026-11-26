# Recursos de audio faltantes

> **Generado por `pnpm audit:assets --write-doc`.** No editar a mano.
> Estado: **0 de 63** grabaciones existen; **faltan 63**.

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

## Archivos por grabar (63)

| Clave | Tipo | Texto a decir | Ruta |
|-------|------|---------------|------|
| `an_dog_onoma` | Onomatopeya | «¡Guau guau!» | `public/assets/audio/animals/an_dog_onoma.mp3` |
| `an_dog_name` | Narración / nombre | «El perro.» | `public/assets/audio/animals/an_dog_name.mp3` |
| `an_cat_onoma` | Onomatopeya | «¡Miau!» | `public/assets/audio/animals/an_cat_onoma.mp3` |
| `an_cat_name` | Narración / nombre | «El gato.» | `public/assets/audio/animals/an_cat_name.mp3` |
| `an_cow_onoma` | Onomatopeya | «¡Muuu!» | `public/assets/audio/animals/an_cow_onoma.mp3` |
| `an_cow_name` | Narración / nombre | «La vaca.» | `public/assets/audio/animals/an_cow_name.mp3` |
| `an_duck_onoma` | Onomatopeya | «¡Cuac cuac!» | `public/assets/audio/animals/an_duck_onoma.mp3` |
| `an_duck_name` | Narración / nombre | «El pato.» | `public/assets/audio/animals/an_duck_name.mp3` |
| `an_sheep_onoma` | Onomatopeya | «¡Beee!» | `public/assets/audio/animals/an_sheep_onoma.mp3` |
| `an_sheep_name` | Narración / nombre | «La oveja.» | `public/assets/audio/animals/an_sheep_name.mp3` |
| `an_pig_onoma` | Onomatopeya | «¡Oink oink!» | `public/assets/audio/animals/an_pig_onoma.mp3` |
| `an_pig_name` | Narración / nombre | «El cerdo.» | `public/assets/audio/animals/an_pig_name.mp3` |
| `an_horse_onoma` | Onomatopeya | «¡Iiiijiii!» | `public/assets/audio/animals/an_horse_onoma.mp3` |
| `an_horse_name` | Narración / nombre | «El caballo.» | `public/assets/audio/animals/an_horse_name.mp3` |
| `an_rooster_onoma` | Onomatopeya | «¡Quiquiriquí!» | `public/assets/audio/animals/an_rooster_onoma.mp3` |
| `an_rooster_name` | Narración / nombre | «El gallo.» | `public/assets/audio/animals/an_rooster_name.mp3` |
| `an_donkey_onoma` | Onomatopeya | «¡Iáaa, iáaa!» | `public/assets/audio/animals/an_donkey_onoma.mp3` |
| `an_donkey_name` | Narración / nombre | «El burro.» | `public/assets/audio/animals/an_donkey_name.mp3` |
| `an_frog_onoma` | Onomatopeya | «¡Croac croac!» | `public/assets/audio/animals/an_frog_onoma.mp3` |
| `an_frog_name` | Narración / nombre | «La rana.» | `public/assets/audio/animals/an_frog_name.mp3` |
| `an_lion_onoma` | Onomatopeya | «¡Roaaar!» | `public/assets/audio/animals/an_lion_onoma.mp3` |
| `an_lion_name` | Narración / nombre | «El león.» | `public/assets/audio/animals/an_lion_name.mp3` |
| `an_elephant_onoma` | Onomatopeya | «¡Pruuu!» | `public/assets/audio/animals/an_elephant_onoma.mp3` |
| `an_elephant_name` | Narración / nombre | «El elefante.» | `public/assets/audio/animals/an_elephant_name.mp3` |
| `an_monkey_onoma` | Onomatopeya | «¡Uh uh ah ah!» | `public/assets/audio/animals/an_monkey_onoma.mp3` |
| `an_monkey_name` | Narración / nombre | «El mono.» | `public/assets/audio/animals/an_monkey_name.mp3` |
| `an_bee_onoma` | Onomatopeya | «¡Bzzz!» | `public/assets/audio/animals/an_bee_onoma.mp3` |
| `an_bee_name` | Narración / nombre | «La abeja.» | `public/assets/audio/animals/an_bee_name.mp3` |
| `an_chick_onoma` | Onomatopeya | «¡Pío pío!» | `public/assets/audio/animals/an_chick_onoma.mp3` |
| `an_chick_name` | Narración / nombre | «El pollito.» | `public/assets/audio/animals/an_chick_name.mp3` |
| `fr_apple_name` | Narración / nombre | «La manzana.» | `public/assets/audio/fruits/fr_apple_name.mp3` |
| `fr_apple_nA` | Narración / nombre | «Encuentra la manzana.» | `public/assets/audio/fruits/fr_apple_nA.mp3` |
| `fr_apple_nB` | Narración / nombre | «Encuentra la manzana. Es roja y redonda.» | `public/assets/audio/fruits/fr_apple_nB.mp3` |
| `fr_banana_name` | Narración / nombre | «El plátano.» | `public/assets/audio/fruits/fr_banana_name.mp3` |
| `fr_banana_nA` | Narración / nombre | «Encuentra el plátano.» | `public/assets/audio/fruits/fr_banana_nA.mp3` |
| `fr_banana_nB` | Narración / nombre | «Encuentra el plátano. Es amarillo y alargado.» | `public/assets/audio/fruits/fr_banana_nB.mp3` |
| `fr_orange_name` | Narración / nombre | «La naranja.» | `public/assets/audio/fruits/fr_orange_name.mp3` |
| `fr_orange_nA` | Narración / nombre | «Encuentra la naranja.» | `public/assets/audio/fruits/fr_orange_nA.mp3` |
| `fr_orange_nB` | Narración / nombre | «Encuentra la naranja. Es naranja y redonda.» | `public/assets/audio/fruits/fr_orange_nB.mp3` |
| `fr_strawberry_name` | Narración / nombre | «La fresa.» | `public/assets/audio/fruits/fr_strawberry_name.mp3` |
| `fr_strawberry_nA` | Narración / nombre | «Encuentra la fresa.» | `public/assets/audio/fruits/fr_strawberry_nA.mp3` |
| `fr_strawberry_nB` | Narración / nombre | «Encuentra la fresa. Es roja y tiene puntitos.» | `public/assets/audio/fruits/fr_strawberry_nB.mp3` |
| `fr_grapes_name` | Narración / nombre | «Las uvas.» | `public/assets/audio/fruits/fr_grapes_name.mp3` |
| `fr_grapes_nA` | Narración / nombre | «Encuentra las uvas.» | `public/assets/audio/fruits/fr_grapes_nA.mp3` |
| `fr_grapes_nB` | Narración / nombre | «Encuentra las uvas. Son moradas y vienen en racimo.» | `public/assets/audio/fruits/fr_grapes_nB.mp3` |
| `fr_watermelon_name` | Narración / nombre | «La sandía.» | `public/assets/audio/fruits/fr_watermelon_name.mp3` |
| `fr_watermelon_nA` | Narración / nombre | «Encuentra la sandía.» | `public/assets/audio/fruits/fr_watermelon_nA.mp3` |
| `fr_watermelon_nB` | Narración / nombre | «Encuentra la sandía. Es verde por fuera y roja por dentro.» | `public/assets/audio/fruits/fr_watermelon_nB.mp3` |
| `fr_pear_name` | Narración / nombre | «La pera.» | `public/assets/audio/fruits/fr_pear_name.mp3` |
| `fr_pear_nA` | Narración / nombre | «Encuentra la pera.» | `public/assets/audio/fruits/fr_pear_nA.mp3` |
| `fr_pear_nB` | Narración / nombre | «Encuentra la pera. Es verde y tiene forma de gota.» | `public/assets/audio/fruits/fr_pear_nB.mp3` |
| `fr_pineapple_name` | Narración / nombre | «La piña.» | `public/assets/audio/fruits/fr_pineapple_name.mp3` |
| `fr_pineapple_nA` | Narración / nombre | «Encuentra la piña.» | `public/assets/audio/fruits/fr_pineapple_nA.mp3` |
| `fr_pineapple_nB` | Narración / nombre | «Encuentra la piña. Tiene hojas verdes arriba.» | `public/assets/audio/fruits/fr_pineapple_nB.mp3` |
| `fr_lemon_name` | Narración / nombre | «El limón.» | `public/assets/audio/fruits/fr_lemon_name.mp3` |
| `fr_lemon_nA` | Narración / nombre | «Encuentra el limón.» | `public/assets/audio/fruits/fr_lemon_nA.mp3` |
| `fr_lemon_nB` | Narración / nombre | «Encuentra el limón. Es amarillo y muy ácido.» | `public/assets/audio/fruits/fr_lemon_nB.mp3` |
| `fr_cherry_name` | Narración / nombre | «Las cerezas.» | `public/assets/audio/fruits/fr_cherry_name.mp3` |
| `fr_cherry_nA` | Narración / nombre | «Encuentra las cerezas.» | `public/assets/audio/fruits/fr_cherry_nA.mp3` |
| `fr_cherry_nB` | Narración / nombre | «Encuentra las cerezas. Son rojas y van de dos en dos.» | `public/assets/audio/fruits/fr_cherry_nB.mp3` |
| `fr_mango_name` | Narración / nombre | «El mango.» | `public/assets/audio/fruits/fr_mango_name.mp3` |
| `fr_mango_nA` | Narración / nombre | «Encuentra el mango.» | `public/assets/audio/fruits/fr_mango_nA.mp3` |
| `fr_mango_nB` | Narración / nombre | «Encuentra el mango. Es naranja y dulce.» | `public/assets/audio/fruits/fr_mango_nB.mp3` |

Prioridad sugerida: primero las 6 onomatopeyas de las maquetas (perro, gato, vaca, cerdo, pato, oveja) y los nombres de
las 6 frutas de las maquetas (manzana, plátano, mango, piña, sandía, naranja).
