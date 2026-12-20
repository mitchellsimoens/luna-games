import { lazy } from 'react'
import type { GameDefinition } from '../../platform/games/types'
import { HideSeekCard } from './HideSeekCard'

export type { HideSeekGameOptions } from './ui/request'

export const hideSeek: GameDefinition = {
  id: 'hide-seek',
  title: 'Hide & Seek Cats',
  HubCard: HideSeekCard,
  Screen: lazy(() => import('./ui/GameScreen')),
}
