import { lazy } from 'react'
import type { GameDefinition } from '../../platform/games/types'
import { BlockPartyCard } from './BlockPartyCard'
import { GAME_ID } from './save'

const loadScreen = () => import('./ui/BlockPartyScreen')

export const blockParty: GameDefinition = {
  id: GAME_ID,
  title: 'Block Party',
  HubCard: BlockPartyCard,
  Screen: lazy(loadScreen),
  // The 3D scene is a chunk of its own, so ask for it too.
  preload: () => Promise.all([loadScreen(), import('./scene/Stage')]),
}
