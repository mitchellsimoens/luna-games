import { lazy } from 'react'
import type { GameDefinition } from '../../platform/games/types'
import { GAME_ID } from './save'
import { SplashFleetCard } from './SplashFleetCard'

const loadScreen = () => import('./ui/SplashFleetScreen')

export const splashFleet: GameDefinition = {
  id: GAME_ID,
  title: 'Splash Fleet',
  HubCard: SplashFleetCard,
  Screen: lazy(loadScreen),
  // The 3D scene is a chunk of its own, so ask for it too.
  preload: () => Promise.all([loadScreen(), import('./scene/Stage')]),
}
