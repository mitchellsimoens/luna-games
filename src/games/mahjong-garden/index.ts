import { lazy } from 'react'
import type { GameDefinition } from '../../platform/games/types'
import { MahjongGardenCard } from './MahjongGardenCard'
import { GAME_ID } from './save'

const loadScreen = () => import('./ui/MahjongGardenScreen')

export const mahjongGarden: GameDefinition = {
  id: GAME_ID,
  title: 'Mahjong Garden',
  HubCard: MahjongGardenCard,
  Screen: lazy(loadScreen),
  // The 3D scene is a chunk of its own, so ask for it too.
  preload: () => Promise.all([loadScreen(), import('./scene/Stage')]),
}
