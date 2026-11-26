import { buildAudioManifest, catalog } from '@content/index';
import { AudioManager } from '@infra/audio/AudioManager';
import { FakeAudioBackend } from './fakeAudioBackend';
import { makeFetch, type Route } from './fakeFetch';

/**
 * AudioManager completo con backend y red falsos, con el catálogo real registrado.
 * `available` = claves cuyo MP3 «existe»; el resto responde 404 (recurso faltante).
 */
export function createAudioHarness(available: readonly string[] = []) {
  const manifest = buildAudioManifest(catalog, '/');
  const routes: Record<string, Route> = {};
  for (const asset of manifest) if (available.includes(asset.key)) routes[asset.url] = asset.key;

  const backend = new FakeAudioBackend();
  const net = makeFetch(routes);
  const audio = new AudioManager({ backend, fetchImpl: net.fetch });
  audio.register(manifest);
  return { audio, backend, net, manifest };
}
