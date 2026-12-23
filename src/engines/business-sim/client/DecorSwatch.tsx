import type { CSSProperties } from 'react'
import type { DecorOption, DecorPart, Pack } from '../content/schema'

export type SwatchState = 'chosen' | 'yours' | 'buy' | 'locked'

interface SwatchProps {
  pack: Pack
  part: DecorPart
  option: DecorOption
  state: SwatchState
  /** Counts up each time it is refused, so that it wiggles again. */
  wiggle: number
  /** Whether a bonus means anything here. */
  earns: boolean
  onClick(): void
}

const NAMES: Record<SwatchState, (o: DecorOption, pack: Pack) => string> = {
  chosen: (o) => `${o.label}, chosen`,
  yours: (o) => o.label,
  buy: (o, pack) => `${o.label}, ${o.cost} ${pack.currency.label}`,
  locked: (o) => `${o.label}, locked`,
}

export function DecorSwatch({ pack, part, option, state, wiggle, earns, onClick }: SwatchProps) {
  const [a, b = a] = option.colors
  return (
    <button
      type="button"
      className="biz-swatch"
      aria-label={NAMES[state](option, pack) + (earns && option.bonus > 0 ? `, earns ${option.bonus}% more` : '')}
      aria-pressed={state === 'chosen'}
      data-state={state}
      // Two names for the same wiggle, so that the next refusal starts it again.
      data-wiggle={wiggle > 0 ? (wiggle % 2 ? 'odd' : 'even') : undefined}
      onClick={onClick}
    >
      <span className="biz-sample" data-paints={part.paints} style={{ '--a': a, '--b': b } as CSSProperties} aria-hidden="true" />
      <span className="biz-swatch-name" aria-hidden="true">{option.label}</span>
      <span className="biz-swatch-price" aria-hidden="true">
        {state === 'buy' && `${pack.currency.icon} ${option.cost}`}
        {state === 'locked' && '🎯 Goal'}
        {state === 'yours' && 'Yours'}
        {state === 'chosen' && '✓'}
      </span>
      {earns && option.bonus > 0 && <span className="biz-swatch-bonus" aria-hidden="true">+{option.bonus}%</span>}
    </button>
  )
}
