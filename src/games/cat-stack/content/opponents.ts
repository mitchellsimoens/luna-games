import { FRIENDS } from '../../../platform/play/friends'
import type { LevelId } from '../engine/match'

/** What just happened, from the opponent's side. */
export type Moment = 'hello' | 'think' | 'uhOh' | 'blocked' | 'drop' | 'close' | 'block' | 'youWin' | 'iWin' | 'draw'

export interface Opponent {
  label: string
  name: string
  emoji: string
  /** One line about how they play. */
  about: string
  lines: Readonly<Record<Moment, readonly string[]>>
}

export const OPPONENTS: Readonly<Record<LevelId, Opponent>> = {
  easy: {
    ...FRIENDS.easy,
    about: 'Drops cats all over the place',
    lines: {
      hello: ['Ribbit! So many cats!'],
      think: ['Eeny, meeny, miny…', 'Hop hop… hmm!', 'Which one, which one?'],
      uhOh: ['Ooh, you have three!', 'Eep! Three cats!'],
      blocked: ['Hey, I wanted that one!', 'Oh! You saw that!'],
      drop: ['Boing!', 'Down you go, kitty!', 'Plop!'],
      close: ['Ribbit! I have three!', 'Look, look! Three!'],
      block: ['Hop! In the way!', 'Not today, kitty!'],
      youWin: ['Wow! Four cats! Again?'],
      iWin: ['I made four? I made FOUR!'],
      draw: ['No room left! So many cats!'],
    },
  },
  medium: {
    ...FRIENDS.medium,
    about: 'Watches out for three in a row',
    lines: {
      hello: ['Brr-illiant! Cats love fish too!'],
      think: ['Waddle, waddle…', 'Let me see…', 'Hmm, chilly choice.'],
      uhOh: ['Flap flap! Three already?', 'Oh no, my feathers!'],
      blocked: ['Hey! I was sliding there!', 'Good flipper work!'],
      drop: ['Slide… plop!', 'There you go, puss!', 'Snug as an egg!'],
      close: ['One more and I dance!', 'Three little cats!'],
      block: ['Stop! Penguin crossing!', 'I saw that one!'],
      youWin: ['Super! High flipper!'],
      iWin: ['Happy feet! That was close!'],
      draw: ['A full house! Good game!'],
    },
  },
  hard: {
    ...FRIENDS.hard,
    about: 'Plans a few cats ahead',
    lines: {
      hello: ['Foxes and cats: sly friends.'],
      think: ['I have a plan…', 'Sniff, sniff…', 'Very interesting…'],
      uhOh: ['Grr, good one!', 'Sly! Very sly!'],
      blocked: ['Drat! You saw it!', 'Who told you?'],
      drop: ['Just where I want it.', 'Watch this one.', 'All part of the plan.'],
      close: ['Do you see it too?', 'My plan is working…'],
      block: ['Too sly for that!', 'My tail was in the way.'],
      youWin: ['You outfoxed a fox!'],
      iWin: ['Outfoxed! Another round?'],
      draw: ['A tie? Well played.'],
    },
  },
  expert: {
    ...FRIENDS.expert,
    about: 'Thinks many cats ahead',
    lines: {
      hello: ['Whooo is ready to think?'],
      think: ['Let me consult my notes…', 'Fascinating…', 'If here, then there…'],
      uhOh: ['Hoo! Excellent thinking.', 'My feathers are ruffled!'],
      blocked: ['Well spotted, friend.', 'Bravo. You saw that.'],
      drop: ['As I calculated.', 'Page two of my plan.', 'A fine spot for a cat.'],
      close: ['Look very carefully…', 'Whooo sees my three?'],
      block: ['I read that chapter.', 'Not quite, my friend.'],
      youWin: ['Whooo is the professor now? You!'],
      iWin: ['A lovely match. Once more?'],
      draw: ['Perfectly even. Remarkable!'],
    },
  },
}
