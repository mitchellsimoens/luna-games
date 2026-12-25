import { lazy } from 'react'
import type { GameDefinition } from '../../platform/games/types'
import { GAME_ID } from './save'
import { TreasureShellsCard } from './TreasureShellsCard'

const loadScreen = () => import('./ui/TreasureShellsScreen')

export const treasureShells: GameDefinition = {
  id: GAME_ID,
  title: 'Treasure Shells',
  HubCard: TreasureShellsCard,
  Screen: lazy(loadScreen),
  // The 3D scene is a chunk of its own, so ask for it too.
  preload: () => Promise.all([loadScreen(), import('./scene/Stage')]),
}
