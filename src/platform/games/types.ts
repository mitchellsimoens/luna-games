import type { ComponentType, LazyExoticComponent } from 'react'
import type { Profile } from '../storage/profileRepo'

export interface GameScreenProps {
  profile: Profile
  options: unknown
  onExit(): void
  onScore(delta: number): void
}

export interface GameDefinition {
  id: string
  title: string
  HubCard: ComponentType<{ profile: Profile; onPlay(options: unknown): void }>
  Screen: LazyExoticComponent<ComponentType<GameScreenProps>>
  /** Fetches the screen's code ahead of time (idle warm-up). */
  preload?(): Promise<unknown>
}
