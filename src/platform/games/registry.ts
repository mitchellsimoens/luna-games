import { blockParty } from '../../games/block-party'
import { catStack } from '../../games/cat-stack'
import { cornerCafe } from '../../games/corner-cafe'
import { harborHouse } from '../../games/harbor-house'
import { hideSeek } from '../../games/hide-seek'
import { mahjongGarden } from '../../games/mahjong-garden'
import { parkingMuddle } from '../../games/parking-muddle'
import { pawSolitaire } from '../../games/paw-solitaire'
import { splashFleet } from '../../games/splash-fleet'
import { treasureShells } from '../../games/treasure-shells'
import type { GameDefinition } from './types'

export const GAMES: GameDefinition[] = [hideSeek, harborHouse, cornerCafe, splashFleet, blockParty, catStack, parkingMuddle, treasureShells, pawSolitaire, mahjongGarden]
