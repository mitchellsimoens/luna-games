import { lazy } from 'react'
import type { GameDefinition } from '../../platform/games/types'
import { CatStackCard } from './CatStackCard'
import { GAME_ID } from './save'

const loadScreen = () => import('./ui/CatStackScreen')

export const catStack: GameDefinition = {
  id: GAME_ID,
  title: 'Cat Stack',
  HubCard: CatStackCard,
  Screen: lazy(loadScreen),
  // The 3D scene is a chunk of its own, so ask for it too.
  preload: () => Promise.all([loadScreen(), import('./scene/Stage')]),
}
