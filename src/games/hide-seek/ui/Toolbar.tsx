export interface ToolbarProps {
  hintsLeft: number;
  canUndo: boolean;
  canErase: boolean;
  disabled: boolean;
  onHint(): void;
  onUndo(): void;
  onErase(): void;
}

export function Toolbar({ hintsLeft, canUndo, canErase, disabled, onHint, onUndo, onErase }: ToolbarProps) {
  return (
    <div className="toolbar" role="toolbar" aria-label="Tools">
      <button
        type="button"
        className="tool"
        aria-label={`Hint, ${hintsLeft} left`}
        disabled={disabled || hintsLeft <= 0}
        onClick={onHint}
      >
        <span className="tool-icon" aria-hidden="true">💡</span>
        <span className="tool-badge" aria-hidden="true">{hintsLeft}</span>
        <span className="tool-label" aria-hidden="true">Hint</span>
      </button>
      <button type="button" className="tool" aria-label="Undo" disabled={disabled || !canUndo} onClick={onUndo}>
        <span className="tool-icon" aria-hidden="true">↩️</span>
        <span className="tool-label" aria-hidden="true">Undo</span>
      </button>
      <button type="button" className="tool" aria-label="Erase all X's" disabled={disabled || !canErase} onClick={onErase}>
        <span className="tool-icon" aria-hidden="true">🧽</span>
        <span className="tool-label" aria-hidden="true">Erase</span>
      </button>
    </div>
  );
}
