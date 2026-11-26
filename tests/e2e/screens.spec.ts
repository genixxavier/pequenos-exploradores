import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { serveAudioFixtures } from './audioFixtures';

const ROUTES = [
  { path: '/', h1: /Pequeños\s*Exploradores/, shot: '01-welcome' },
  { path: '/worlds', h1: '¿Qué quieres explorar?', shot: '02-worlds' },
  { path: '/worlds/animals', h1: 'El mundo de los animales', shot: '03-levels-animals' },
  { path: '/worlds/fruits', h1: 'El mundo de las frutas', shot: '03-levels-fruits' },
  { path: '/play/animals-explore', h1: '¡Conoce a los animales!', shot: '04-animals-explore' },
  { path: '/play/animals-guess', h1: '¿Quién hace ese sonido?', shot: '05-animals-guess' },
  { path: '/play/fruits-explore', h1: '¡Conoce las frutas!', shot: '06-fruits-explore' },
  { path: '/play/fruits-guess', h1: '¿Dónde está la fruta?', shot: '07-fruits-guess' },
  { path: '/play/memory', h1: 'Encuentra las parejas', shot: '08-memory' },
  { path: '/results', h1: '¡Lo lograste!', shot: '09-results' },
  { path: '/rewards', h1: 'Mis recompensas', shot: '10-rewards' },
] as const;

/** En las actividades de Phaser, espera a que la escena esté dibujada. */
const settle = async (page: Page, path: string) => {
  const scene =
    path === '/play/animals-explore'
      ? 'AnimalsExploreScene'
      : path === '/play/animals-guess'
        ? 'AnimalsGuessScene'
        : null;
  if (scene) await expect(page.locator(`[data-scene="${scene}"]`)).toBeVisible();
  if (scene) await expect(page.locator('[data-target]').first()).toBeAttached();
};

const go = async (page: Page, path: string) => {
  await page.goto(`/#${path}`);
  await page.evaluate(() => document.fonts.ready);
};

for (const route of ROUTES) {
  test.describe(`pantalla ${route.path}`, () => {
    test('se ve completa, sin scroll ni desbordes, y sin errores', async ({ page }, info) => {
      const problems: string[] = [];
      page.on('console', (m) => {
        if (m.text().includes('GL Driver Message')) return;
        if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text());
      });
      page.on('pageerror', (e) => problems.push(e.message));

      await go(page, route.path);
      await expect(page.getByRole('heading', { level: 1, name: route.h1 })).toBeVisible();
      await settle(page, route.path);

      // El escenario cabe en el viewport (sin recortes) y la página no hace scroll.
      const vp = page.viewportSize();
      if (!vp) throw new Error('sin viewport');
      const box = await page.getByTestId('stage').boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(-1);
      expect(box!.y).toBeGreaterThanOrEqual(-1);
      expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width + 1);
      expect(box!.y + box!.height).toBeLessThanOrEqual(vp.height + 1);
      const scrolls = await page.evaluate(
        () =>
          document.documentElement.scrollWidth > window.innerWidth + 1 ||
          document.documentElement.scrollHeight > window.innerHeight + 1,
      );
      expect(scrolls).toBe(false);

      // La orientación del escenario sigue al viewport: no se pide girar.
      const expected = vp.height >= vp.width ? 'portrait' : 'landscape';
      await expect(page.getByTestId('stage-root')).toHaveAttribute('data-orientation', expected);
      await expect(page.getByText(/gira|rota|girar/i)).toHaveCount(0);

      // Todo control interactivo está dentro del escenario visible.
      const outside = await page.evaluate(() => {
        const out: string[] = [];
        for (const el of document.querySelectorAll<HTMLElement>('button, a[href]')) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) {
            out.push(
              `${el.getAttribute('aria-label') ?? el.textContent} @${Math.round(r.left)},${Math.round(r.top)}`,
            );
          }
        }
        return out;
      });
      expect(outside).toEqual([]);

      await page.screenshot({
        path: `test-results/screens/${info.project.name}/${route.shot}.png`,
      });
      expect(problems).toEqual([]);
    });

    test('accesibilidad automática (axe): sin violaciones serias ni críticas', async ({ page }) => {
      await go(page, route.path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await settle(page, route.path);
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      const serious = results.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical',
      );
      expect(
        serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
      ).toEqual([]);
    });

    test('controles táctiles: tamaño físico mínimo según el dispositivo', async ({ page }) => {
      await go(page, route.path);
      await settle(page, route.path);
      const vp = page.viewportSize()!;
      const sizes = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('button, a[href]')]
          .filter((el) => !el.closest('[data-testid="placeholder-banner"]'))
          .map((el) => {
            const r = el.getBoundingClientRect();
            return {
              name: el.getAttribute('aria-label') ?? el.textContent.trim().slice(0, 30),
              min: Math.min(r.width, r.height),
            };
          }),
      );
      // Tablet/escritorio: ≥ 96 px (RNF-010). Móviles pequeños: ≥ 44 px (mínimo táctil habitual).
      const isPhone = Math.min(vp.width, vp.height) < 500;
      const minimum = isPhone ? 44 : 96;
      const small = sizes.filter((s) => s.min < minimum);
      expect(small).toEqual([]);
    });
  });
}

test.describe('teclado', () => {
  test('Welcome: Tab llega a JUGAR con foco visible y Enter navega', async ({ page }) => {
    await go(page, '/');
    const jugar = page.getByRole('link', { name: 'JUGAR' });
    for (let i = 0; i < 4 && !(await jugar.evaluate((el) => el === document.activeElement)); i++) {
      await page.keyboard.press('Tab');
    }
    await expect(jugar).toBeFocused();
    const outline = await jugar.evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outline).toBe('solid');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: '¿Qué quieres explorar?' })).toBeVisible();
  });

  test('Configuración: abre, atrapa el foco, Esc cierra y devuelve el foco', async ({ page }) => {
    await go(page, '/');
    const gear = page.getByRole('button', { name: 'Configuración' });
    await gear.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Configuración' });
    await expect(dialog).toBeVisible();

    // 6 controles: 3 interruptores, volumen, reiniciar (deshabilitado) y cerrar → 5 enfocables.
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      const inside = await page.evaluate(
        () => !!document.activeElement?.closest('[role="dialog"]'),
      );
      expect(inside).toBe(true);
      seen.add(
        await page.evaluate(
          () =>
            document.activeElement?.getAttribute('aria-labelledby') ??
            document.activeElement?.id ??
            document.activeElement?.textContent ??
            '',
        ),
      );
    }
    expect(seen.size).toBeGreaterThanOrEqual(5);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(gear).toBeFocused();
  });

  test('Configuración: un interruptor cambia con Espacio y el volumen con flechas', async ({
    page,
  }) => {
    await go(page, '/');
    await page.getByRole('button', { name: 'Configuración' }).click();
    const music = page.getByRole('switch', { name: 'Música ambiental' });
    await expect(music).toHaveAttribute('aria-checked', 'false');
    await music.focus();
    await page.keyboard.press('Space');
    await expect(music).toHaveAttribute('aria-checked', 'true');

    const vol = page.getByLabel('Volumen');
    await vol.focus();
    await page.keyboard.press('ArrowRight');
    await expect(vol).toHaveAttribute('aria-valuetext', '65 %');
  });

  test('Niveles: los tres son enlaces alcanzables con Tab (sin bloqueos)', async ({ page }) => {
    await go(page, '/worlds/animals');
    const names = [/Nivel 1/, /Nivel 2/, /Nivel 3/];
    for (const n of names) {
      await page.getByRole('link', { name: n }).focus();
      await expect(page.getByRole('link', { name: n })).toBeFocused();
    }
  });
});

test.describe('flujo táctil completo (solo toques)', () => {
  test('Bienvenida → Mundos → Niveles → Adivina → Resultados → Inicio', async ({ page }) => {
    await go(page, '/');
    await page.getByRole('link', { name: 'JUGAR' }).click();
    await page.getByRole('link', { name: 'Los animales' }).click();
    await page.getByRole('link', { name: /Nivel 2: Adivina/ }).click();
    await expect(page.locator('[data-scene="AnimalsGuessScene"]')).toBeVisible();
    await page.getByRole('link', { name: 'Volver' }).click();
    await expect(page.getByRole('heading', { name: 'El mundo de los animales' })).toBeVisible();
    await go(page, '/play/fruits-guess');
    await expect(page.getByTestId('placeholder-banner')).toBeVisible();
    await page.getByRole('link', { name: 'Ver resultados' }).click();
    await expect(page.getByRole('heading', { name: '¡Lo lograste!' })).toBeVisible();
    await page.getByRole('link', { name: 'Ir al inicio' }).click();
    await expect(page.getByRole('link', { name: 'JUGAR' })).toBeVisible();
  });

  test('el botón de sonido muestra la alternativa visual mientras suena la grabación', async ({
    page,
  }) => {
    await serveAudioFixtures(page);
    await go(page, '/play/fruits-guess');
    const sound = page.getByRole('button', { name: 'Escuchar pista' });
    await sound.click();
    await expect(sound).toHaveAttribute('data-playing', 'true');
    await expect(sound).toHaveAttribute('data-playing', 'false', { timeout: 4000 });
  });

  test('en «adivina» el nombre del animal no aparece en el DOM', async ({ page }) => {
    await go(page, '/play/animals-guess');
    await expect(page.locator('[data-scene="AnimalsGuessScene"]')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Opción \d de 3$/ })).toHaveCount(3);
    for (const name of ['Perro', 'Gato', 'Vaca']) {
      await expect(page.getByText(name, { exact: true })).toHaveCount(0);
      await expect(page.getByLabel(name)).toHaveCount(0);
    }
  });
});

test.describe('identificación de placeholders', () => {
  for (const path of ['/', '/worlds', '/play/animals-explore', '/results', '/rewards']) {
    test(`${path}: las ilustraciones provisionales están marcadas y visibles como tales`, async ({
      page,
    }) => {
      await go(page, path);
      const arts = page.locator('[data-placeholder="true"]');
      expect(await arts.count()).toBeGreaterThan(0);
      await expect(page.getByText('Provisional').first()).toBeVisible();
    });
  }
});
