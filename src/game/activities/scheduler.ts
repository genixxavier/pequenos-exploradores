/** Espera cancelable: resuelve `true` al cumplirse el plazo y `false` si se cancela antes. */
export function wait(ms: number, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve(false);
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      resolve(false);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve(true);
    }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/** Lectura opaca para TS: la señal puede abortarse durante un `await`. */
export const isAborted = (signal: AbortSignal): boolean => signal.aborted;
