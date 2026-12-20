import { useId, type ReactNode } from 'react';

export interface DialogProps {
  title: string;
  /** 'alertdialog' for a question the player must answer, 'dialog' for a result. */
  role?: 'dialog' | 'alertdialog';
  emoji?: string;
  children: ReactNode;
}

/** A centered card over a dimmed backdrop. Put the primary action first and mark it `autoFocus`. */
export function Dialog({ title, role = 'dialog', emoji, children }: DialogProps) {
  const titleId = useId();
  return (
    <div className="dialog-backdrop">
      <div className="dialog card" role={role} aria-modal="true" aria-labelledby={titleId}>
        {emoji && (
          <div className="dialog-emoji" aria-hidden="true">
            {emoji}
          </div>
        )}
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </div>
  );
}
