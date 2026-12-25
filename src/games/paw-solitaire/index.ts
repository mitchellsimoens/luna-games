import { lazy } from 'react'
import type { GameDefinition } from '../../platform/games/types'
import { PawSolitaireCard } from './PawSolitaireCard'
import { GAME_ID } from './save'

const loadScreen = () => import('./ui/PawSolitaireScreen')

export const pawSolitaire: GameDefinition = {
  id: GAME_ID,
  title: 'Paw Solitaire',
  HubCard: PawSolitaireCard,
  Screen: lazy(loadScreen),
  // The 3D scene is a chunk of its own, so ask for it too.
  preload: () => Promise.all([loadScreen(), import('./scene/Stage')]),
}
