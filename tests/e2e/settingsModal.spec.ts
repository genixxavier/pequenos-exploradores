import { expect, test } from '@playwright/test';
import { open } from './activity';

test.describe('Configuración: todas las opciones alcanzables en cualquier pantalla', () => {
  test('el diálogo cabe en la ventana, el cuerpo se desplaza y los botones quedan siempre a la vista', async ({
    page,
  }) => {
    await open(page, '/');
    await page.getByRole('button', { name: 'Configuración' }).click();
    const dialog = page.getByRole('dialog', { name: 'Configuración' });
    await expect(dialog).toBeVisible();

    const vp = page.viewportSize();
    const box = await dialog.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(vp!.height + 1);
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(vp!.width + 1);

    const footer = page.getByTestId('modal-footer');
    await expect(footer.getByRole('button', { name: 'Reiniciar progreso' })).toBeInViewport();
    await expect(footer.getByRole('button', { name: 'Cerrar' })).toBeInViewport();

    const body = page.getByTestId('modal-body');
    const volume = dialog.getByText('Volumen');
    await volume.scrollIntoViewIfNeeded();
    await expect(volume).toBeInViewport();
    await expect(footer.getByRole('button', { name: 'Cerrar' })).toBeInViewport();
    expect(await body.evaluate((el) => el.scrollHeight >= el.clientHeight)).toBe(true);

    await footer.getByRole('button', { name: 'Reiniciar progreso' }).click();
    await expect(page.getByRole('button', { name: 'Cancelar' })).toBeInViewport();
    await expect(page.getByRole('button', { name: /Sí, borrar/ })).toBeInViewport();
  });
});
