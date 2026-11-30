import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';

/**
 * Sirve los MP3 de PRUEBA (tests/fixtures/audio/FIXTURE_ONLY_*.mp3) en lugar de los reales,
 * que aún no existen. Solo se usa desde Playwright: ningún fixture llega a public/ ni al build.
 * Una clave sin fixture responde como un SPA con archivo inexistente (HTML) → «recurso faltante».
 */
const DIR = join(process.cwd(), 'tests/fixtures/audio');

export interface FixtureItem {
  key: string;
  file: string;
  freqHz: number;
  durationMs: number;
}

export const fixtureManifest = (): FixtureItem[] =>
  (JSON.parse(readFileSync(join(DIR, 'manifest.json'), 'utf8')) as { items: FixtureItem[] }).items;

export const fixtureFor = (key: string): FixtureItem => {
  const item = fixtureManifest().find((i) => i.key === key);
  if (!item) throw new Error(`Sin fixture para ${key}`);
  return item;
};

/**
 * Clave de audio de una URL (inverso de `audioUrl` en src/content/catalog.ts).
 */
export function keyOfUrl(url: string): string {
  const parts = new URL(url).pathname.split('/');
  const file = (parts.pop() ?? '').replace(/\.mp3$/, '');
  switch (parts.at(-1)) {
    case 'onomatopoeia':
      return `an_${file}_onoma`;
    case 'feedback':
      return `fb_${file}`;
    case 'instructions':
      return `in_${file}`;
    case 'fruits': {
      const find = /^find-(.+)$/.exec(file);
      if (find?.[1]) return `fr_${find[1]}_nA`;
      const name = /^(.+)-name$/.exec(file);
      if (name?.[1]) return `fr_${name[1]}_name`;
      return file;
    }
    default:
      return file;
  }
}

export async function serveAudioFixtures(page: Page): Promise<{ requested: string[] }> {
  const requested: string[] = [];
  await page.route('**/assets/audio/**/*.mp3', async (route) => {
    const key = keyOfUrl(route.request().url());
    requested.push(key);
    const file = join(DIR, `FIXTURE_ONLY_${key}.mp3`);
    if (existsSync(file)) {
      await route.fulfill({ status: 200, contentType: 'audio/mpeg', body: readFileSync(file) });
    } else {
      await route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html>' });
    }
  });
  return { requested };
}

/**
 * Hace que `key` se sirva con el sonido de PRUEBA de 6 s: así sigue sonando mientras el test
 * observa (cancelar, salir, animación), sin depender de la velocidad de la máquina.
 */
export async function serveLongSound(page: Page, key: string): Promise<void> {
  const body = readFileSync(join(DIR, 'FIXTURE_ONLY_LONG_6s.mp3'));
  await page.route('**/assets/audio/**/*.mp3', (route, request) => {
    if (keyOfUrl(request.url()) === key)
      return route.fulfill({ status: 200, contentType: 'audio/mpeg', body });
    return route.fallback();
  });
}

/**
 * Simula que NO hay ninguna grabación (cualquier MP3 responde como un SPA con archivo
 * inexistente: HTML). Las onomatopeyas reales ya existen en public/, así que los tests de
 * «audio faltante» deben forzar la ausencia.
 */
export async function serveNoAudio(page: Page): Promise<void> {
  await page.route('**/assets/audio/**/*.mp3', (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html>' }),
  );
}
