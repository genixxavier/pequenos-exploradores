import { useEffect } from 'react';
import { catalog, MEDAL_PRAISE_KEY, praiseKeyForStars } from '@content/index';
import { AUDIO_PRIORITY } from '@shared/audio';
import { rewards, useSaveStore } from '@state/saveStore';
import { useAudio } from '@ui/audio/AudioProvider';
import {
  ButtonLink,
  Confetti,
  HomeIcon,
  PlaceholderArt,
  ReplayIcon,
  Stage,
  StarIcon,
  StarRating,
} from '@ui/components';
import { MEDAL_GLYPH } from '@ui/placeholders';

/**
 * Resultados de la última partida (vista 09): estrellas que aparecen una a una, confeti, medallas
 * nuevas y felicitación GRABADA. Lee el resultado de la store (solo en memoria); sin él, ofrece
 * ir a jugar. Con «reducir movimiento» todo aparece sin animar.
 */
export function ResultsScreen() {
  const result = useSaveStore((s) => s.lastResult);
  const audio = useAudio();

  useEffect(() => {
    if (!result) return;
    let cancelled = false;
    const stopped = (): boolean => cancelled;
    void (async () => {
      const key = praiseKeyForStars(result.stars);
      if (key) {
        const played = await audio.play(key, { priority: AUDIO_PRIORITY.high });
        if (played.status === 'played') await played.done;
      }
      if (!stopped() && result.medals.length > 0)
        await audio.play(MEDAL_PRAISE_KEY, { priority: AUDIO_PRIORITY.high });
    })();
    return () => {
      cancelled = true;
      audio.stopChannel('voice');
    };
  }, [result, audio]);

  if (!result) {
    return (
      <Stage tone="mint">
        <main
          data-testid="results-empty"
          className="absolute inset-0 flex flex-col items-center justify-center gap-8"
        >
          <h1 className="font-display text-display text-deep-nature text-center font-bold portrait:text-[64px]">
            ¡Vamos a jugar!
          </h1>
          <ButtonLink to="/worlds" tone="nature" size="lg">
            Jugar
          </ButtonLink>
        </main>
      </Stage>
    );
  }

  const earned = result.medals.flatMap((id) => {
    const medal = catalog.medals.find((m) => m.id === id);
    return medal ? [medal] : [];
  });

  return (
    <Stage tone="mint">
      <main
        data-testid="results"
        data-stars={result.stars}
        data-new-best={result.newBest}
        data-total-stars={result.totalStars}
        data-activity={result.activity}
        className="absolute inset-0 flex flex-col items-center justify-center gap-4 pb-6"
      >
        <Confetti animated />
        <h1 className="font-display text-display text-deep-nature font-bold portrait:text-[76px]">
          ¡Lo lograste!
        </h1>
        <StarRating value={result.stars} size="lg" animate />
        {result.newBest && result.previousBestStars > 0 && (
          <p
            data-testid="new-best"
            className="rounded-pill bg-joy text-on-joy font-display px-6 py-1 text-[32px] font-bold"
          >
            ¡Mejor resultado!
          </p>
        )}
        <p
          data-testid="total-stars"
          role="img"
          aria-label={`${result.totalStars} de ${rewards.maxStars} estrellas en total`}
          className="font-display text-title text-deep-nature flex items-center gap-2 font-bold portrait:text-[44px]"
        >
          <StarIcon className="text-joy text-[56px] drop-shadow-[0_3px_0_var(--color-joy-edge)]" />
          <span aria-hidden="true">
            {result.totalStars} / {rewards.maxStars}
          </span>
        </p>
        {earned.length > 0 && (
          <ul aria-label="Medallas nuevas" className="flex gap-6">
            {earned.map((m, i) => (
              <li
                key={m.id}
                data-testid="new-medal"
                aria-label={`Medalla nueva: ${m.name}`}
                className="rounded-card shadow-card motion-safe:animate-medal-in flex flex-col items-center gap-1 bg-white p-4"
                style={{ animationDelay: `${1600 + i * 300}ms` }}
              >
                <PlaceholderArt glyph={MEDAL_GLYPH[m.id] ?? '🏅'} size={72} />
                <span className="font-display text-label text-deep-reward font-bold">{m.name}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 flex gap-6 portrait:flex-col">
          <ButtonLink
            to={`/play/${result.activity}`}
            tone="nature"
            size="lg"
            icon={<ReplayIcon className="text-[56px]" />}
          >
            Volver a jugar
          </ButtonLink>
          <ButtonLink to="/rewards" tone="soft" size="lg">
            Mis medallas
          </ButtonLink>
          <ButtonLink to="/" tone="sound" size="lg" icon={<HomeIcon className="text-[56px]" />}>
            Ir al inicio
          </ButtonLink>
        </div>
      </main>
    </Stage>
  );
}
