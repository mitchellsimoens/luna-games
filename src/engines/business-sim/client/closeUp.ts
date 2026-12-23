import type { ComponentType } from 'react'
import type { ItemDef } from '../content/schema'
import type { Counts } from '../core/types'

/** What the engine gives the close-up of a hands-on job. The business keeps running behind it. */
export interface CloseUpProps {
  /** What the customer ordered, by item id. */
  wants: Counts
  items: readonly ItemDef[]
  onDone(): void
  /** Leaves the job for later. */
  onLater(): void
}

/** A game's close-ups, by task id. */
export type CloseUps = Readonly<Record<string, ComponentType<CloseUpProps>>>
