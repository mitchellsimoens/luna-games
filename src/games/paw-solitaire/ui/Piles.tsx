import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { cardName, DECKS, pictureOf, rankText, SUIT_SIGNS, suitName, type DeckId } from '../content/decks'
import { isRed, suitOf, type Card } from '../engine/cards'
import { LEVELS } from '../engine/levels'
import type { Round } from '../engine/round'
import { COLUMNS, HOME, STOCK, topOfHome, WASTE, type Move } from '../engine/table'
import type { Spot } from '../scene/layout'

interface PilesProps {
  round: Round
  deck: DeckId
  hint: Move | null
  /** Out of sight, over the 3D picture: only for the keyboard and screen readers. */
  hidden: boolean
  onTap(spot: Spot): void
  onFocus(spot: Spot | null): void
}

const TOP_ROW = [STOCK, WASTE, HOME, HOME + 1, HOME + 2, HOME + 3]
/** Which column lies below each of them. */
const BELOW = [0, 1, 3, 4, 5, 6]

/** The cards in plain HTML: the whole table without WebGL, and the accessible one with it. */
export function Piles({ round, deck, hint, hidden, onTap, onFocus }: PilesProps) {
  const { table, level } = round
  const root = useRef<HTMLDivElement>(null)
  /** Which button the Tab key reaches: a pile, and a place in it. */
  const [at, setAt] = useState<readonly [pile: number, place: number]>([STOCK, 0])
  const inside = useRef(false)

  /** The first place in a column that can be pressed, and the last. */
  const range = (pile: number): readonly [number, number] => {
    const column = table.columns[pile]
    return column ? [column.down, Math.max(column.down, column.cards.length - 1)] : [0, 0]
  }
  const nearest = (pile: number, place: number): readonly [number, number] => {
    const [first, last] = range(pile)
    return [pile, Math.min(last, Math.max(first, place))]
  }
  const [pile, place] = nearest(...at)
  const focus = ([p, i]: readonly [number, number]) => root.current?.querySelector<HTMLElement>(`[data-spot="${p}.${i}"]`)?.focus()

  // The card under the keyboard may have moved away: stay on its pile.
  useEffect(() => {
    if (inside.current && document.activeElement === document.body) focus([pile, place])
  })

  const step = (event: KeyboardEvent) => {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]
    if (!by) return
    event.preventDefault()
    const row = pile < COLUMNS ? null : TOP_ROW.indexOf(pile)
    if (row !== null) return focus(by[1] > 0 ? nearest(BELOW[row], 99) : [TOP_ROW[Math.min(5, Math.max(0, row + by[0]))], 0])
    if (by[1] < 0 && place === range(pile)[0]) return focus([TOP_ROW[BELOW.findLastIndex((column) => column <= pile)], 0])
    focus(by[0] ? nearest(Math.min(COLUMNS - 1, Math.max(0, pile + by[0])), 99) : nearest(pile, place + by[1]))
  }

  const button = (p: number, i: number, count: number, says: string, card: Card | null, shows?: string, style?: CSSProperties) => (
    <button
      key={`${p}.${i}`} type="button" className="ps-card" data-spot={`${p}.${i}`} data-red={(card !== null && isRed(card)) || undefined}
      data-empty={card === null || undefined} style={style} tabIndex={p === pile && i === place ? 0 : -1} aria-label={says}
      data-lit={(hint && ((hint[0] === p && (count === hint[2] || p === STOCK)) || (hint[1] === p && count <= 1 && hint[0] !== STOCK))) || undefined}
      onFocus={() => {
        inside.current = true
        setAt([p, i])
        onFocus({ pile: p, count })
      }}
      onClick={() => onTap({ pile: p, count })}
    >
      {card === null ? <b>{shows}</b> : (
        <>
          <b>{rankText(card)}{SUIT_SIGNS[suitOf(card)]}</b>
          <i>{pictureOf(card, DECKS[deck])}</i>
        </>
      )}
    </button>
  )

  const { stock, waste, columns, home } = table
  const top = waste.at(-1)
  const more = waste.length > 0 && table.pass < LEVELS[level].passes
  return (
    <div
      ref={root} className={hidden ? 'visually-hidden' : 'ps-flat'} role="group" aria-label="Cards" onKeyDown={step}
      onBlur={(e) => {
        // A card that moves away takes the keyboard's place with it; that is not leaving.
        if (!e.target.isConnected || root.current?.contains(e.relatedTarget)) return
        inside.current = false
        onFocus(null)
      }}
    >
      <div className="ps-top">
        {button(STOCK, 0, 0, stock.length > 0 ? `Pack, ${stock.length} cards` : more ? 'Pack is empty, start again' : 'Pack is empty', null, stock.length > 0 ? DECKS[deck].print : more ? '↻' : '×')}
        {button(WASTE, 0, top === undefined ? 0 : 1, top === undefined ? 'No turned cards' : `Turned: ${cardName(top)}`, top ?? null)}
        {home.map((_, suit) => {
          const card = topOfHome(table, suit)
          return button(HOME + suit, 0, card === null ? 0 : 1, card === null ? `Home of the ${suitName(suit)}, empty` : `Home: ${cardName(card)}`, card, SUIT_SIGNS[suit])
        })}
      </div>
      <div className="ps-columns">
        {columns.map(({ cards, down }, p) => (
          <div key={p} role="group" aria-label={`Column ${p + 1}${down > 0 ? `, ${down} face down` : ''}`}>
            {cards.slice(0, down).map((_, i) => <span key={i} className="ps-back" aria-hidden="true" />)}
            {cards.length === 0 ? button(p, 0, 0, 'Empty place for a king', null, '') : cards.slice(down).map((card, i) => button(p, down + i, cards.length - down - i, cardName(card), card))}
          </div>
        ))}
      </div>
    </div>
  )
}
