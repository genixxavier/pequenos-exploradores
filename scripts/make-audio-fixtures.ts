/**
 * Genera los MP3 de PRUEBA (fixtures). NO son grabaciones reales ni se distribuyen:
 * viven en tests/fixtures/audio/ con el prefijo FIXTURE_ONLY_ y solo los sirve Playwright.
 * Cada clave recibe una frecuencia y una duración distintas para poder comprobar en los tests
 * que se reprodujo EL ARCHIVO de ese animal/fruta (huella: duración + frecuencia dominante).
 *
 * Uso: pnpm fixtures:audio
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Mp3Encoder } from '@breezystack/lamejs';

const SAMPLE_RATE = 44100;
const OUT = resolve(process.cwd(), 'tests/fixtures/audio');

const animals = (
  JSON.parse(readFileSync(resolve(process.cwd(), 'content/es/animals.json'), 'utf8')) as {
    items: { id: string }[];
  }
).items;

const fruits = (
  JSON.parse(readFileSync(resolve(process.cwd(), 'content/es/fruits.json'), 'utf8')) as {
    items: { id: string }[];
  }
).items;

const feedback = (
  JSON.parse(readFileSync(resolve(process.cwd(), 'content/es/rewards.json'), 'utf8')) as {
    feedback: { key: string }[];
  }
).feedback;

/** Claves con fixture: nombres, onomatopeyas y narraciones A, para que los E2E sean deterministas. */
const KEYS = [
  ...animals.map((a) => `an_${a.id}_onoma`),
  ...animals.map((a) => `an_${a.id}_name`),
  ...fruits.map((f) => `fr_${f.id}_name`),
  ...fruits.map((f) => `fr_${f.id}_nA`),
  ...feedback.map((p) => p.key),
];

export interface FixtureItem {
  key: string;
  file: string;
  freqHz: number;
  durationMs: number;
}

/** lamejs devuelve Int8Array; Buffer.concat exige Uint8Array. */
const toBuffer = (a: ArrayBufferView): Buffer => Buffer.from(a.buffer, a.byteOffset, a.byteLength);

function synth(freq: number, durationMs: number): Int16Array {
  const n = Math.round((SAMPLE_RATE * durationMs) / 1000);
  const pcm = new Int16Array(n);
  const attack = SAMPLE_RATE * 0.01;
  const release = SAMPLE_RATE * 0.03;
  for (let i = 0; i < n; i++) {
    const env = Math.min(1, i / attack, (n - i) / release);
    pcm[i] = Math.round(Math.sin((2 * Math.PI * freq * i) / SAMPLE_RATE) * 0.5 * env * 32767);
  }
  return pcm;
}

mkdirSync(OUT, { recursive: true });
const items: FixtureItem[] = [];

/** Convierte una señal en MP3 (mono, 64 kbps). */
function encode(freq: number, durationMs: number): Buffer {
  const encoder = new Mp3Encoder(1, SAMPLE_RATE, 64);
  const pcm = synth(freq, durationMs);
  const chunks: Buffer[] = [];
  for (let off = 0; off < pcm.length; off += 1152)
    chunks.push(toBuffer(encoder.encodeBuffer(pcm.subarray(off, off + 1152))));
  chunks.push(toBuffer(encoder.flush()));
  return Buffer.concat(chunks);
}

KEYS.forEach((key, i) => {
  // Rejilla 10 duraciones × 8 frecuencias: dos fixtures cualesquiera difieren en duración
  // (≥ 120 ms) o en frecuencia (≥ 16 %), de modo que la huella identifica la clave sin ambigüedad.
  const durationMs = 480 + 120 * (i % 10);
  const freqHz = Math.round(300 * 1.25 ** Math.floor(i / 10));
  const file = `FIXTURE_ONLY_${key}.mp3`;
  writeFileSync(resolve(OUT, file), encode(freqHz, durationMs));
  items.push({ key, file, freqHz, durationMs });
});

/** Sonido largo para pruebas que necesitan que algo siga sonando (cancelar, salir, anillo). */
const LONG = { file: 'FIXTURE_ONLY_LONG_6s.mp3', freqHz: 440, durationMs: 6000 };
writeFileSync(resolve(OUT, LONG.file), encode(LONG.freqHz, LONG.durationMs));

writeFileSync(
  resolve(OUT, 'manifest.json'),
  `${JSON.stringify(
    {
      fixtureOnly: true,
      notice:
        'ARCHIVOS SOLO PARA PRUEBAS. No son grabaciones reales de animales ni de narración: son señales sintéticas distinguibles. No copiar a public/.',
      generator: 'scripts/make-audio-fixtures.ts',
      sampleRate: SAMPLE_RATE,
      longSound: LONG,
      items,
    },
    null,
    2,
  )}\n`,
);
process.stdout.write(`Fixtures generados: ${items.length} en tests/fixtures/audio\n`);
