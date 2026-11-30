import type { Page } from '@playwright/test';
import { readSpy } from './audioSpy';

export type Refs = Record<string, number[]>;

/** Envolvente de los MP3 REALES (decodificados por el propio navegador), por clave. */
export async function loadRefs(page: Page, urls: Record<string, string>): Promise<Refs> {
  return page.evaluate(async (map) => {
    const w = window as unknown as { __envOf: (d: Float32Array) => number[] };
    const out: Record<string, number[]> = {};
    for (const [key, url] of Object.entries(map)) {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url}: ${res.status}`);
      const ctx = new OfflineAudioContext(1, 1, 44100);
      const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
      out[key] = w.__envOf(buffer.getChannelData(0));
    }
    return out;
  }, urls);
}

const dist = (a: number[], b: number[]) => a.reduce((s, v, i) => s + Math.abs(v - (b[i] ?? 0)), 0);

/** Clave del archivo real cuya envolvente más se parece a la del sonido reproducido. */
export function identify(env: number[], refs: Refs): { key: string; d: number; second: number } {
  const ranked = Object.entries(refs)
    .map(([key, r]) => ({ key, d: dist(env, r) }))
    .sort((a, b) => a.d - b.d);
  return { key: ranked[0]?.key ?? '', d: ranked[0]?.d ?? 9, second: ranked[1]?.d ?? 9 };
}

/** Claves reconocidas de todo lo que ha sonado hasta ahora, en orden. */
export async function heard(page: Page, refs: Refs): Promise<string[]> {
  return (await readSpy(page)).sources.map((s) => identify(s.env, refs).key);
}
