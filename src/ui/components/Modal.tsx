import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Stage } from './Stage';

export interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Acciones siempre visibles (fuera del área con scroll): p. ej. «Cerrar». */
  footer?: ReactNode;
}

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),[role="switch"]:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * Diálogo modal accesible: role="dialog", Esc cierra, el foco queda atrapado dentro,
 * y al cerrar vuelve al elemento que lo abrió. Se escala con el mismo escenario lógico.
 */
export function Modal({ open, title, onClose, children, footer }: ModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    panel?.querySelector<HTMLElement>(FOCUSABLE)?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !panel) return;
      const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      opener?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <Stage overlay>
      <div
        className="absolute inset-0 grid place-items-center"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="rounded-panel shadow-panel flex max-h-[94%] w-[760px] max-w-[92%] flex-col overflow-hidden bg-white portrait:w-[640px]"
        >
          <h2
            id={titleId}
            className="font-display text-title text-deep-nature shrink-0 px-12 pt-10 pb-4 text-center font-bold"
          >
            {title}
          </h2>
          {/* Si el contenido no cabe, solo esta zona hace scroll: título y acciones quedan a la vista. */}
          <div
            data-testid="modal-body"
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-12 pt-2 pb-6"
          >
            {children}
          </div>
          {footer && (
            <div
              data-testid="modal-footer"
              className="border-card-edge shrink-0 border-t-4 px-12 py-6"
            >
              {footer}
            </div>
          )}
        </div>
      </div>
    </Stage>
  );
}
