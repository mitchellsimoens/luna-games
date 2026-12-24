import { Dialog } from '../../../platform/ui/Dialog'
import type { Opponent } from '../content/opponents'
import type { Match } from '../engine/match'

interface EndDialogProps {
  match: Match
  opponent: Opponent
  stars: number
  /** Fewest throws yet at this level. */
  best: boolean
  onAgain(): void
  onMenu(): void
}

export function EndDialog({ match, opponent, stars, best, onAgain, onMenu }: EndDialogProps) {
  const won = match.status === 'won'
  return (
    <Dialog title={won ? 'You found everybody!' : `${opponent.name} was faster this time`} emoji={won ? '🏆' : opponent.emoji}>
      <p>
        {won ? `It took you ${match.throws.me} throws.` : 'So close! Everybody was happy to play.'}
        {won && best && ' That’s your best yet!'}
      </p>
      {stars > 0 && (
        <p className="dialog-score">
          <strong>⭐ +{stars}</strong>
        </p>
      )}
      <div className="dialog-actions">
        <button type="button" className="btn btn-primary" autoFocus onClick={onAgain}>
          Play again
        </button>
        <button type="button" className="btn" onClick={onMenu}>
          Choose who to play
        </button>
      </div>
    </Dialog>
  )
}
