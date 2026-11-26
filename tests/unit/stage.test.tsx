import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Stage } from '@ui/components';
import { computeStage } from '@ui/stage';
import { TOUCH } from '@shared/tokens';

describe('computeStage', () => {
  it('1280×720 → escenario apaisado a escala 1', () => {
    expect(computeStage(1280, 720)).toEqual({
      orientation: 'landscape',
      width: 1280,
      height: 720,
      scale: 1,
    });
  });

  it('escritorio grande: escala proporcional sin recortar', () => {
    expect(computeStage(1920, 1080).scale).toBeCloseTo(1.5);
  });

  it('móvil vertical usa el escenario vertical (no obliga a girar) y se estira, sin bandas', () => {
    const m = computeStage(390, 844);
    expect(m.orientation).toBe('portrait');
    expect(m.width).toBe(720);
    expect(m.height).toBe(Math.round(720 * (844 / 390)));
    expect(m.scale).toBeCloseTo(390 / 720);
    // El escenario llena el viewport en ambos ejes.
    expect(m.height * m.scale).toBeCloseTo(844, 0);
  });

  it('móvil apaisado alargado (19,5:9) amplía el ancho lógico en vez de dejar bandas', () => {
    const m = computeStage(844, 390);
    expect(m.orientation).toBe('landscape');
    expect(m.height).toBe(720);
    expect(m.width).toBeGreaterThan(1280);
    expect(m.width * m.scale).toBeCloseTo(844, 0);
  });

  it('el estiramiento tiene tope (25 %) y el resto se centra con márgenes', () => {
    const m = computeStage(2560, 1080);
    expect(m.width).toBe(1600);
    expect(m.width * m.scale).toBeLessThan(2560);
    expect(m.height).toBe(720);
  });

  it('el escenario mínimo siempre contiene el base (nada se recorta)', () => {
    for (const [w, h] of [
      [390, 844],
      [844, 390],
      [1024, 768],
      [768, 1024],
      [1280, 720],
    ] as const) {
      const m = computeStage(w, h);
      const base = m.orientation === 'landscape' ? [1280, 720] : [720, 1280];
      expect(m.width).toBeGreaterThanOrEqual(base[0]!);
      expect(m.height).toBeGreaterThanOrEqual(base[1]!);
    }
  });

  it('tablet vertical y apaisada encajan por el lado limitante', () => {
    expect(computeStage(768, 1024).scale).toBeCloseTo(0.8);
    expect(computeStage(1024, 768).scale).toBeCloseTo(0.8);
  });

  it('viewport cuadrado se trata como vertical (igual que la media query)', () => {
    expect(computeStage(800, 800).orientation).toBe('portrait');
  });

  it('el escenario nunca desborda el viewport', () => {
    for (const [w, h] of [
      [320, 568],
      [844, 390],
      [1024, 768],
      [2560, 1080],
      [600, 1000],
    ] as const) {
      const m = computeStage(w, h);
      expect(m.width * m.scale).toBeLessThanOrEqual(w + 0.001);
      expect(m.height * m.scale).toBeLessThanOrEqual(h + 0.001);
    }
  });

  it('viewport degenerado no produce escala 0 ni NaN', () => {
    expect(computeStage(0, 0).scale).toBe(1);
  });

  it('tamaños táctiles: tablet cumple 96 px físicos; móviles pequeños ≥ 44 px', () => {
    const tablet = computeStage(1024, 768).scale;
    expect(TOUCH.large * tablet).toBeGreaterThanOrEqual(96);
    const phoneLandscape = computeStage(844, 390).scale;
    expect(TOUCH.large * phoneLandscape).toBeGreaterThanOrEqual(44);
  });
});

describe('<Stage>', () => {
  const original = { w: window.innerWidth, h: window.innerHeight };
  afterEach(() => {
    window.innerWidth = original.w;
    window.innerHeight = original.h;
  });

  it('reacciona al cambio de tamaño/orientación sin recargar', () => {
    window.innerWidth = 1280;
    window.innerHeight = 720;
    render(
      <Stage>
        <p>hola</p>
      </Stage>,
    );
    expect(screen.getByTestId('stage-root')).toHaveAttribute('data-orientation', 'landscape');

    act(() => {
      window.innerWidth = 390;
      window.innerHeight = 844;
      window.dispatchEvent(new Event('resize'));
    });
    expect(screen.getByTestId('stage-root')).toHaveAttribute('data-orientation', 'portrait');
    expect(screen.getByTestId('stage')).toHaveStyle({ width: '720px' });
  });
});
