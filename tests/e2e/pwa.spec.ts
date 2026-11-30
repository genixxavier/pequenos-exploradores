import { readFileSync } from 'node:fs';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { installAudioSpy, readSpy } from './audioSpy';
import { open, optionIds, SCENES, tap, waitScene } from './activity';
import { heard, loadRefs, type Refs } from './realFingerprint';
import { serveDist } from './staticServer';

/**
 * PWA con red real y SIN red (Chromium). Aquí el Service Worker SÍ está permitido: el resto de
 * pruebas lo bloquean para poder usar `page.route`.
 */
test.use({ serviceWorkers: 'allow' });

const SAVE_KEY = 'pequenos-exploradores:save';
const ids = (file: string) =>
  (JSON.parse(readFileSync(file, 'utf8')) as { items: { id: string }[] }).items.map((i) => i.id);
const ANIMALS = ids('content/es/animals.json');
const FRUITS = ids('content/es/fruits.json');
const mediaManifest = JSON.parse(readFileSync('dist/media-manifest.json', 'utf8')) as {
  version: string;
  files: { url: string; size: number }[];
};

interface PeWindow {
  __peFail: string[];
  __peDelay: number;
  __peQuota: boolean;
}

/** Permite fallar/retrasar descargas de audio y simular «sin espacio» desde el test. */
async function instrument(page: Page, initial: Partial<PeWindow> = {}) {
  await page.addInitScript((init) => {
    const w = window as unknown as PeWindow;
    w.__peFail = init.__peFail ?? [];
    w.__peDelay = init.__peDelay ?? 0;
    w.__peQuota = init.__peQuota ?? false;
    const orig = window.fetch.bind(window);
    window.fetch = async (input, opts) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.includes('/assets/audio/')) {
        if (w.__peDelay) await new Promise((r) => setTimeout(r, w.__peDelay));
        if (w.__peFail.some((f) => url.includes(f))) throw new TypeError('Failed to fetch');
      }
      return orig(input, opts);
    };
    // eslint-disable-next-line @typescript-eslint/unbound-method -- se reenvía con apply(this)
    const put = Cache.prototype.put;
    Cache.prototype.put = function (...args: Parameters<Cache['put']>) {
      if (w.__peQuota) return Promise.reject(new DOMException('cuota', 'QuotaExceededError'));
      return put.apply(this, args);
    };
  }, initial);
}

const setFlags = (page: Page, flags: Partial<PeWindow>) =>
  page.evaluate((f) => {
    Object.assign(window, f);
  }, flags);

const badge = (page: Page) => page.getByTestId('offline-badge');

async function waitReady(page: Page, timeout = 60_000) {
  await expect(badge(page)).toHaveAttribute('data-phase', 'ready', { timeout });
}

const mediaEntries = (page: Page) =>
  page.evaluate(async () => (await (await caches.open('pe-media-v1')).keys()).length);

async function openSettingsPanel(page: Page) {
  await page.getByRole('button', { name: 'Configuración' }).click();
  return page.getByTestId('offline-status');
}

function urlsFor() {
  const urls: Record<string, string> = {};
  for (const a of ANIMALS) urls[`an_${a}_onoma`] = `/assets/audio/animals/onomatopoeia/${a}.mp3`;
  for (const f of FRUITS) {
    urls[`fr_${f}_name`] = `/assets/audio/fruits/${f}-name.mp3`;
    urls[`fr_${f}_nA`] = `/assets/audio/fruits/find-${f}.mp3`;
  }
  for (const n of [
    'correct',
    'retry',
    'excellent',
    'great-job',
    'completed',
    'amazing',
    'congratulations',
  ])
    urls[`fb_${n}`] = `/assets/audio/feedback/${n}.mp3`;
  for (const n of [
    'animals-explore',
    'animals-guess',
    'fruits-explore',
    'fruits-guess',
    'memory',
    'listen-again',
    'next-level',
    'select-world',
    'welcome',
  ])
    urls[`in_${n}`] = `/assets/audio/instructions/${n}.mp3`;
  return urls;
}

/** Descarga completa, verificada, y el contexto listo para quedarse sin red. */
async function downloadEverything(page: Page) {
  await installAudioSpy(page);
  await instrument(page);
  await open(page, '/');
  await waitReady(page);
}

test.describe('instalación (Web App Manifest, iconos, Service Worker)', () => {
  test('el navegador considera la app INSTALABLE (sin errores de instalabilidad)', async ({
    page,
    context,
  }) => {
    await open(page, '/');
    await page.evaluate(() => navigator.serviceWorker.ready);
    const cdp = await context.newCDPSession(page);
    const manifest = (await cdp.send('Page.getAppManifest')) as {
      errors: unknown[];
      url: string;
      data?: string;
    };
    expect(manifest.url).toMatch(/manifest\.webmanifest$/);
    expect(manifest.errors).toEqual([]);
    const result = (await cdp.send('Page.getInstallabilityErrors')) as {
      installabilityErrors: unknown[];
    };
    expect(result.installabilityErrors).toEqual([]);
  });

  test('el manifest y los iconos se sirven correctamente desde el propio origen', async ({
    page,
    baseURL,
  }) => {
    await open(page, '/');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(href).toBe('/manifest.webmanifest');
    const res = await page.request.get('/manifest.webmanifest');
    expect(res.ok()).toBe(true);
    const manifest = (await res.json()) as {
      name: string;
      display: string;
      start_url: string;
      icons: { src: string; sizes: string; purpose?: string }[];
    };
    expect(manifest).toMatchObject({
      name: 'Pequeños Exploradores',
      display: 'standalone',
      start_url: '/',
    });
    expect(manifest.icons.map((i) => i.sizes)).toEqual(
      expect.arrayContaining(['192x192', '512x512']),
    );
    expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);
    for (const icon of manifest.icons) {
      const r = await page.request.get(icon.src);
      expect(r.status(), icon.src).toBe(200);
      expect(r.headers()['content-type']).toContain('image/png');
    }
    expect((await page.request.get('/icons/apple-touch-icon.png')).ok()).toBe(true);
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#65B741');
    expect(baseURL).toBeTruthy();
  });

  test('el Service Worker se registra, queda activo y controla la página', async ({ page }) => {
    await open(page, '/');
    await expect
      .poll(() => page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state))
      .toBe('activated');
    const script = await page.evaluate(
      async () => (await navigator.serviceWorker.ready).active?.scriptURL,
    );
    expect(script).toMatch(/\/sw\.js$/);
    await page.reload();
    expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
    // La app queda precacheada (HTML, JS, CSS, fuentes e iconos): Workbox.
    const precached = await page.evaluate(async () => {
      const names = (await caches.keys()).filter((n) => n.includes('precache'));
      const cache = await caches.open(names[0] ?? '');
      return (await cache.keys()).map((r) => new URL(r.url).pathname);
    });
    expect(precached).toEqual(
      expect.arrayContaining(['/index.html', '/manifest.webmanifest', '/icons/icon-512.png']),
    );
    expect(precached.some((p) => p.endsWith('.js'))).toBe(true);
    expect(precached.some((p) => p.endsWith('.css'))).toBe(true);
    expect(precached.some((p) => p.endsWith('.woff2'))).toBe(true);
    expect(precached.some((p) => p.includes('/assets/audio/'))).toBe(false); // el audio NO va al precaché
  });
});

test.describe('descarga controlada y confirmación de disponibilidad offline', () => {
  test('muestra el indicador de descarga y solo confirma «listo» cuando TODO está guardado', async ({
    page,
  }) => {
    await installAudioSpy(page);
    await instrument(page, { __peDelay: 120 }); // lo bastante lento para ver el progreso
    await open(page, '/');

    await expect(badge(page)).toHaveAttribute('data-phase', 'downloading', { timeout: 30_000 });
    const percents: number[] = [];
    for (let i = 0; i < 60; i++) {
      const text = (await badge(page).textContent()) ?? '';
      const m = /Descargando (\d+) %/.exec(text);
      if (m) percents.push(Number(m[1]));
      else if (text.includes('listo')) break;
      await page.waitForTimeout(150);
    }
    expect(percents.length).toBeGreaterThan(1);
    expect([...percents].sort((a, b) => a - b)).toEqual(percents); // el progreso solo sube
    // Mientras descargaba (incluido el 100 % previo a verificar) NUNCA dijo «listo».

    await waitReady(page);
    expect(await mediaEntries(page)).toBe(mediaManifest.files.length);
    await expect(badge(page)).toHaveText('✓ Sin conexión: listo');

    const panel = await openSettingsPanel(page);
    await expect(panel).toHaveAttribute('data-phase', 'ready');
    await expect(panel.getByTestId('offline-ready')).toContainText(
      `${mediaManifest.files.length} archivos`,
    );
  });

  test('cada archivo guardado es el MP3 real: tipo audio, tamaño y huella del manifiesto', async ({
    page,
  }) => {
    await downloadEverything(page);
    const check = await page.evaluate(async (files) => {
      const cache = await caches.open('pe-media-v1');
      const bad: string[] = [];
      for (const f of files) {
        const hit = await cache.match(`/${f.url}`);
        if (!hit) bad.push(`falta ${f.url}`);
        else if (!(hit.headers.get('content-type') ?? '').startsWith('audio/'))
          bad.push(`tipo ${f.url}`);
        else if ((await hit.arrayBuffer()).byteLength !== f.size) bad.push(`tamaño ${f.url}`);
      }
      return bad;
    }, mediaManifest.files);
    expect(check).toEqual([]);
  });

  test('un archivo que no se puede descargar: error claro, NUNCA «listo», y reintentar lo arregla', async ({
    page,
  }) => {
    await installAudioSpy(page);
    await instrument(page, { __peFail: ['feedback/correct.mp3'] });
    await open(page, '/');
    await expect(badge(page)).toHaveAttribute('data-phase', 'error', { timeout: 60_000 });
    await expect(badge(page)).toHaveText('Descarga incompleta');
    await expect(page.getByText(/listo/i)).toHaveCount(0);

    const panel = await openSettingsPanel(page);
    await expect(panel.getByTestId('offline-error')).toContainText('1 sin guardar');
    await expect(panel.getByTestId('offline-ready')).toHaveCount(0);
    expect(await mediaEntries(page)).toBe(mediaManifest.files.length - 1);

    await setFlags(page, { __peFail: [] });
    await panel.getByRole('button', { name: 'Reintentar' }).click();
    await expect(panel).toHaveAttribute('data-phase', 'ready', { timeout: 30_000 });
    expect(await mediaEntries(page)).toBe(mediaManifest.files.length);
  });

  test('sin espacio en el dispositivo (QuotaExceededError): se avisa y no se declara «listo»', async ({
    page,
  }) => {
    await installAudioSpy(page);
    await instrument(page, { __peQuota: true });
    await open(page, '/');
    await expect(badge(page)).toHaveAttribute('data-phase', 'error', { timeout: 60_000 });
    const panel = await openSettingsPanel(page);
    await expect(panel.getByTestId('offline-error')).toContainText('No hay espacio suficiente');
    await expect(panel.getByRole('button', { name: 'Reintentar' })).toHaveCount(0);
    await expect(panel.getByTestId('offline-ready')).toHaveCount(0);
    // El juego sigue funcionando con red aunque no haya podido guardarlo todo.
    await page.getByRole('button', { name: 'Cerrar' }).click();
    await page.getByRole('link', { name: 'JUGAR' }).click();
    await expect(page.getByRole('heading', { name: '¿Qué quieres explorar?' })).toBeVisible();
  });

  test('cancelar la descarga la detiene sin marcarla como lista', async ({ page }) => {
    await installAudioSpy(page);
    await instrument(page, { __peDelay: 400 });
    await open(page, '/');
    await expect(badge(page)).toHaveAttribute('data-phase', 'downloading', { timeout: 30_000 });
    const panel = await openSettingsPanel(page);
    await panel.getByRole('button', { name: 'Cancelar' }).click();
    await expect(panel).toHaveAttribute('data-phase', 'idle');
    await expect(
      panel.getByRole('button', { name: 'Descargar para jugar sin conexión' }),
    ).toBeVisible();
    await expect(panel.getByTestId('offline-ready')).toHaveCount(0);
  });

  test('si la descarga queda a medias y se queda sin red, la app NO dice que está lista', async ({
    page,
    context,
  }) => {
    await installAudioSpy(page);
    await instrument(page, { __peFail: ['fruits/find-pear.mp3'] });
    await open(page, '/');
    await expect(badge(page)).toHaveAttribute('data-phase', 'error', { timeout: 60_000 });
    await context.setOffline(true);
    await page.reload(); // la app sí carga (precaché)…
    await expect(page.getByRole('link', { name: 'JUGAR' })).toBeVisible();
    await expect(page.getByText(/Sin conexión: listo/)).toHaveCount(0); // …pero no se da por completa
    const panel = await openSettingsPanel(page);
    await expect(panel).not.toHaveAttribute('data-phase', 'ready');
    await expect(panel).toContainText('Conéctate');
    await context.setOffline(false);
  });
});

async function goOffline(page: Page, context: BrowserContext) {
  await context.setOffline(true);
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  await expect(badge(page)).toHaveAttribute('data-phase', 'ready', { timeout: 30_000 }); // se re-verifica sin red
}

test.describe('juego SIN red (Playwright con la red desactivada)', () => {
  test('animales y frutas funcionan offline con las grabaciones reales: explorar, adivinar y memoria', async ({
    page,
    context,
    baseURL,
  }) => {
    test.setTimeout(300_000);
    const failed: string[] = [];
    const external: string[] = [];
    page.on('requestfailed', (r) => failed.push(`${r.method()} ${r.url()}`));
    page.on('request', (r) => {
      const u = r.url();
      if (
        !u.startsWith('data:') &&
        !u.startsWith('blob:') &&
        !u.startsWith(new URL(baseURL ?? '').origin)
      )
        external.push(u);
    });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && !m.text().includes('GL Driver')) errors.push(m.text());
    });

    await downloadEverything(page);
    const refs: Refs = await loadRefs(page, urlsFor());
    await goOffline(page, context);
    failed.length = 0;

    for (const world of ['animals', 'fruits'] as const) {
      await open(page, '/');
      await page.getByRole('link', { name: 'JUGAR' }).click();
      await page
        .getByRole('link', { name: world === 'animals' ? 'Los animales' : 'Las frutas' })
        .click();

      // Explora
      await page.getByRole('link', { name: /Nivel 1: Explora/ }).click();
      await waitScene(page, world === 'animals' ? SCENES.explore : SCENES.fruitsExplore);
      const id = (world === 'animals' ? ANIMALS : FRUITS)[3]!;
      await tap(page, id);
      const key = world === 'animals' ? `an_${id}_onoma` : `fr_${id}_name`;
      await expect
        .poll(async () => (await heard(page, refs)).includes(key), { timeout: 20_000 })
        .toBe(true);
      await page.getByRole('link', { name: 'Volver' }).click();

      // Adivina: instrucción + pista reales, y un acierto con su feedback.
      await page.getByRole('link', { name: /Nivel 2: Adivina/ }).click();
      await waitScene(page, world === 'animals' ? SCENES.guess : SCENES.fruitsGuess);
      const promptRe = world === 'animals' ? /^an_(.+)_onoma$/ : /^fr_(.+)_nA$/;
      const startIdx = (await readSpy(page)).sources.length; // solo cuenta lo que suene desde aquí
      let target = '';
      await expect
        .poll(
          async () => {
            const options = await optionIds(page);
            const last = (await heard(page, refs))
              .slice(startIdx)
              .filter((k) => promptRe.test(k))
              .at(-1);
            const c = last?.replace(promptRe, '$1') ?? '';
            target = options.includes(c) ? c : '';
            return target;
          },
          { timeout: 30_000, intervals: [300, 500, 1000] },
        )
        .not.toBe('');
      await page.waitForTimeout(500);
      await tap(page, target);
      await expect(page.getByTestId('activity')).toHaveAttribute('data-solved', '1');
      await expect
        .poll(async () => (await heard(page, refs)).includes('fb_correct'), { timeout: 30_000 })
        .toBe(true);
      await page.getByRole('link', { name: 'Volver' }).click();

      // Memoria: descubrir una carta suena una grabación real.
      await page.getByRole('link', { name: /Nivel 3: Memoria/ }).click();
      await waitScene(page, world === 'animals' ? SCENES.animalsMemory : SCENES.fruitsMemory);
      const before = (await readSpy(page)).sources.length;
      await tap(page, 'card-0');
      await expect
        .poll(async () => (await readSpy(page)).sources.length, { timeout: 20_000 })
        .toBeGreaterThan(before);
    }

    // Resultados y recompensas también funcionan sin red.
    await open(page, '/rewards');
    await expect(page.getByRole('heading', { name: 'Mis recompensas' })).toBeVisible();

    expect(failed).toEqual([]); // ni una petición fallida: todo salió del Service Worker/caché
    expect(external).toEqual([]);
    expect(errors).toEqual([]);
    const log = await readSpy(page);
    expect(log.oscillators).toBe(0);
    expect(log.speech).toBe(0);
    await context.setOffline(false);
  });

  test('sin red, todos los MP3 los sirve el Service Worker desde la Cache API', async ({
    page,
    context,
  }) => {
    await downloadEverything(page);
    await goOffline(page, context);
    const results = await page.evaluate(async (files) => {
      const out: { url: string; ok: boolean; type: string; size: number }[] = [];
      for (const f of files) {
        const r = await fetch(`/${f.url}`);
        out.push({
          url: f.url,
          ok: r.ok,
          type: r.headers.get('content-type') ?? '',
          size: (await r.arrayBuffer()).byteLength,
        });
      }
      return out;
    }, mediaManifest.files);
    for (const r of results) {
      expect(r.ok, r.url).toBe(true);
      expect(r.type, r.url).toContain('audio');
    }
    expect(results.map((r) => r.size)).toEqual(mediaManifest.files.map((f) => f.size));
    await context.setOffline(false);
  });

  test('una URL de audio que no se descargó falla sin red (no se inventa nada)', async ({
    page,
    context,
  }) => {
    await downloadEverything(page);
    await goOffline(page, context);
    const status = await page.evaluate(async () => {
      try {
        const r = await fetch('/assets/audio/animals/an_dog_name.mp3');
        return `HTTP ${r.status}`;
      } catch {
        return 'sin red';
      }
    });
    expect(status).toBe('sin red');
    await context.setOffline(false);
  });

  test('la configuración y el progreso (localStorage) funcionan offline y se conservan', async ({
    page,
    context,
  }) => {
    await downloadEverything(page);
    await goOffline(page, context);
    const panel = await openSettingsPanel(page);
    await expect(panel.getByTestId('offline-ready')).toBeVisible();
    await page.getByRole('switch', { name: 'Música ambiental' }).click();
    await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), SAVE_KEY)).not.toBeNull();
    await context.setOffline(false);
  });
});

test.describe('actualización de versiones', () => {
  test('una versión nueva espera: no interrumpe la partida ni toca localStorage; se aplica solo al pedirlo', async ({
    browser,
  }) => {
    test.setTimeout(240_000);
    const server = await serveDist();
    const context = await browser.newContext({ serviceWorkers: 'allow' });
    const page = await context.newPage();
    try {
      await installAudioSpy(page);
      await instrument(page);
      await page.goto(`${server.url}/#/`);
      await page.evaluate(() => document.fonts.ready);
      await waitReady(page);

      // Como un usuario que vuelve: la página ya está controlada por el worker instalado.
      await page.reload();
      await page.evaluate(() => document.fonts.ready);
      await waitReady(page);

      // Progreso guardado ANTES de la actualización.
      await page.getByRole('button', { name: 'Configuración' }).click();
      await page.getByRole('switch', { name: 'Música ambiental' }).click();
      await expect
        .poll(() => page.evaluate((k) => localStorage.getItem(k), SAVE_KEY))
        .not.toBeNull();
      const savedBefore = await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY);
      await page.getByRole('button', { name: 'Cerrar' }).click();

      // Se «publica» una versión nueva y el navegador la descarga: queda ESPERANDO.
      server.setVersion('v2');
      await page.evaluate(async () => {
        const reg = await navigator.serviceWorker.ready;
        await reg.update();
      });
      await expect
        .poll(
          () =>
            page.evaluate(async () =>
              Boolean((await navigator.serviceWorker.getRegistration())?.waiting),
            ),
          { timeout: 30_000 },
        )
        .toBe(true);

      // En plena partida: ni recarga ni aviso que interrumpa.
      const origin = await page.evaluate(() => performance.timeOrigin);
      await page.evaluate(() => {
        window.location.hash = '#/play/animals-explore';
      });
      await waitScene(page, SCENES.explore);
      await page.waitForTimeout(2500);
      expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin); // misma carga: no se recargó
      await expect(page.getByTestId('activity')).toBeVisible();
      // El worker en uso sigue siendo el mismo (activado): el nuevo solo ESPERA.
      expect(
        await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state),
      ).toBe('activated');
      expect(await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY)).toBe(savedBefore);

      // Fuera de la partida, el adulto ve el aviso y decide.
      // Se vuelve a la bienvenida por la propia SPA (sin recargar la página).
      await page.evaluate(() => {
        window.location.hash = '#/';
      });
      await page.getByRole('button', { name: 'Configuración' }).click();
      const panel = page.getByTestId('offline-status');
      await expect(panel.getByTestId('update-available')).toContainText('progreso se conserva');
      expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin); // sigue sin recargar

      await Promise.all([
        page.waitForEvent('load'),
        panel.getByRole('button', { name: 'Actualizar la aplicación' }).click(),
      ]);
      await page.evaluate(() => document.fonts.ready);

      // Tras actualizar: nueva carga, el worker nuevo manda, y NADA se perdió.
      expect(await page.evaluate(() => performance.timeOrigin)).not.toBe(origin);
      expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
      expect(
        await page.evaluate(async () =>
          Boolean((await navigator.serviceWorker.getRegistration())?.waiting),
        ),
      ).toBe(false);
      expect(await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY)).toBe(savedBefore);
      await waitReady(page, 30_000); // los MP3 siguen guardados: sin volver a descargar
      expect(await mediaEntries(page)).toBe(mediaManifest.files.length);
    } finally {
      await context.close();
      await server.close();
    }
  });
});
