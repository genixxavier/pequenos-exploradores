/**
 * Audita los recursos de audio declarados por el catálogo.
 *  - Lista los MP3 que FALTAN en public/assets/audio (recursos por grabar).
 *  - Falla siempre si hay un fixture de pruebas dentro de public/.
 *  - `--strict` falla también si falta algún MP3 real.
 *  - `--write-doc` regenera docs/MISSING-ASSETS.md.
 * Uso: pnpm audit:assets [--strict] [--write-doc]
 */
import { existsSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildAudioManifest, catalog, recordingScripts } from '../src/content/index';

const root = process.cwd();
const strict = process.argv.includes('--strict');
const writeDoc = process.argv.includes('--write-doc');

const manifest = buildAudioManifest(catalog, '/');
const scripts = recordingScripts(catalog);
const fileOf = (url: string) => resolve(root, 'public', url.replace(/^\//, ''));

const missing = manifest.filter((a) => !existsSync(fileOf(a.url)));
const present = manifest.length - missing.length;

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const leaked = walk(resolve(root, 'public')).filter((f) => /fixture/i.test(f));

const label = (cat: string) => (cat === 'onomatopoeia' ? 'Onomatopeya' : 'Narración / nombre');

if (writeDoc) {
  const rows = missing
    .map(
      (a) =>
        `| \`${a.key}\` | ${label(a.category)} | «${scripts.get(a.key) ?? ''}» | \`public${a.url}\` |`,
    )
    .join('\n');
  const doc = `# Recursos de audio faltantes

> **Generado por \`pnpm audit:assets --write-doc\`.** No editar a mano.
> Estado: **${present} de ${manifest.length}** grabaciones existen; **faltan ${missing.length}**.

El juego declara estos MP3 en el catálogo (\`content/es/*.json\`) pero **no hay grabaciones reales todavía**.
Mientras falten, el botón de sonido no reproduce nada y muestra la marca «Audio faltante». Las pruebas usan
fixtures identificados (\`tests/fixtures/audio/FIXTURE_ONLY_*.mp3\`), que **nunca** se publican.

## Especificación de entrega (por archivo)

| Parámetro | Valor |
|-----------|-------|
| Formato | MP3, mono, 44,1 kHz, 96 kbps CBR |
| Duración | Onomatopeya ≤ 2,0 s · narración ≤ 4,5 s |
| Sonoridad | −16 LUFS integrados, pico real ≤ −1 dBTP |
| Recorte | Silencio inicial ≤ 50 ms; sin ruido de sala ni respiraciones audibles |
| Voz | Humana, cálida, ritmo pausado (no TTS). Onomatopeyas expresivas pero inteligibles |
| Ubicación | La indicada en cada fila (carpetas \`animals/\`, \`fruits/\`, \`feedback/\`, \`instructions/\`) |
| Licencia | Cesión de derechos escrita; registrar en \`source-assets/LICENSES.csv\` |

## Archivos por grabar (${missing.length})

| Clave | Tipo | Texto a decir | Ruta |
|-------|------|---------------|------|
${rows}

Prioridad sugerida: primero las 6 onomatopeyas de las maquetas (perro, gato, vaca, cerdo, pato, oveja) y los nombres de
las 6 frutas de las maquetas (manzana, plátano, mango, piña, sandía, naranja).
`;
  writeFileSync(resolve(root, 'docs/MISSING-ASSETS.md'), doc);
}

process.stdout.write(
  `Audio declarado: ${manifest.length} · presentes: ${present} · faltan: ${missing.length}\n`,
);
for (const a of missing)
  process.stdout.write(`  FALTA ${a.key}  →  public${a.url}  «${scripts.get(a.key) ?? ''}»\n`);
if (leaked.length > 0) {
  process.stderr.write(
    `ERROR: fixtures de prueba dentro de public/ (no deben publicarse):\n${leaked.join('\n')}\n`,
  );
  process.exit(1);
}
if (strict && missing.length > 0) {
  process.stderr.write('ERROR (--strict): faltan grabaciones reales.\n');
  process.exit(1);
}
