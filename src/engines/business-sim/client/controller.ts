import type { Pack } from '../content/schema'
import { TICKS_PER_SECOND, type Command, type SimEvent, type Tile, type World } from '../core/types'
import type { SceneView } from '../render/view'
import { createSim, type Sim } from '../systems/sim'
import { createSaveSession, type SaveSession, type SaveStore } from './saveSession'
import { createSteerInput, type Joystick, type SteerInput } from './steerInput'
import { createTabLock, type TabLock } from './tabLock'
import { toastFor, type Toast } from './words'

const TICK_MS = 1000 / TICKS_PER_SECOND
const MAX_STEPS_PER_FRAME = 5
const AUTOSAVE_TICKS = 10 * TICKS_PER_SECOND
/** The HUD refreshes a few times a second; the 3D view refreshes every frame. */
const HUD_TICKS = 4
const TOAST_MS = 3500

export type Phase = 'loading' | 'playing' | 'otherTab' | 'noGraphics'

export interface GameState {
  phase: Phase
  world: World
  paused: boolean
  /** The device dropped the 3D picture and has not given it back yet. */
  pictureLost: boolean
  toasts: Toast[]
  joystick: Joystick | null
}

export interface ControllerOptions {
  pack: Pack
  store: SaveStore
  lockName: string
  seed: number
  /** Throws when the device cannot draw 3D. */
  createView(canvas: HTMLCanvasElement): SceneView
  locks?: LockManager
}

type PauseReason = 'panel' | 'hidden' | 'graphics'

/** Runs one game: clock, saving, tab lock, input and view. React only displays its state. */
export class GameController {
  readonly pack: Pack
  private onGoal: (goalId: string) => void = () => {}
  private onTap: (tile: Tile) => void = () => {}
  private readonly options: ControllerOptions
  private readonly session: SaveSession
  private readonly lock: TabLock
  private readonly listeners = new Set<() => void>()
  private readonly pauses = new Set<PauseReason>()
  private sim: Sim
  private state: GameState
  private canvas: HTMLCanvasElement | null = null
  private view: SceneView | null = null
  private input: SteerInput | null = null
  private previous: World
  private frame = 0
  private lastTime: number | null = null
  private owed = 0
  private savedTick = 0
  private toastId = 0
  /** Rises on every start and stop, so work left over from an earlier start is ignored. */
  private run = 0
  private recent: SimEvent[] = []
  private speed = 1
  /** A close-up has the keys. */
  private keysHeld = false

  constructor(options: ControllerOptions) {
    this.options = options
    this.pack = options.pack
    this.session = createSaveSession(options.pack, options.store)
    this.lock = createTabLock(options.lockName, () => this.loseTab(), options.locks)
    this.sim = createSim(options.pack, options.seed)
    this.previous = this.sim.snapshot()
    this.state = { phase: 'loading', world: this.previous, paused: false, pictureLost: false, toasts: [], joystick: null }
  }

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }
  getState = (): GameState => this.state

  async start(canvas: HTMLCanvasElement, takeOver = false): Promise<void> {
    const run = ++this.run
    this.canvas = canvas
    const mine = await this.lock.acquire(takeOver)
    if (run !== this.run) return
    if (!mine) return this.set({ phase: 'otherTab' })

    const { world, fromBackup, unreadable, kept } = this.session.open()
    this.sim = createSim(this.pack, this.options.seed, world ?? undefined)
    this.sim.enqueue({ type: 'steer', x: 0, y: 0 })
    this.previous = this.sim.snapshot()
    this.savedTick = this.previous.tick
    this.set({ world: this.previous })
    if (!this.buildView()) return this.set({ phase: 'noGraphics' })

    this.input = createSteerInput(canvas, (x, y) => this.steer(x, y), (joystick) => this.set({ joystick }), () => this.pauses.size === 0 && !this.keysHeld, this.tap)
    canvas.addEventListener('webglcontextlost', this.contextLost)
    canvas.addEventListener('webglcontextrestored', this.contextRestored)
    document.addEventListener('visibilitychange', this.visibility)
    window.addEventListener('pagehide', this.saveNow)
    this.set({ phase: 'playing' })
    this.visibility()
    if (fromBackup) this.toast('🧺', 'We loaded your backup save.')
    else if (unreadable) this.toast('🧺', `We couldn’t open your old game, so here’s a new one.${kept ? ' We kept the old one safe.' : ''}`)
    this.lastTime = null
    this.frame = requestAnimationFrame(this.loop)
  }

  stop(): void {
    this.run++
    this.halt()
    this.lock.release()
  }

  /** Makes the other tab let go, then plays here. */
  playHere = (): void => {
    if (this.canvas) void this.start(this.canvas, true)
  }

  setOnGoal(onGoal: (goalId: string) => void): void {
    this.onGoal = onGoal
  }

  setOnTap(onTap: (tile: Tile) => void): void {
    this.onTap = onTap
  }

  /** Points the camera at a decorating spot, or back at the player. */
  focus(spotId: string | null, cover: { bottom: number; right: number }): void {
    this.view?.focus?.(spotId, cover)
  }

  send = (command: Command): void => this.sim.enqueue(command)

  /** Runs a command right away, even though an open panel has the game paused. */
  apply = (command: Command): void => {
    this.send(command)
    this.tick()
  }

  setPanelOpen = (open: boolean): void => {
    if (open) this.pause('panel')
    else this.resume('panel')
  }

  /** Keeps the keys from steering, and lets go of any that are down. The game runs on. */
  holdKeys(held: boolean): void {
    this.keysHeld = held
    if (held) this.input?.reset()
  }

  current = (): World => this.sim.snapshot()

  /** Replaces the whole game, for importing a file or starting over. */
  replaceWorld(world: World | null): void {
    this.sim = createSim(this.pack, this.options.seed, world ?? undefined)
    // A save made while walking would otherwise carry on walking by itself.
    this.sim.enqueue({ type: 'steer', x: 0, y: 0 })
    this.previous = this.sim.snapshot()
    this.write((next) => this.session.replace(next))
    this.set({ world: this.previous })
    this.view?.reset()
  }

  saveNow = (): void => this.write((world) => this.session.save(world))

  toast(icon: string, text: string): void {
    const toast = { id: ++this.toastId, icon, text }
    // Never pile up: the newest three are enough.
    this.set({ toasts: [...this.state.toasts, toast].slice(-3) })
    setTimeout(() => this.set({ toasts: this.state.toasts.filter((t) => t.id !== toast.id) }), TOAST_MS)
  }

  /** Numbers for the developer panel. */
  debug = () => ({ hash: this.sim.hash(), events: this.recent, ...(this.view?.stats() ?? { calls: 0, triangles: 0 }) })
  /** Ticks to run per tick of real time. Only the developer panel changes it. */
  setSpeed(speed: number): void {
    this.speed = speed
  }

  private set(patch: Partial<GameState>): void {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((fn) => fn())
  }

  private write(save: (world: World) => boolean): void {
    if (this.state.phase !== 'playing') return
    const world = this.sim.snapshot()
    this.savedTick = world.tick
    if (!save(world)) this.loseTab()
  }

  private tap = (x: number, y: number): void => {
    const tile = this.view?.tileAt?.(x, y)
    if (tile) this.onTap(tile)
  }

  private steer(x: number, y: number): void {
    // Letting go always counts; new directions wait until play resumes.
    if (this.pauses.size === 0 || (x === 0 && y === 0)) this.send({ type: 'steer', x, y })
  }

  private buildView(): boolean {
    this.view?.dispose()
    this.view = null
    if (!this.canvas) return false
    try {
      this.view = this.options.createView(this.canvas)
      // Not `previous`: a purchase made while paused is only in the newest world.
      const now = this.sim.snapshot()
      this.view.draw(now, now, 1, 0, false)
      return true
    } catch (err) {
      console.error('The 3D view could not start', err)
      return false
    }
  }

  private halt(): void {
    this.saveNow()
    cancelAnimationFrame(this.frame)
    this.input?.dispose()
    this.input = null
    this.view?.dispose()
    this.view = null
    this.canvas?.removeEventListener('webglcontextlost', this.contextLost)
    this.canvas?.removeEventListener('webglcontextrestored', this.contextRestored)
    document.removeEventListener('visibilitychange', this.visibility)
    window.removeEventListener('pagehide', this.saveNow)
    this.pauses.clear()
    this.set({ phase: 'loading', paused: false, pictureLost: false, joystick: null })
  }

  /** Another tab took over. Its save is newer, so nothing more is written from here. */
  private loseTab(): void {
    this.set({ phase: 'otherTab' })
    this.halt()
    this.lock.release()
    this.set({ phase: 'otherTab' })
  }

  private pause(reason: PauseReason): void {
    if (this.pauses.has(reason)) return
    this.pauses.add(reason)
    this.input?.reset()
    this.saveNow()
    this.set({ paused: true, pictureLost: this.pauses.has('graphics') })
  }

  private resume(reason: PauseReason): void {
    if (!this.pauses.delete(reason)) return
    this.set({ pictureLost: this.pauses.has('graphics') })
    if (this.pauses.size > 0) return
    this.lastTime = null
    this.owed = 0
    this.set({ paused: false })
  }

  private visibility = (): void => {
    if (document.visibilityState === 'hidden') this.pause('hidden')
    else this.resume('hidden')
  }
  private contextLost = (e: Event): void => {
    e.preventDefault()
    this.pause('graphics')
  }
  private contextRestored = (): void => {
    if (this.buildView()) this.resume('graphics')
    else this.set({ phase: 'noGraphics' })
  }

  private loop = (time: number): void => {
    this.frame = requestAnimationFrame(this.loop)
    const elapsed = this.lastTime === null ? 0 : time - this.lastTime
    this.lastTime = time
    if (this.pauses.size === 0) this.advance(elapsed)
    if (this.pauses.has('graphics') || this.pauses.has('hidden')) return
    this.view?.draw(this.previous, this.sim.snapshot(), this.pauses.size > 0 ? 1 : this.owed / TICK_MS, elapsed / 1000, this.pauses.has('panel'))
  }

  private advance(elapsed: number): void {
    this.owed += elapsed
    let steps = 0
    while (this.owed >= TICK_MS && steps < MAX_STEPS_PER_FRAME) {
      this.owed -= TICK_MS
      steps++
      for (let i = 0; i < this.speed; i++) this.tick()
    }
    // After a long stall, lose the time instead of racing to catch up.
    if (this.owed >= TICK_MS) this.owed = 0
  }

  private tick(): void {
    this.previous = this.sim.snapshot()
    const events = this.sim.step()
    const world = this.sim.snapshot()
    this.view?.play(events, world)
    const important = this.handle(events)
    if (important || world.tick % HUD_TICKS === 0) this.set({ world })
    if (important || world.tick - this.savedTick >= AUTOSAVE_TICKS) this.saveNow()
  }

  private handle(events: SimEvent[]): boolean {
    let important = false
    if (events.length > 0) this.recent = [...this.recent, ...events].slice(-8)
    for (const e of events) {
      const toast = toastFor(e, this.pack)
      if (toast) this.toast(toast.icon, toast.text)
      if (e.type === 'goalDone') this.onGoal(e.goalId)
      const moneyNews = e.type === 'goalDone' || e.type === 'extraGoalDone' || e.type === 'bought' || e.type === 'banked'
      if (moneyNews || (e.type === 'command' && e.command.type !== 'steer')) important = true
    }
    return important
  }
}
