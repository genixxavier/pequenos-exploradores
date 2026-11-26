import { Outlet } from 'react-router';
import { useAudioSettingsSync } from '@ui/hooks/useAudioSettingsSync';
import { SettingsModal } from './SettingsModal';

/** Raíz de todas las rutas: contiene el modal de configuración, accesible desde cualquier pantalla. */
export function RootLayout() {
  useAudioSettingsSync();
  return (
    <>
      <Outlet />
      <SettingsModal />
    </>
  );
}
