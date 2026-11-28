// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '@shared/version';

const SRC = resolve(process.cwd(), 'src');
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((n) =>
    statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)],
  );
const files = walk(SRC).filter((f) => /\.(ts|tsx)$/.test(f));
const strip = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

describe('el almacenamiento está aislado y es solo localStorage', () => {
  it('solo infra/storage menciona localStorage', () => {
    for (const f of files) {
      const rel = relative(SRC, f);
      if (rel.startsWith('infra/storage/')) continue;
      expect(strip(readFileSync(f, 'utf8')), rel).not.toMatch(/localStorage/);
    }
  });

  it('nada usa sessionStorage, IndexedDB, cookies ni la Cache API para datos', () => {
    for (const f of files)
      expect(strip(readFileSync(f, 'utf8')), relative(SRC, f)).not.toMatch(
        /sessionStorage|indexedDB|document\.cookie|openDatabase/,
      );
  });

  it('el dominio no toca el DOM ni el almacenamiento', () => {
    for (const f of files.filter((x) => relative(SRC, x).startsWith('domain/')))
      expect(strip(readFileSync(f, 'utf8')), relative(SRC, f)).not.toMatch(
        /\b(window|document|localStorage)\b/,
      );
  });

  it('APP_VERSION coincide con package.json', () => {
    const pkg = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8')) as {
      version: string;
    };
    expect(APP_VERSION).toBe(pkg.version);
  });
});
