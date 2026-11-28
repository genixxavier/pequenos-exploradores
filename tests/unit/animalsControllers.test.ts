import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { catalog } from '@content/index';
import { createRng } from '@domain/index';
import { createEventBus, type GameEvents } from '@game/EventBus';
import {
  ExploreController,
  TAP_LOCK_MS,
  type ExploreView,
} from '@game/activities/ExploreController';
import { GuessController, type GuessView } from '@game/activities/GuessController';
import { animalItems } from '@game/activities/content';
import { createAudioHarness } from '../helpers/audioHarness';

const ALL_ONOMA = catalog.animals.map((a) => a.assets.sound);
const ALL_NAMES = catalog.animals.map((a) => a.assets.nameVoice);
const lab = (b: { labelOf: (i: number) => string | undefined }, i: number): string =>
  b.labelOf(i) ?? '';
const flush = async (n = 80) => {
  for (let i = 0; i < n; i++) await Promise.resolve();
};

function record(bus: ReturnType<typeof createEventBus>) {
  const log: { name: keyof GameEvents; payload: unknown }[] = [];
  for (const name of ['explore:tap', 'guess:question', 'guess:answer', 'guess:complete'] as const)
    bus.on(name, (payload) => log.push({ name, payload }));
  return log;
}

describe('ExploreController', () => {
  const view = (): ExploreView & { calls: string[] } => {
    const calls: string[] = [];
    return {
      calls,
      bounce: (id) => calls.push(`bounce:${id}`),
      setPlaying: (id, on) => calls.push(`playing:${id}:${on}`),
      markMissing: (id) => calls.push(`missing:${id}`),
    };
  };
  const setup = (available: readonly string[], now = () => 0) => {
    const h = createAudioHarness(available);
    const bus = createEventBus();
    const v = view();
    const c = new ExploreController({
      items: animalItems(catalog),
      audio: h.audio,
      bus,
      view: v,
      now,
    });
    return { ...h, bus, v, c, log: record(bus) };
  };

  it.each(catalog.animals.map((a) => a.id))(
    'tocar %s reproduce SU onomatopeya grabada y lo anima',
    async (id) => {
      const { c, backend, v, net, log } = setup(ALL_ONOMA);
      await c.tap(id);
      expect(backend.started).toHaveLength(1);
      expect(backend.labelOf(0)).toBe(`an_${id}_onoma`);
      expect(net.calls).toContain(`/assets/audio/animals/onomatopoeia/${id}.mp3`);
      expect(v.calls[0]).toBe(`bounce:${id}`);
      expect(v.calls).toContain(`playing:${id}:true`);
      expect(log[0]).toEqual({ name: 'explore:tap', payload: { itemId: id, audio: 'played' } });
    },
  );

  it('el indicador «sonando» se apaga cuando el sonido termina', async () => {
    const { c, backend, v } = setup(ALL_ONOMA);
    await c.tap('cow');
    expect(v.calls).not.toContain('playing:cow:false');
    backend.started[0]?.end();
    await flush();
    expect(v.calls).toContain('playing:cow:false');
  });

  it('bloquea toques durante 400 ms y luego vuelve a aceptarlos', async () => {
    let t = 1000;
    const { c, backend } = setup(ALL_ONOMA, () => t);
    await c.tap('cow');
    t += TAP_LOCK_MS - 1;
    await c.tap('dog');
    expect(backend.started).toHaveLength(1);
    t += 2;
    await c.tap('dog');
    expect(backend.started).toHaveLength(2);
  });

  it('un sonido nuevo cancela el anterior', async () => {
    let t = 0;
    const { c, backend } = setup(ALL_ONOMA, () => t);
    await c.tap('cow');
    t += 1000;
    await c.tap('dog');
    expect(backend.started[0]?.stopped).toBe(true);
    expect(backend.live).toHaveLength(1);
    expect(backend.labelOf(1)).toBe('an_dog_onoma');
  });

  it('si falta la grabación no suena nada: se declara como faltante', async () => {
    const { c, backend, v, log } = setup([]);
    await c.tap('lion');
    expect(backend.started).toHaveLength(0);
    expect(v.calls).toContain('missing:lion');
    expect(log[0]?.payload).toEqual({ itemId: 'lion', audio: 'missing' });
  });

  it('ignora animales desconocidos y no hace nada tras dispose', async () => {
    const { c, backend, v } = setup(ALL_ONOMA);
    await c.tap('unicorn');
    c.dispose();
    await c.tap('cow');
    expect(backend.started).toHaveLength(0);
    expect(v.calls).toEqual([]);
  });
});

describe('GuessController', () => {
  type FakeView = GuessView & { calls: string[]; options: readonly string[] };

  const setup = (available: readonly string[] = [...ALL_ONOMA, ...ALL_NAMES], seed = 11) => {
    const h = createAudioHarness(available);
    const bus = createEventBus();
    const calls: string[] = [];
    const v: FakeView = {
      calls,
      options: [],
      showQuestion(q) {
        this.options = q.optionIds;
        calls.push(`question:${q.index}/${q.total}:${q.optionIds.join(',')}`);
      },
      wobble: (id) => calls.push(`wobble:${id}`),
      dim: (id) => calls.push(`dim:${id}`),
      glow: (id) => calls.push(`glow:${id}`),
      celebrate: (id) => calls.push(`celebrate:${id}`),
      setPromptPlaying: (on) => calls.push(`prompt:${on}`),
      showComplete: () => calls.push('complete'),
    };
    let t = 0;
    const c = new GuessController({
      items: animalItems(catalog),
      audio: h.audio,
      bus,
      view: v,
      rng: createRng(seed),
      now: () => t,
      settleMs: 0,
    });
    const tick = () => {
      t += TAP_LOCK_MS + 1;
    };
    return { ...h, bus, v, c, tick, log: record(bus) };
  };

  /** Termina de «reproducir» todo lo que esté sonando para que avance el flujo. */
  const finishAudio = async (h: ReturnType<typeof setup>) => {
    for (let i = 0; i < 20; i++) {
      await flush();
      for (const voice of h.backend.started) voice.end();
      await vi.advanceTimersByTimeAsync(5);
    }
  };

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('al empezar muestra la pregunta 1 de 5 y reproduce SOLO la onomatopeya del objetivo', async () => {
    const h = setup();
    h.c.start();
    await flush();
    expect(h.v.calls[0]).toMatch(/^question:0\/5:/);
    expect(h.v.options).toHaveLength(3);
    expect(h.backend.started).toHaveLength(1);
    const key = lab(h.backend, 0);
    expect(key).toMatch(/^an_[a-z]+_onoma$/);
    // El nombre no se reproduce ni se emite antes de acertar.
    expect(
      h.backend.started.map((_, i) => lab(h.backend, i)).some((k) => k.endsWith('_name')),
    ).toBe(false);
    expect(h.v.options).toContain(key.replace(/^an_|_onoma$/g, ''));
  });

  it('repetir vuelve a reproducir la misma pista, sin límite', async () => {
    const h = setup();
    h.c.start();
    await flush();
    const key = lab(h.backend, 0);
    for (let i = 0; i < 4; i++) {
      await h.c.repeat();
      await flush();
    }
    expect(h.backend.started.length).toBeGreaterThanOrEqual(2);
    for (let i = 0; i < h.backend.started.length; i++) expect(lab(h.backend, i)).toBe(key);
  });

  it('un acierto: celebra, reproduce onomatopeya y luego el nombre grabado, y pasa a la siguiente', async () => {
    const h = setup();
    h.c.start();
    await flush();
    const target = lab(h.backend, 0).replace(/^an_|_onoma$/g, '');
    await h.c.select(target);
    await finishAudio(h);
    expect(h.v.calls).toContain(`celebrate:${target}`);
    const labels = h.backend.started.map((_, i) => lab(h.backend, i));
    expect(labels).toContain(`an_${target}_name`);
    expect(labels.indexOf(`an_${target}_name`)).toBeGreaterThan(
      labels.indexOf(`an_${target}_onoma`),
    );
    expect(h.v.calls.filter((c) => c.startsWith('question:'))).toHaveLength(2);
    const answers = h.log.filter((l) => l.name === 'guess:answer');
    expect(answers[0]?.payload).toMatchObject({ correct: true, firstTry: true, wrongAttempts: 0 });
  });

  it('un fallo: movimiento suave, opción atenuada, se repite la pista y NO se avanza ni se castiga', async () => {
    const h = setup();
    h.c.start();
    await flush();
    const target = lab(h.backend, 0).replace(/^an_|_onoma$/g, '');
    const wrong = h.v.options.find((o) => o !== target)!;
    const before = h.backend.started.length;
    h.tick();
    await h.c.select(wrong);
    await flush();
    expect(h.v.calls).toEqual(expect.arrayContaining([`wobble:${wrong}`, `dim:${wrong}`]));
    expect(h.backend.started.length).toBeGreaterThan(before);
    expect(lab(h.backend, h.backend.started.length - 1)).toBe(`an_${target}_onoma`);
    expect(h.v.calls.filter((c) => c.startsWith('question:'))).toHaveLength(1);
    expect(h.v.calls.some((c) => c.startsWith('glow'))).toBe(false);
    const answers = h.log.filter((l) => l.name === 'guess:answer');
    expect(answers[0]?.payload).toMatchObject({ correct: false, wrongAttempts: 1 });
  });

  it('tras el 2.º fallo la respuesta correcta brilla; acertar entonces no cuenta como primer intento', async () => {
    const h = setup();
    h.c.start();
    await flush();
    const target = lab(h.backend, 0).replace(/^an_|_onoma$/g, '');
    for (const wrong of h.v.options.filter((o) => o !== target)) {
      h.tick();
      await h.c.select(wrong);
      await flush();
    }
    expect(h.v.calls).toContain(`glow:${target}`);
    h.tick();
    await h.c.select(target);
    await finishAudio(h);
    expect(h.log.filter((l) => l.name === 'guess:answer').at(-1)?.payload).toMatchObject({
      correct: true,
      firstTry: false,
      wrongAttempts: 2,
    });
  });

  it('repetir la misma opción incorrecta no se registra dos veces', async () => {
    const h = setup();
    h.c.start();
    await flush();
    const target = lab(h.backend, 0).replace(/^an_|_onoma$/g, '');
    const wrong = h.v.options.find((o) => o !== target)!;
    h.tick();
    await h.c.select(wrong);
    h.tick();
    await h.c.select(wrong);
    expect(h.log.filter((l) => l.name === 'guess:answer')).toHaveLength(1);
    expect(h.c.summary.wrongAttempts).toBe(1);
  });

  it('bloquea los toques durante 400 ms y mientras se celebra', async () => {
    const h = setup();
    h.c.start();
    await flush();
    const target = lab(h.backend, 0).replace(/^an_|_onoma$/g, '');
    const [wrongA, wrongB] = h.v.options.filter((o) => o !== target);
    h.tick();
    await h.c.select(wrongA!);
    await h.c.select(wrongB!); // sin avanzar el reloj: dentro del bloqueo
    expect(h.log.filter((l) => l.name === 'guess:answer')).toHaveLength(1);
    h.tick();
    void h.c.select(target); // empieza la celebración
    await flush();
    h.tick();
    await h.c.select(wrongB!); // ocupado: ignorado
    expect(h.log.filter((l) => l.name === 'guess:answer')).toHaveLength(2);
  });

  it('partida completa: 5 preguntas, registra aciertos a la primera, fallos y finalización', async () => {
    const h = setup();
    h.c.start();
    await flush();
    for (let q = 0; q < 5; q++) {
      const target = lab(h.backend, h.backend.started.length - 1)
        ? h.v.calls.filter((c) => c.startsWith('question:'))[q]
        : undefined;
      expect(target).toBeDefined();
      const currentOptions = h.v.options;
      // La pista vigente es la última onomatopeya reproducida.
      const lastOnoma = [...h.backend.started.keys()]
        .map((i) => lab(h.backend, i))
        .filter((k) => k.endsWith('_onoma'))
        .at(-1)!;
      const id = lastOnoma.replace(/^an_|_onoma$/g, '');
      expect(currentOptions).toContain(id);
      if (q === 1) {
        h.tick();
        await h.c.select(currentOptions.find((o) => o !== id)!); // un fallo en la 2.ª
      }
      h.tick();
      await h.c.select(id);
      await finishAudio(h);
    }
    expect(h.v.calls).toContain('complete');
    const done = h.log.find((l) => l.name === 'guess:complete')?.payload as {
      summary: {
        total: number;
        solved: number;
        firstTryCorrect: number;
        wrongAttempts: number;
        completed: boolean;
      };
    };
    expect(done.summary).toMatchObject({
      total: 5,
      solved: 5,
      firstTryCorrect: 4,
      wrongAttempts: 1,
      completed: true,
    });
    // 5 objetivos distintos
    const targets = h.c.summary.questions.map((r) => r.targetId);
    expect(new Set(targets).size).toBe(5);
  });

  it('si faltan las grabaciones no suena nada ni se inventa un sonido, y el juego sigue', async () => {
    const h = setup([]);
    h.c.start();
    await flush();
    expect(h.backend.started).toHaveLength(0);
    const first = h.log.find((l) => l.name === 'guess:question');
    expect(first).toBeDefined();
    const q0 = h.v.options;
    expect(q0).toHaveLength(3);
  });

  it('restart genera una partida nueva y dispose detiene todo', async () => {
    const h = setup();
    h.c.start();
    await flush();
    h.c.restart();
    await flush();
    expect(h.v.calls.filter((c) => c.startsWith('question:0/5'))).toHaveLength(2);
    h.c.dispose();
    await h.c.select(h.v.options[0]!);
    expect(h.log.filter((l) => l.name === 'guess:answer')).toHaveLength(0);
  });
});
