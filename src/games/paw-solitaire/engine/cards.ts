/** A card is a number from 0 to 51: thirteen of each suit, ace first. */
export type Card = number

export const SUITS = ['spades', 'hearts', 'clubs', 'diamonds'] as const
export const RANKS = 13
export const DECK = SUITS.length * RANKS

export const suitOf = (card: Card): number => Math.floor(card / RANKS)
/** 0 is the ace, 12 the king. */
export const rankOf = (card: Card): number => card % RANKS
export const isRed = (card: Card): boolean => suitOf(card) % 2 === 1
export const KING = RANKS - 1

/** `card` may lie on `under` in a column: one lower, and the other colour. */
export const follows = (card: Card, under: Card): boolean => rankOf(card) === rankOf(under) - 1 && isRed(card) !== isRed(under)
