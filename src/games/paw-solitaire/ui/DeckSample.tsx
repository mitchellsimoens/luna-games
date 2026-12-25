import type { CSSProperties } from 'react'
import { DECKS, type DeckId } from '../content/decks'

/** Three cards of a deck, held like a hand. */
export function DeckSample({ deck }: { deck: DeckId }) {
  const { royals, friends, back, print } = DECKS[deck]
  return [print, friends[1], royals[2]].map((picture, i) => (
    <i key={i} className="ps-sample" style={{ '--back': i === 0 ? back[0] : undefined, '--turn': `${(i - 1) * 11}deg` } as CSSProperties}>{picture}</i>
  ))
}
