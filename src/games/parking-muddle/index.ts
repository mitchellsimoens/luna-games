import { lazy } from 'react'
import type { GameDefinition } from '../../platform/games/types'
import { ParkingMuddleCard } from './ParkingMuddleCard'
import { GAME_ID } from './save'

const loadScreen = () => import('./ui/ParkingMuddleScreen')

export const parkingMuddle: GameDefinition = {
  id: GAME_ID,
  title: 'Parking Muddle',
  HubCard: ParkingMuddleCard,
  Screen: lazy(loadScreen),
  // The 3D scene is a chunk of its own, so ask for it too.
  preload: () => Promise.all([loadScreen(), import('./scene/Stage')]),
}
