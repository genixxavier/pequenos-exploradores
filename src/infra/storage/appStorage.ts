import { APP_VERSION } from '@shared/version';
import { today } from '@shared/day';
import { StorageService, browserStore } from './StorageService';

/** Servicio único de la aplicación. */
export const appStorage = new StorageService({
  store: browserStore(),
  today,
  appVersion: APP_VERSION,
});
