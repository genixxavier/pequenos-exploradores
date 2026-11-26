import { useSettingsStore } from '@state/settingsStore';
import { useUiStore } from '@state/uiStore';
import { Button, Modal, MusicIcon, SpeakerIcon, Slider, Toggle, VoiceIcon } from '@ui/components';

/**
 * Configuración (vista 10). Orientada al adulto.
 * PENDIENTE (RF-040): debe abrirse solo tras la puerta para adultos; aún no existe.
 * «Reiniciar progreso» está deshabilitado: no hay progreso ni persistencia todavía.
 */
export function SettingsModal() {
  const open = useUiStore((s) => s.settingsOpen);
  const close = useUiStore((s) => s.closeSettings);
  const s = useSettingsStore();

  return (
    <Modal open={open} title="Configuración" onClose={close}>
      <div className="flex flex-col gap-6">
        <Toggle
          label="Sonidos de animales"
          icon={<SpeakerIcon />}
          checked={s.animalSounds}
          onChange={s.setAnimalSounds}
        />
        <Toggle
          label="Narraciones"
          icon={<VoiceIcon />}
          checked={s.narration}
          onChange={s.setNarration}
        />
        <Toggle
          label="Música ambiental"
          icon={<MusicIcon />}
          checked={s.music}
          onChange={s.setMusic}
        />
        <Slider label="Volumen" value={s.volume} onChange={s.setVolume} />
        <div className="mt-2 grid grid-cols-2 gap-6 portrait:grid-cols-1">
          <Button
            tone="soft"
            size="md"
            disabled
            title="Disponible cuando exista el progreso guardado"
            data-placeholder="true"
          >
            Reiniciar progreso
          </Button>
          <Button tone="nature" size="md" onClick={close}>
            Cerrar
          </Button>
        </div>
      </div>
    </Modal>
  );
}
