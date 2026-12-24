import { Dialog } from '../../../platform/ui/Dialog';

export interface LeaveDialogProps {
  /** Difficulty labels, e.g. "Easy". */
  current: string;
  requested: string;
  onKeep(): void;
  onLeave(): void;
}

export function LeaveDialog({ current, requested, onKeep, onLeave }: LeaveDialogProps) {
  return (
    <Dialog title="Leave this puzzle?" role="alertdialog" emoji="🧩">
      <p>
        {`Start a new ${requested} puzzle? Your ${current} puzzle will be gone.`}
      </p>
      <div className="dialog-actions">
        <button type="button" className="btn btn-primary" autoFocus onClick={onKeep}>
          Keep my puzzle
        </button>
        <button type="button" className="btn" onClick={onLeave}>
          Start {requested}
        </button>
      </div>
    </Dialog>
  );
}
