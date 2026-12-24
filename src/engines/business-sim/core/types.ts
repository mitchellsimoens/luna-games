/** Tile coordinates; `y` grows toward the bottom of the map (world z). */
export interface Tile {
  x: number
  y: number
}
/** Position in thousandths of a tile, so movement stays in whole numbers. */
export type Point = Tile

export const TILE = 1000
/** How close the player must be to a work spot. Staff walk all the way. */
export const REACH = 750
export const TICKS_PER_SECOND = 20

export type Counts = Record<string, number>
export type ActorKind = 'player' | 'worker' | 'customer'

export interface Actor {
  id: string
  kind: ActorKind
  role: string | null
  /** Picks one of the renderer's looks. No gameplay meaning. */
  look: number
  pos: Point
  facing: Point
  /** Where the actor is walking to, and the tile it is currently stepping onto. */
  dest: Tile | null
  step: Tile | null
  /** Player steering, each axis -1000..1000. */
  steer: Point
  carry: Counts
  taskId: string | null
}

export type VisitStatus = 'active' | 'leaving'

export interface Visit {
  id: string
  actorId: string
  archetype: string
  status: VisitStatus
  stage: number
  /** Ticks spent in a timed stage. */
  timer: number
  patience: number
  maxPatience: number
  queueId: string | null
  slot: SlotRef | null
  taskId: string | null
  /** Items made for this visit and not handed over yet. */
  owed: Counts
}

export interface SlotRef {
  facilityId: string
  index: number
}

export type SlotStatus = 'free' | 'reserved' | 'inUse' | 'blocked'

export interface FacilityState {
  id: string
  unlocked: boolean
  slots: SlotStatus[]
  stock: Counts
}

export interface Task {
  id: string
  /** One open task per key: prevents duplicate jobs for the same need. */
  key: string
  defId: string
  facilityId: string
  slotIndex: number | null
  visitId: string | null
  /** Set for restock tasks: the item being delivered. */
  item: string | null
  createdTick: number
  ownerId: string | null
  /** True once the owner is standing at the work spot and making progress. */
  active: boolean
  leaseUntil: number
  progress: number
  /** Where the owner collects a hand-carried item, and where output goes. */
  sourceId: string | null
  intoId: string | null
  /** Workers skip this task until then after failing to reach it. */
  retryTick: number
}

export interface LedgerEntry {
  id: string
  tick: number
  amount: number
  reason: string
}

export interface World {
  packId: string
  seed: number
  tick: number
  rng: number
  nextId: number
  nextSpawnTick: number
  wallet: number
  ledger: LedgerEntry[]
  actors: Actor[]
  visits: Visit[]
  tasks: Task[]
  facilities: FacilityState[]
  queues: Record<string, string[]>
  zones: string[]
  levels: Counts
  counters: Counts
  goalsDone: string[]
  tipsHidden: boolean
}

export type Command =
  | { type: 'steer'; x: number; y: number }
  | { type: 'goToTask'; taskId: string }
  /** `plan` and `set` are indexes, asked for only on the first level. Left out means the first. */
  | { type: 'buy'; upgradeId: string; level: number; plan?: number; set?: number }
  | { type: 'setTips'; hidden: boolean }
  /** Finishes the hands-on job the player is at. */
  | { type: 'finishTask'; taskId: string }
  /** Leaves the player's current job for later. */
  | { type: 'putDown' }
  /** Applies one option to a part of a spot, buying it first when needed. */
  | { type: 'decorate'; spotId: string; partId: string; option: number }
  /** Moves a spot's furniture into another of its layouts. */
  | { type: 'arrange'; spotId: string; layout: number }
  /** Takes the lift the player is standing at to another level. */
  | { type: 'ride'; liftId: string; level: number }

export type RejectReason =
  | 'unknown'
  | 'locked'
  | 'tooExpensive'
  | 'alreadyBought'
  | 'taskGone'
  | 'taskTaken'
  | 'taskBlocked'

export type SimEvent =
  | { type: 'command'; ok: true; command: Command }
  | { type: 'command'; ok: false; command: Command; reason: RejectReason }
  | { type: 'arrived'; visitId: string }
  | { type: 'left'; visitId: string; happy: boolean }
  /** `scored` when the visit had been counted already, and then `happy` as it was counted. Not a lost customer. */
  | { type: 'gaveUp'; visitId: string; scored: boolean; happy: boolean }
  | { type: 'paid'; id: string; amount: number; at: Point }
  /** Money left lying on a place, and the whole purse taken to the till. */
  | { type: 'leftMoney'; facilityId: string; amount: number; at: Point }
  | { type: 'banked'; id: string; amount: number; at: Point }
  | { type: 'taskDone'; taskId: string; defId: string; facilityId: string }
  /** A customer has just asked for a job. */
  | { type: 'asked'; defId: string; facilityId: string }
  | { type: 'bought'; upgradeId: string; level: number }
  | { type: 'goalDone'; goalId: string }
  | { type: 'extraGoalDone'; label: string; reward: number }
  /** `clean` comes a while after `over`, once its crowd has gone and nobody gave up. */
  | { type: 'rush'; phase: 'soon' | 'on' | 'over' | 'clean' }
  | { type: 'wasted'; item: string; qty: number }
  | { type: 'putBack'; item: string; qty: number }

export type BlockReason = 'noStock' | 'outputFull' | 'noPath'
