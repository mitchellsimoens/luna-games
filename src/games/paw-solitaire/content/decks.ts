import { RANKS, rankOf, suitOf, type Card } from '../engine/cards'

export const DECK_IDS = ['paws', 'sea', 'sweets', 'space'] as const
export type DeckId = (typeof DECK_IDS)[number]

export interface Deck {
  name: string
  /** One friend for each suit: spades, hearts, clubs, diamonds. */
  friends: readonly [string, string, string, string]
  /** Jack, queen and king, from small to big. */
  royals: readonly [string, string, string]
  /** The backs: two colours, and what is printed on them. */
  back: readonly [string, string]
  print: string
}

export const DECKS: Readonly<Record<DeckId, Deck>> = {
  paws: { name: 'Paws', friends: ['🐼', '🐶', '🐨', '🦊'], royals: ['🐭', '🐱', '🦁'], back: ['#e2725b', '#f6b59c'], print: '🐾' },
  sea: { name: 'Sea', friends: ['🐳', '🐙', '🐢', '🐠'], royals: ['🦀', '🐬', '🦈'], back: ['#1d7fa6', '#6fd0dc'], print: '🐚' },
  sweets: { name: 'Sweets', friends: ['🍩', '🍓', '🍇', '🍊'], royals: ['🍪', '🧁', '🎂'], back: ['#e8579a', '#ffc4de'], print: '🍬' },
  space: { name: 'Space', friends: ['🪐', '🚀', '🌙', '🌟'], royals: ['👽', '🛸', '🤖'], back: ['#40318f', '#8f7bf0'], print: '✨' },
}

const RANK_TEXTS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
const RANK_NAMES = ['ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'jack', 'queen', 'king']
const SUIT_NAMES = ['spades', 'hearts', 'clubs', 'diamonds']
/** The last sign asks for a letter, not a coloured picture. */
export const SUIT_SIGNS = ['♠\uFE0E', '♥\uFE0E', '♣\uFE0E', '♦\uFE0E']

export const rankText = (card: Card): string => RANK_TEXTS[rankOf(card)]
export const suitName = (suit: number): string => SUIT_NAMES[suit]
export const cardName = (card: Card): string => `${RANK_NAMES[rankOf(card)]} of ${SUIT_NAMES[suitOf(card)]}`
const FIRST_ROYAL = RANKS - 3
export const isRoyal = (card: Card): boolean => rankOf(card) >= FIRST_ROYAL
export const pictureOf = (card: Card, deck: Deck): string => (isRoyal(card) ? deck.royals[rankOf(card) - FIRST_ROYAL] : deck.friends[suitOf(card)])
