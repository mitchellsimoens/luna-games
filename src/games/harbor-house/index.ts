import { lazy } from 'react'
import type { GameDefinition } from '../../platform/games/types'
import { HarborHouseCard } from './HarborHouseCard'
import { GAME_ID } from './progress'

const loadScreen = () => import('./HarborHouseScreen')

export const harborHouse: GameDefinition = {
  id: GAME_ID,
  title: 'Harbor House',
  HubCard: HarborHouseCard,
  Screen: lazy(loadScreen),
  preload: loadScreen,
}
