import { expect, test, type Page } from '@playwright/test';

const SCENE = '[data-scene="MainScene"]';
const ENGINE = '/#/dev/engine';

/** Cuenta los canvas de Phaser presentes en el documento. */
const canvases = (page: Page) => page.locator('canvas').count();

test.describe('integración React + Phaser', () => {
  test('la ruta técnica monta exactamente un motor', async ({ page }) => {
    await page.goto(ENGINE);
    await expect(page.locator(SCENE)).toBeVisible();
    expect(await canvases(page)).toBe(1);
    await expect(page.locator('#game-container canvas')).toHaveCount(1);
  });

  test('las pantallas de juego (DOM) no crean ningún motor', async ({ page }) => {
    await page.goto('/#/play/fruits-guess');
    await expect(page.getByRole('heading', { name: '¿Dónde está la fruta?' })).toBeVisible();
    expect(await canvases(page)).toBe(0);
  });

  test('navegar fuera libera el motor y volver no lo duplica', async ({ page }) => {
    await page.goto(ENGINE);
    for (let i = 0; i < 3; i++) {
      await expect(page.locator(SCENE)).toBeVisible();
      expect(await canvases(page)).toBe(1);

      await page.getByRole('link', { name: 'Volver' }).click();
      await expect(page.getByRole('heading', { name: '¿Qué quieres explorar?' })).toBeVisible();
      await expect.poll(() => canvases(page)).toBe(0);

      await page.evaluate((hash) => {
        window.location.hash = hash;
      }, ENGINE.slice(1));
    }
  });

  test('recargar en la ruta técnica sigue montando un solo motor', async ({ page }) => {
    await page.goto(ENGINE);
    await expect(page.locator(SCENE)).toBeVisible();
    await page.reload();
    await expect(page.locator(SCENE)).toBeVisible();
    expect(await canvases(page)).toBe(1);
  });

  test('navegación rápida entre rutas no deja canvas huérfanos', async ({ page }) => {
    await page.goto(ENGINE);
    await expect(page.locator(SCENE)).toBeVisible();
    for (let i = 0; i < 5; i++) {
      await page.evaluate(() => {
        window.location.hash = '#/worlds';
      });
      await page.evaluate(() => {
        window.location.hash = '#/dev/engine';
      });
    }
    await expect(page.locator(SCENE)).toBeVisible();
    await expect.poll(() => canvases(page)).toBe(1);
  });
});
