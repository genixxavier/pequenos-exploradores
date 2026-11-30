import { expect, type Page } from '@playwright/test';
import { fixtureManifest } from './audioFixtures';
import { matchesFixture, readSpy, type PlayedSource } from './audioSpy';

export const SCENES = {
  explore: 'AnimalsExploreScene',
  guess: 'AnimalsGuessScene',
  fruitsExplore: 'FruitsExploreScene',
  fruitsGuess: 'FruitsGuessScene',
  animalsMemory: 'AnimalsMemoryScene',
  fruitsMemory: 'FruitsMemoryScene',
} as const;

export const open = async (page: Page, path: string) => {
  await page.goto(`/#${path}`);
  await page.evaluate(() => document.fonts.ready);
};

/** Espera a que la escena de Phaser esté activa y dibujada. */
export const waitScene = async (page: Page, scene: string) => {
  await expect(page.locator(`[data-testid="activity"][data-scene="${scene}"]`)).toBeVisible();
  await expect(page.locator('[data-target]').first()).toBeAttached();
};

/**
 * Toque REAL sobre el lienzo de Phaser: coordenadas del botón de accesibilidad que lo cubre
 * (con `pointer-events: none`, el ratón atraviesa el botón y llega al canvas).
 */
export async function tap(page: Page, id: string): Promise<void> {
  const box = await page.locator(`[data-target="${id}"]`).boundingBox();
  if (!box) throw new Error(`sin objetivo ${id}`);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

export const targetIds = (page: Page): Promise<string[]> =>
  page
    .locator('[data-target]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-target') ?? ''));

/** Opciones (animales) visibles ahora, en el orden en que se muestran. */
export const optionIds = async (page: Page): Promise<string[]> =>
  (await targetIds(page)).filter((id) => id !== 'repeat');

/** ¿A qué clave de fixture corresponde la fuente reproducida? */
export const keyOf = (src: PlayedSource): string | undefined =>
  fixtureManifest().find((fx) => matchesFixture(src, fx))?.key;

export const playedKeys = async (page: Page): Promise<(string | undefined)[]> =>
  (await readSpy(page)).sources.map(keyOf);

/** Último animal cuya ONOMATOPEYA se reprodujo (la pista vigente). */
export async function currentPromptId(page: Page): Promise<string | undefined> {
  const keys = (await playedKeys(page)).filter((k) => k?.endsWith('_onoma'));
  return keys.at(-1)?.replace(/^an_|_onoma$/g, '');
}

/** Espera a que el número de sonidos iniciados llegue a `n`. */
export const waitSources = (page: Page, n: number) =>
  expect
    .poll(async () => (await readSpy(page)).sources.length, { timeout: 10_000 })
    .toBeGreaterThanOrEqual(n);

/** Última fruta cuya narración «Encuentra el …» (fr_<id>_nA) se reprodujo: la pista vigente. */
export async function currentFruitPromptId(page: Page): Promise<string | undefined> {
  const keys = (await playedKeys(page)).filter((k) => k?.endsWith('_nA'));
  return keys.at(-1)?.replace(/^fr_|_nA$/g, '');
}

/** Último sonido reproducido (clave del fixture) o undefined. */
export async function lastKey(page: Page): Promise<string | undefined> {
  return (await playedKeys(page)).at(-1);
}

/**
 * Mensajes de consola que NO son de la app: ruido del GPU por software de Chromium y el aviso de
 * Playwright al bloquear el Service Worker (las pruebas no-PWA lo bloquean a propósito).
 */
export const isTestNoise = (text: string): boolean =>
  text.includes('GL Driver Message') || text.includes('blocked by Playwright');
