import type { LevelId } from '../engine/match'

/** What just happened, from the opponent's side. `{name}` becomes the piece's name. */
export type Moment = 'hello' | 'youMiss' | 'youHit' | 'youFind' | 'iMiss' | 'iHit' | 'iFind' | 'youWin' | 'iWin'

export interface Opponent {
  level: LevelId
  label: string
  name: string
  emoji: string
  /** One line about how they play. */
  about: string
  lines: Readonly<Record<Moment, readonly string[]>>
}

export const OPPONENTS: Readonly<Record<LevelId, Opponent>> = {
  easy: {
    level: 'easy',
    label: 'Easy',
    name: 'Pip',
    emoji: '🐸',
    about: 'Hops all over the place',
    lines: {
      hello: ['Ribbit! Want to play?'],
      youMiss: ['Tee-hee, nope!', 'Just a puddle!', 'Ribbit! Not there!'],
      youHit: ['Eep! That tickles!', 'Uh-oh, warm!', 'Ooh! You felt something!'],
      youFind: ['You found my {name}!', 'Wow, hello {name}!'],
      iMiss: ['Oops, slippery hands!', 'Splish. Nothing!', 'I got distracted by a fly.'],
      iHit: ['Boing! I bumped something!', 'Ooh, what is that?'],
      iFind: ['Yay, your {name}!'],
      youWin: ['You’re amazing! Again?'],
      iWin: ['I won? I WON! Ribbit!'],
    },
  },
  medium: {
    level: 'medium',
    label: 'Medium',
    name: 'Waddles',
    emoji: '🐧',
    about: 'Never gives up on a clue',
    lines: {
      hello: ['Brr-illiant! Let’s go!'],
      youMiss: ['Cold!', 'Very, very cold!', 'Nothing but snowflakes!'],
      youHit: ['Hey, getting warm!', 'Flap flap! Careful!', 'Oh no, my feathers!'],
      youFind: ['You found my {name}!', 'My {name} waves hello!'],
      iMiss: ['Brrr, missed.', 'I slid too far!', 'Hmph. Empty.'],
      iHit: ['Slide… bump! A clue!', 'Aha! Something’s here!'],
      iFind: ['Hello there, {name}!', 'Got your {name}!'],
      youWin: ['Super game! High flipper!'],
      iWin: ['Happy feet! That was close!'],
    },
  },
  hard: {
    level: 'hard',
    label: 'Hard',
    name: 'Rusty',
    emoji: '🦊',
    about: 'Sniffs out good spots',
    lines: {
      hello: ['I can smell your hiding spots…'],
      youMiss: ['Too sly for you!', 'Not even close!', 'My tail is safe!'],
      youHit: ['Hey! Who told you?', 'Grr, good sniffing!', 'Lucky paws!'],
      youFind: ['My {name}! How did you…', 'Clever! That’s my {name}.'],
      iMiss: ['My nose tricked me.', 'Sniff… nope.', 'Drat!'],
      iHit: ['I knew it! I smell a friend.', 'Sniff sniff… there!'],
      iFind: ['Outfoxed! Your {name}!', 'Peekaboo, {name}!'],
      youWin: ['You outfoxed a fox!'],
      iWin: ['Foxes find everything. Again?'],
    },
  },
  expert: {
    level: 'expert',
    label: 'Expert',
    name: 'Professor Hoot',
    emoji: '🦉',
    about: 'Thinks about every square',
    lines: {
      hello: ['Whooo is ready to think?'],
      youMiss: ['Hmm, not quite.', 'An interesting guess!', 'Think again, friend.'],
      youHit: ['Hoo! Well reasoned.', 'Excellent thinking.', 'My feathers are ruffled!'],
      youFind: ['You worked out my {name}!', 'Bravo! That is my {name}.'],
      iMiss: ['A small mistake.', 'Hmm. Back to my notes.', 'Curious. Empty.'],
      iHit: ['Just as I calculated.', 'My notes were right!'],
      iFind: ['There is your {name}!', 'Solved: your {name}!'],
      youWin: ['Whooo is the professor now? You!'],
      iWin: ['A lovely match. Once more?'],
    },
  },
}

/** A line for a moment. `n` picks which one, so it changes from turn to turn. */
export function lineFor(opponent: Opponent, moment: Moment, n: number, pieceName = ''): string {
  const lines = opponent.lines[moment]
  return lines[Math.abs(n) % lines.length].replace('{name}', pieceName)
}
