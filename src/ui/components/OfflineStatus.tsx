import { useOfflineStore, pwaActions, isSafeToUpdate } from '@state/offlineStore';
import { useUiStore } from '@state/uiStore';
import { percentOf, type OfflineErrorKind, type OfflineState } from '@infra/pwa';
import { Button } from './Button';
import { ProgressBar } from './ProgressBar';

const MB = 1024 * 1024;

const errorText: Record<OfflineErrorKind, string> = {
  network: 'No se pudo descargar todo: revisa la conexión.',
  http: 'El servidor no tiene algún archivo.',
  'not-audio': 'Algún archivo de audio no es válido.',
  'size-mismatch': 'Algún archivo llegó incompleto.',
  'storage-full': 'No hay espacio suficiente en el dispositivo.',
  'storage-error': 'El navegador no pudo guardar los archivos.',
  manifest: 'No se pudo leer la lista de archivos.',
  'no-space': 'No hay espacio suficiente en el dispositivo.',
  'app-not-cached': 'La aplicación aún no está guardada en el dispositivo.',
};

const unsupportedText: Record<NonNullable<OfflineState['unsupportedReason']>, string> = {
  'no-service-worker': 'Este navegador no permite jugar sin conexión.',
  'no-cache-api': 'Este navegador no puede guardar archivos para jugar sin conexión.',
  'insecure-context': 'Para jugar sin conexión hay que abrir la app con HTTPS.',
  'registration-failed': 'No se pudo activar el modo sin conexión en este navegador.',
};

/**
 * Estado de la descarga para jugar sin conexión (zona de adultos): progreso, confirmación de
 * disponibilidad y errores. «Listo» solo aparece cuando TODO está guardado y verificado.
 */
export function OfflineStatus() {
  const offline = useOfflineStore((s) => s.offline);
  const updateAvailable = useOfflineStore((s) => s.updateAvailable);
  const activeScene = useUiStore((s) => s.activeScene);
  if (!offline) return null;
  const manager = pwaActions.manager;
  const { phase } = offline;
  const pct = percentOf(offline);

  return (
    <section
      aria-label="Sin conexión"
      data-testid="offline-status"
      data-phase={phase}
      data-percent={pct}
      className="rounded-card bg-mint text-ink flex flex-col gap-3 p-4"
    >
      <div className="font-display text-label text-deep-nature font-bold">Jugar sin conexión</div>

      {phase === 'unsupported' && (
        <p className="text-body font-semibold" data-testid="offline-unsupported">
          {offline.unsupportedReason ? unsupportedText[offline.unsupportedReason] : ''}
        </p>
      )}
      {phase === 'checking' && <p className="text-body font-semibold">Comprobando…</p>}

      {phase === 'idle' && (
        <>
          <p className="text-body font-semibold">
            {offline.online
              ? `Faltan archivos por guardar (${(offline.progress.bytesTotal / MB).toFixed(1)} MB).`
              : 'Faltan archivos por guardar. Conéctate a internet para descargarlos.'}
          </p>
          {offline.online && (
            <Button
              tone="nature"
              size="md"
              onClick={() => {
                void manager?.start();
              }}
            >
              Descargar para jugar sin conexión
            </Button>
          )}
        </>
      )}

      {phase === 'downloading' && (
        <>
          <ProgressBar
            value={offline.progress.done}
            max={offline.progress.total}
            label="Descarga"
          />
          <p className="text-body font-semibold" data-testid="offline-progress">
            Descargando… {pct} % ({offline.progress.done} de {offline.progress.total})
          </p>
          <Button
            tone="soft"
            size="md"
            onClick={() => {
              manager?.cancel();
            }}
          >
            Cancelar
          </Button>
        </>
      )}

      {phase === 'ready' && (
        <p className="text-body font-semibold" data-testid="offline-ready">
          ✓ Listo para jugar sin conexión ({offline.progress.total} archivos guardados)
        </p>
      )}

      {phase === 'error' && (
        <>
          <p role="alert" className="text-body font-semibold" data-testid="offline-error">
            {offline.error ? errorText[offline.error] : 'Hubo un problema.'}
            {offline.failed.length > 0 && ` (${offline.failed.length} sin guardar)`}
          </p>
          {offline.online && offline.error !== 'storage-full' && offline.error !== 'no-space' && (
            <Button
              tone="nature"
              size="md"
              onClick={() => {
                void manager?.retry();
              }}
            >
              Reintentar
            </Button>
          )}
        </>
      )}

      {updateAvailable && (
        <>
          <p role="status" className="text-body font-semibold" data-testid="update-available">
            Hay una versión nueva de la aplicación. Tu progreso se conserva.
          </p>
          <Button
            tone="sound"
            size="md"
            disabled={!isSafeToUpdate(window.location.hash, activeScene)}
            onClick={() => {
              pwaActions.applyUpdate();
            }}
          >
            Actualizar la aplicación
          </Button>
        </>
      )}
    </section>
  );
}

/**
 * Indicador discreto en la bienvenida (no es un botón): solo aparece mientras se descarga, al
 * quedar todo guardado, o si hubo un problema. No bloquea nada.
 */
export function OfflineBadge() {
  const offline = useOfflineStore((s) => s.offline);
  if (!offline) return null;
  const { phase } = offline;
  if (phase !== 'downloading' && phase !== 'ready' && phase !== 'error') return null;
  const text =
    phase === 'downloading'
      ? `Descargando ${percentOf(offline)} %`
      : phase === 'ready'
        ? '✓ Sin conexión: listo'
        : 'Descarga incompleta';
  return (
    <p
      role="status"
      data-testid="offline-badge"
      data-phase={phase}
      className="rounded-pill bg-ink/80 absolute bottom-4 left-1/2 -translate-x-1/2 px-5 py-1 font-sans text-[18px] font-bold whitespace-nowrap text-white"
    >
      {text}
    </p>
  );
}
