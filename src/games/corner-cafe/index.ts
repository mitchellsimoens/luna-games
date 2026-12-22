import { lazy } from 'react'
import type { GameDefinition } from '../../platform/games/types'
import { CornerCafeCard } from './CornerCafeCard'
import { GAME_ID } from './progress'

const loadScreen = () => import('./CornerCafeScreen')

export const cornerCafe: GameDefinition = {
  id: GAME_ID,
  title: 'Corner Café',
  HubCard: CornerCafeCard,
  Screen: lazy(loadScreen),
  preload: loadScreen,
}
