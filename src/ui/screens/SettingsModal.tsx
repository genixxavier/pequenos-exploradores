import { useState } from 'react';
import { useSaveStore } from '@state/saveStore';
import { useUiStore } from '@state/uiStore';
import {
  Button,
  Modal,
  OfflineStatus,
  MusicIcon,
  SpeakerIcon,
  Slider,
  Toggle,
  VoiceIcon,
} from '@ui/components';

/** Aviso para adultos según cómo se cargó/guarda el progreso (RF-052, RF-054, RF-055). */
function storageNotice(
  status: ReturnType<typeof useSaveStore.getState>['storage']['status'],
  mode: ReturnType<typeof useSaveStore.getState>['storage']['mode'],
): string | null {
  if (mode === 'read-only')
    return 'El progreso lo guardó una versión más nueva de la app. Se puede jugar, pero no se modificará lo guardado.';
  if (mode === 'memory' || status === 'unavailable')
    return 'No se puede guardar en este dispositivo: el progreso se perderá al cerrar la app.';
  if (status === 'reset-after-corruption')
    return 'El guardado estaba dañado y no se pudo recuperar: se empezó de cero.';
  if (status === 'recovered-from-backup')
    return 'El guardado estaba dañado: se recuperó la copia de seguridad.';
  return null;
}

/**
 * Configuración (vista 10). Orientada al adulto.
 * PENDIENTE (RF-040): debe abrirse solo tras la puerta para adultos; aún no existe, por eso el
 * reinicio pide una confirmación explícita antes de borrar.
 */
export function SettingsModal() {
  const open = useUiStore((s) => s.settingsOpen);
  const close = useUiStore((s) => s.closeSettings);
  const settings = useSaveStore((s) => s.save.settings);
  const storage = useSaveStore((s) => s.storage);
  const update = useSaveStore((s) => s.updateSettings);
  const resetProgress = useSaveStore((s) => s.resetProgress);
  const [confirming, setConfirming] = useState(false);

  const closeAll = () => {
    setConfirming(false);
    close();
  };

  if (confirming) {
    return (
      <Modal
        open={open}
        title="¿Borrar todo el progreso?"
        onClose={() => {
          setConfirming(false);
        }}
      >
        <p className="text-body text-ink mb-8 text-center font-semibold">
          Se borrarán estrellas, logros y estadísticas. La configuración se conserva.
        </p>
        <div className="grid grid-cols-2 gap-6 portrait:grid-cols-1">
          <Button
            tone="nature"
            size="md"
            onClick={() => {
              setConfirming(false);
            }}
          >
            Cancelar
          </Button>
          <Button
            tone="soft"
            size="md"
            onClick={() => {
              resetProgress();
              closeAll();
            }}
          >
            Sí, borrar
          </Button>
        </div>
      </Modal>
    );
  }

  const notice = storageNotice(storage.status, storage.mode);

  return (
    <Modal
      open={open}
      title="Configuración"
      onClose={closeAll}
      footer={
        <div className="grid grid-cols-2 gap-6 portrait:grid-cols-1">
          <Button
            tone="soft"
            size="md"
            onClick={() => {
              setConfirming(true);
            }}
          >
            Reiniciar progreso
          </Button>
          <Button tone="nature" size="md" onClick={closeAll}>
            Cerrar
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        {notice && (
          <p
            role="status"
            data-testid="storage-notice"
            className="rounded-card bg-peach text-body text-ink p-4 text-center font-semibold"
          >
            {notice}
          </p>
        )}
        <Toggle
          label="Sonidos de animales"
          icon={<SpeakerIcon />}
          checked={settings.animalSounds}
          onChange={(animalSounds) => {
            update({ animalSounds });
          }}
        />
        <Toggle
          label="Narraciones"
          icon={<VoiceIcon />}
          checked={settings.narration}
          onChange={(narration) => {
            update({ narration });
          }}
        />
        <Toggle
          label="Música ambiental"
          icon={<MusicIcon />}
          checked={settings.music}
          onChange={(music) => {
            update({ music });
          }}
        />
        <OfflineStatus />
        <Slider
          label="Volumen"
          value={settings.masterVolume}
          onChange={(masterVolume) => {
            update({ masterVolume });
          }}
        />
      </div>
    </Modal>
  );
}
