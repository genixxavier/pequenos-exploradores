# Fixtures de audio — SOLO PARA PRUEBAS

Estos MP3 **no son grabaciones reales**. Son señales sintéticas (una frecuencia y duración distintas por clave) para poder verificar en las pruebas que el reproductor decodifica y reproduce *el archivo* de cada animal/fruta.

- Prefijo obligatorio `FIXTURE_ONLY_`.
- No se copian a `public/` ni se importan desde `src/` (lo verifica `tests/unit/fixtures.test.ts` y `pnpm audit:assets`).
- Playwright los sirve interceptando `/assets/audio/**` (`tests/e2e/audioFixtures.ts`).
- Regenerar: `pnpm fixtures:audio`. El contenido de `manifest.json` describe cada huella.

Las grabaciones reales que faltan están en `docs/MISSING-ASSETS.md`.
