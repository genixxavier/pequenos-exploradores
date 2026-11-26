import { createHashRouter, RouterProvider } from 'react-router';
import { AudioProvider } from '@ui/audio/AudioProvider';
import { routes } from '@ui/routes';

const router = createHashRouter(routes);

export function App() {
  return (
    <AudioProvider>
      <RouterProvider router={router} />
    </AudioProvider>
  );
}
