import type { Object3D } from 'three'
import type { FacilityState } from '../core/types'

export interface PlaceSigns {
  /** Its upkeep job is waiting. */
  untidy: boolean
  /** For a growing place: the step it is at, and whether that waits for its job, is waiting, or is in bloom. */
  grow?: { step: number; phase: 'need' | 'wait' | 'bloom'; /** It has been in bloom before. */ again?: boolean }
}

export interface PropModel {
  object: Object3D
  /** A part of `object` that goes slowly round, unless the player asked for less motion. */
  turns?: Object3D
  /** Shows the facility's state, such as mess or low stock, and the items customers here are using now. */
  update?(state: FacilityState, served: readonly string[], signs?: PlaceSigns): void
}
/** The colours the player chose, for a prop that can take them. Missing means the look it always had. */
export interface PropPaint {
  colors: readonly string[]
  option: string
}
/** Builds a prop centred on its tiles, standing on y = 0. One tile is one unit. */
export type PropBuilder = (size: { w: number; h: number }, paint?: PropPaint) => PropModel

export interface Look {
  skin: string
  hair: string
  top: string
  bottom: string
  hairStyle: 'short' | 'long' | 'bun' | 'cap'
  /** Staff wear an apron so they stand out from customers. */
  apron?: string
}

/** How a customer who drives looks. */
export interface VehicleLook {
  body: string
  /** Bumpers and stripe. */
  trim: string
}

/** Colours of money left lying about. */
export interface MoneyLook {
  note: string
  /** The paper band around a bundle of notes. */
  band: string
  coin: string
}

/** Everything a game supplies about how it looks. */
export interface SceneKit {
  background: string
  floor: [string, string]
  floorAlt: [string, string]
  zoneFloor: [string, string]
  wall: string
  wallTop: string
  /** What is around the building, and where a section could still be built. */
  ground: string
  /** The surface customers drive on. Grey when missing. */
  lane?: string
  /** A door that leads to a section which is not open yet. */
  door: string
  props: Record<string, PropBuilder>
  player: Look
  staff: Look[]
  customers: Look[]
  /** Customers on a lane. Picked by the same `looks` numbers; plain ones are used when this is missing. */
  vehicles?: VehicleLook[]
  /** Colour of each item when carried. */
  items: Record<string, string>
  /** Green notes and gold coins when missing. */
  money?: MoneyLook
}
