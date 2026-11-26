import type { RouteObject } from 'react-router';
import { EngineCheckScreen } from './screens/EngineCheckScreen';
import { GameScreen } from './screens/GameScreen';
import { LevelSelectionScreen } from './screens/LevelSelectionScreen';
import { NotFoundScreen } from './screens/NotFoundScreen';
import { ResultsScreen } from './screens/ResultsScreen';
import { RewardsScreen } from './screens/RewardsScreen';
import { RootLayout } from './screens/RootLayout';
import { WelcomeScreen } from './screens/WelcomeScreen';
import { WorldSelectionScreen } from './screens/WorldSelectionScreen';

/** Rutas lógicas de UX-UI §2. Hash router: funciona offline y en hosting estático sin reescrituras. */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      { path: '/', element: <WelcomeScreen /> },
      { path: '/worlds', element: <WorldSelectionScreen /> },
      { path: '/worlds/:world', element: <LevelSelectionScreen /> },
      { path: '/play/:activity', element: <GameScreen /> },
      { path: '/results', element: <ResultsScreen /> },
      { path: '/rewards', element: <RewardsScreen /> },
      /** Técnica: verifica la integración React + Phaser (no es parte del juego). */
      { path: '/dev/engine', element: <EngineCheckScreen /> },
      { path: '*', element: <NotFoundScreen /> },
    ],
  },
];
