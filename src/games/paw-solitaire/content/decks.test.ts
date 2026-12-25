import { cardName, DECK_IDS, DECKS, isRoyal, pictureOf } from './decks'

it.each(DECK_IDS)('%s has its own picture for every suit and royal', (id) => {
  const deck = DECKS[id]
  expect(new Set([...deck.friends, ...deck.royals]).size).toBe(7)
  expect(pictureOf(0, deck)).toBe(deck.friends[0])
  expect(pictureOf(51, deck)).toBe(deck.royals[2])
})
it('shares no picture between decks', () => {
  const all = DECK_IDS.flatMap((id) => [...DECKS[id].friends, ...DECKS[id].royals])
  expect(new Set(all).size).toBe(all.length)
})
it('names cards', () => {
  expect([cardName(0), cardName(22), cardName(51)]).toEqual(['ace of spades', '10 of hearts', 'king of diamonds'])
  expect([9, 10, 12].map(isRoyal)).toEqual([false, true, true])
})
