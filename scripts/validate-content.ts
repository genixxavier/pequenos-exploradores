/** Valida el catálogo JSON con Zod. Uso: pnpm validate:content */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CatalogError, parseCatalog } from '../src/content/catalog';

const read = (file: string): unknown =>
  JSON.parse(readFileSync(resolve(process.cwd(), 'content/es', file), 'utf8'));

try {
  const catalog = parseCatalog({
    animals: read('animals.json'),
    fruits: read('fruits.json'),
    rewards: read('rewards.json'),
  });
  process.stdout.write(
    `Catálogo válido: ${catalog.animals.length} animales, ${catalog.fruits.length} frutas.\n`,
  );
} catch (error) {
  process.stderr.write(`${error instanceof CatalogError ? error.message : String(error)}\n`);
  process.exit(1);
}
