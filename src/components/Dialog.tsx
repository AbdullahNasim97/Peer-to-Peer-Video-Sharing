import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';

interface DialogProps {
  title: string;
  icon?: ReactNode;
  onClose: () => void;
  size?: 'sm' | 'md' | 'lg';
  footer?: ReactNode;
  /** Shows above other open dialogs. */
  top?: boolean;
  children: ReactNode;
}

/**
 * The one dialog frame: fixed header and footer, scrolling body, Escape and
 * backdrop to close, and focus that moves in on open and back on close.
 */
export function Dialog({ title, icon, onClose, size = 'sm', footer, top = false, children }: DialogProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  useEscapeKey(onClose);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    // An autoFocus field inside the dialog keeps the focus it already has.
    if (!panelRef.current?.contains(before)) panelRef.current?.focus();
    return () => before?.focus?.();
  }, []);

  return createPortal(
    <div
      className={`modal-overlay ${top ? 'is-top' : ''}`}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={panelRef}
        className={`modal-content dialog dialog-${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <header className="dialog-header">
          <h2 id={titleId} className="dialog-title">{icon}{title}</h2>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </header>
        <div className="dialog-body">{children}</div>
        {footer && <footer className="dialog-footer">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}
