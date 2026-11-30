import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

/** Viewports representativos: nunca se exige girar el dispositivo. */
const screens = {
  desktop: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } },
  'tablet-landscape': { ...devices['Galaxy Tab S4 landscape'] },
  'tablet-portrait': { ...devices['Galaxy Tab S4'] },
  'phone-portrait': { ...devices['Pixel 7'] },
  'phone-landscape': { ...devices['Pixel 7 landscape'] },
};

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  // Phaser arranca y decodifica audio en cada test: con 5 perfiles en paralelo hace falta margen.
  expect: { timeout: 20_000 },
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    // El Service Worker intercepta las peticiones y `page.route` (fixtures de audio) no las vería:
    // el resto de pruebas lo bloquean. Solo `pwa.spec.ts` lo permite.
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  projects: Object.entries(screens).map(([name, use]) => ({
    name,
    use,
    // La integración del motor solo necesita dos perfiles; las pantallas se prueban en todos.
    testIgnore: name === 'desktop' || name === 'tablet-landscape' ? [] : /integration\.spec\.ts/,
  })),
  webServer: {
    command: `pnpm build && pnpm preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
