import { lineFor, type Moment, type Opponent } from '../content/opponents'
import type { World } from '../content/worlds'
import { pieceAt } from '../engine/board'
import type { Match } from '../engine/match'
import type { PieceId } from '../engine/shapes'
import type { Flight, Landed } from './useMatch'

interface Now {
  match: Match
  flight: Flight | null
  landed: Landed | null
  world: World
  opponent: Opponent
}

interface Hiding {
  /** The friend being moved. */
  picked: PieceId | null
  /** The last move or turn did not fit. */
  refused: boolean
}

function summary({ by, hits }: Landed, world: World): { moment: Moment; name: string } {
  const found = hits.find((h) => h.kind === 'found')
  const mine = by === 'me'
  if (found?.piece) return { moment: mine ? 'youFind' : 'iFind', name: world.friends[found.piece].name }
  if (hits.some((h) => h.kind === 'hit')) return { moment: mine ? 'youHit' : 'iHit', name: '' }
  return { moment: mine ? 'youMiss' : 'iMiss', name: '' }
}

/** What the opponent says in its bubble. */
export function chatter({ match, landed, world, opponent }: Now): string {
  if (match.status === 'won') return lineFor(opponent, 'youWin', 0)
  if (match.status === 'lost') return lineFor(opponent, 'iWin', 0)
  if (!landed) return lineFor(opponent, 'hello', 0)
  const { moment, name } = summary(landed, world)
  return lineFor(opponent, moment, landed.id, name)
}

/** The plain facts, for the banner and for screen readers. */
export function news({ match, flight, landed, world, opponent }: Now, { picked, refused }: Hiding): string {
  if (match.status === 'placing') {
    if (!picked) return 'Hide your friends! Drag to move, tap to turn.'
    const { name } = world.friends[picked]
    return refused ? `No room there for the ${name}.` : `The ${name} is ready to move or turn.`
  }
  if (match.status === 'won') return 'You found everybody!'
  if (match.status === 'lost') return `${opponent.name} found everybody first.`
  if (flight) return flight.by === 'me' ? 'Here it goes…' : `${opponent.name} throws…`
  if (!landed) return match.turn === 'me' ? 'Your turn! Tap a square.' : `${opponent.name} is thinking…`
  const { moment, name } = summary(landed, world)
  switch (moment) {
    case 'youFind':
      return `You found the ${name}!`
    case 'youHit':
      return 'Somebody is here! Look next to it.'
    case 'youMiss':
      return `${world.miss} Nobody there.`
    case 'iFind':
      return `${opponent.name} found your ${name}. It left you a Big Splash! Your turn!`
    case 'iHit':
      {
      const touched = pieceAt(match.boards.me, landed.hits.find((h) => h.kind === 'hit')?.cell ?? -1)
      return `${opponent.name} touched your ${touched ? world.friends[touched.id].name : 'friend'}! Your turn!`
    }
    default:
      return `${opponent.name} missed. Your turn!`
  }
}
