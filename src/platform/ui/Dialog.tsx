import { useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import './dialog.css';

export interface DialogProps {
  title: string;
  /** 'alertdialog' for a question the player must answer, 'dialog' for a result. */
  role?: 'dialog' | 'alertdialog';
  emoji?: string;
  /** Extra class on the card, e.g. for a long, scrolling dialog. */
  className?: string;
  children: ReactNode;
}

/**
 * A centered card over a dimmed backdrop. Put the primary action first and mark it `autoFocus`.
 * Rendered into <body> so no card it is opened from can paint over it (themes live on <html>).
 */
export function Dialog({ title, role = 'dialog', emoji, className, children }: DialogProps) {
  const titleId = useId();
  return createPortal(
    <div className="dialog-backdrop">
      <div className={className ? `dialog card ${className}` : 'dialog card'} role={role} aria-modal="true" aria-labelledby={titleId}>
        {emoji && (
          <div className="dialog-emoji" aria-hidden="true">
            {emoji}
          </div>
        )}
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </div>,
    document.body,
  );
}
