import type { Hint } from './hint';

export interface HintPanelProps {
  hint: Hint;
  onApply(): void;
  onDismiss(): void;
}

export function HintPanel({ hint, onApply, onDismiss }: HintPanelProps) {
  return (
    <div className="hint-panel card" role="status" data-kind={hint.kind}>
      <p className="hint-text">
        <span aria-hidden="true">💡 </span>
        {hint.message}
      </p>
      <div className="hint-actions">
        {hint.kind === 'eliminate' && (
          <button type="button" className="btn btn-primary hint-apply" onClick={onApply}>
            Apply
          </button>
        )}
        <button type="button" className="btn" onClick={onDismiss}>
          Got it
        </button>
      </div>
    </div>
  );
}
