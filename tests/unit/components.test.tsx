import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  AnimalCard,
  Button,
  ButtonLink,
  FruitCard,
  IconButton,
  Modal,
  PlaceholderArt,
  ProgressBar,
  Slider,
  SoundButton,
  StarRating,
  Toggle,
} from '@ui/components';
import { PLACEHOLDER_ANIMALS, PLACEHOLDER_FRUITS } from '@ui/placeholders';
import { renderWithRouter } from '../utils';

const cow = PLACEHOLDER_ANIMALS[2]!;
const apple = PLACEHOLDER_FRUITS[0]!;

describe('Button', () => {
  it('se activa con clic, Enter y Espacio', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Jugar</Button>);
    await user.click(screen.getByRole('button', { name: 'Jugar' }));
    expect(screen.getByRole('button', { name: 'Jugar' })).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(3);
  });

  it('deshabilitado no dispara onClick', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Reiniciar
      </Button>,
    );
    await user.click(screen.getByRole('button', { name: 'Reiniciar' }));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('tiene tamaño táctil mínimo en sus clases (md ≥ 112 px lógicos)', () => {
    render(<Button size="md">A</Button>);
    expect(screen.getByRole('button')).toHaveClass('min-h-touch');
  });

  it('ButtonLink es un enlace semántico', () => {
    renderWithRouter(<ButtonLink to="/worlds">Ir</ButtonLink>);
    expect(screen.getByRole('link', { name: 'Ir' })).toHaveAttribute('href', '/worlds');
  });

  it('IconButton usa la etiqueta como nombre accesible', () => {
    render(<IconButton label="Volver">‹</IconButton>);
    expect(screen.getByRole('button', { name: 'Volver' })).toBeInTheDocument();
  });
});

describe('SoundButton', () => {
  it('nombre accesible por defecto «Escuchar» y avisa al pulsar', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<SoundButton onClick={onClick} />);
    await user.click(screen.getByRole('button', { name: 'Escuchar' }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('muestra el estado «sonando» como alternativa visual (ondas + data-playing)', () => {
    const { rerender, container } = render(<SoundButton />);
    expect(screen.getByRole('button')).toHaveAttribute('data-playing', 'false');
    expect(container.querySelector('.animate-wave, [class*="animate-wave"]')).toBeNull();
    rerender(<SoundButton playing />);
    expect(screen.getByRole('button')).toHaveAttribute('data-playing', 'true');
    expect(container.querySelector('[class*="animate-wave"]')).not.toBeNull();
  });

  it('la variante pastilla muestra texto visible', () => {
    render(<SoundButton shape="pill" label="Escuchar pista" />);
    expect(screen.getByRole('button', { name: 'Escuchar pista' })).toHaveTextContent(
      'Escuchar pista',
    );
  });
});

describe('ProgressBar', () => {
  it('expone valores accesibles y ancho proporcional', () => {
    render(<ProgressBar value={2} max={5} label="Progreso" />);
    const bar = screen.getByRole('progressbar', { name: 'Progreso' });
    expect(bar).toHaveAttribute('aria-valuenow', '2');
    expect(bar).toHaveAttribute('aria-valuemax', '5');
    expect(bar).toHaveAttribute('aria-valuetext', '2 de 5');
    expect(screen.getByTestId('progress-fill')).toHaveStyle({ width: '40%' });
  });

  it('limita valores fuera de rango', () => {
    const { rerender } = render(<ProgressBar value={9} max={5} label="P" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '5');
    rerender(<ProgressBar value={-3} max={5} label="P" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
    rerender(<ProgressBar value={1} max={0} label="P" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '1');
  });
});

describe('StarRating', () => {
  it('describe las estrellas con texto y distingue llenas de vacías por forma', () => {
    const { container } = render(<StarRating value={2} />);
    expect(screen.getByRole('img', { name: '2 de 3 estrellas' })).toBeInTheDocument();
    expect(container.querySelectorAll('[data-filled="true"]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-filled="false"]')).toHaveLength(1);
  });

  it('limita al máximo y al mínimo', () => {
    const { rerender } = render(<StarRating value={7} />);
    expect(screen.getByRole('img', { name: '3 de 3 estrellas' })).toBeInTheDocument();
    rerender(<StarRating value={-1} max={5} />);
    expect(screen.getByRole('img', { name: '0 de 5 estrellas' })).toBeInTheDocument();
  });
});

describe('PlaceholderArt', () => {
  it('se identifica como placeholder, es decorativo y muestra la etiqueta Provisional', () => {
    const { container } = render(<PlaceholderArt glyph="🐮" />);
    const art = container.querySelector('[data-placeholder="true"]');
    expect(art).toHaveAttribute('aria-hidden', 'true');
    expect(art).toHaveTextContent('Provisional');
  });

  it('hideTag oculta solo la etiqueta', () => {
    const { container } = render(<PlaceholderArt glyph="🐮" hideTag />);
    expect(container.querySelector('[data-placeholder="true"]')).not.toHaveTextContent(
      'Provisional',
    );
  });
});

describe('AnimalCard / FruitCard', () => {
  it('modo explorar: nombre visible y botón de sonido hermano (sin controles anidados)', async () => {
    const user = userEvent.setup();
    const onPress = vi.fn();
    const onSound = vi.fn();
    const { container } = render(
      <AnimalCard species={cow} showName withSound onPress={onPress} onSound={onSound} />,
    );
    expect(screen.getByText('Vaca')).toBeVisible();
    expect(container.querySelector('button button')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Vaca' }));
    await user.click(screen.getByRole('button', { name: 'Escuchar Vaca' }));
    expect(onPress).toHaveBeenCalledOnce();
    expect(onSound).toHaveBeenCalledOnce();
  });

  it('modo adivinar: no revela el nombre ni visual ni accesiblemente', () => {
    render(<AnimalCard species={cow} ariaLabel="Opción 2 de 3" />);
    expect(screen.queryByText('Vaca')).toBeNull();
    expect(screen.queryByLabelText(/vaca/i)).toBeNull();
    expect(screen.getByRole('button', { name: 'Opción 2 de 3' })).toBeInTheDocument();
  });

  it('FruitCard usa el borde del Huerto y es accionable con teclado', async () => {
    const user = userEvent.setup();
    const onPress = vi.fn();
    const { container } = render(<FruitCard species={apple} showName onPress={onPress} />);
    expect(container.firstElementChild).toHaveAttribute('data-kind', 'fruit');
    await user.tab();
    await user.keyboard('{Enter}');
    expect(onPress).toHaveBeenCalledOnce();
  });

  it('el estado «pista» añade un indicador de forma (no solo color) y «correcto» otro', () => {
    const { container, rerender } = render(<AnimalCard species={cow} state="hint" />);
    expect(container.querySelector('svg')).not.toBeNull();
    rerender(<AnimalCard species={cow} state="correct" />);
    expect(container.firstElementChild).toHaveAttribute('data-state', 'correct');
    expect(container.querySelectorAll('svg').length).toBeGreaterThan(0);
  });
});

describe('Toggle y Slider', () => {
  it('Toggle es un switch operable con teclado', async () => {
    const user = userEvent.setup();
    function Wrapper() {
      const [on, setOn] = useState(false);
      return <Toggle label="Música" checked={on} onChange={setOn} />;
    }
    render(<Wrapper />);
    const sw = screen.getByRole('switch', { name: 'Música' });
    expect(sw).toHaveAttribute('aria-checked', 'false');
    await user.click(sw);
    expect(sw).toHaveAttribute('aria-checked', 'true');
    sw.focus();
    await user.keyboard(' ');
    expect(sw).toHaveAttribute('aria-checked', 'false');
  });

  it('Slider notifica un valor 0..1 y es accesible por etiqueta', () => {
    const onChange = vi.fn();
    render(<Slider label="Volumen" value={0.6} onChange={onChange} />);
    const input = screen.getByLabelText('Volumen');
    expect(input).toHaveAttribute('aria-valuetext', '60 %');
    // fireEvent de bajo nivel: user-event no mueve inputs range de forma fiable.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, '30');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(onChange).toHaveBeenCalledWith(0.3);
  });
});

describe('Modal', () => {
  it('cerrado no renderiza nada', () => {
    render(
      <Modal open={false} title="T" onClose={() => undefined}>
        x
      </Modal>,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('abierto: diálogo con título accesible, Esc cierra y el foco se restaura', async () => {
    const user = userEvent.setup();
    function Wrapper() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button
            onClick={() => {
              setOpen(true);
            }}
          >
            Abrir
          </button>
          <Modal
            open={open}
            title="Ajustes"
            onClose={() => {
              setOpen(false);
            }}
          >
            <button>Uno</button>
            <button>Dos</button>
          </Modal>
        </>
      );
    }
    render(<Wrapper />);
    const opener = screen.getByRole('button', { name: 'Abrir' });
    await user.click(opener);

    expect(screen.getByRole('dialog', { name: 'Ajustes' })).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('button', { name: 'Uno' })).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
  });

  it('atrapa el foco con Tab y Mayús+Tab', async () => {
    const user = userEvent.setup();
    render(
      <Modal open title="Ajustes" onClose={() => undefined}>
        <button>Uno</button>
        <button>Dos</button>
      </Modal>,
    );
    expect(screen.getByRole('button', { name: 'Uno' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Dos' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Uno' })).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Dos' })).toHaveFocus();
  });
});
