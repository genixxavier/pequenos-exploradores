import { HomeIcon, IconButtonLink, Stage } from '@ui/components';

/** Salida segura: un único botón grande para volver al inicio. */
export function NotFoundScreen() {
  return (
    <Stage tone="nature">
      <main className="absolute inset-0 grid place-items-center">
        <IconButtonLink to="/" label="Inicio" className="!size-48 !text-[110px]">
          <HomeIcon />
        </IconButtonLink>
      </main>
    </Stage>
  );
}
