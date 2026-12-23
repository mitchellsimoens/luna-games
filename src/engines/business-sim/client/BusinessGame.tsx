import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { effectivePack } from '../content/layouts'
import type { Pack } from '../content/schema'
import type { SceneKit } from '../render/kit'
import { createSceneView, type SceneView } from '../render/view'
import { currentTip, quote } from '../systems/economy'
import { goalNow } from '../systems/endless'
import { GameController } from './controller'
import type { CloseUps } from './closeUp'
import { HandsOn } from './HandsOn'
import { closeUpJob } from './handsOnJobs'
import { DecorateSheet } from './DecorateSheet'
import { LevelChip, LiftControls, LiftDoors } from './Lifts'
import { Panel } from './Panel'
import { PurseChip } from './PurseChip'
import { JobsPanel, PausePanel, TeamPanel, UpgradesPanel } from './panels'
import { RushBanner } from './RushBanner'
import type { SaveStore } from './saveSession'
import { useDecorate } from './useDecorate'
import './business-game.css'

export interface BusinessGameProps {
  pack: Pack
  scene: SceneKit
  store: SaveStore
  /** Unique per player and game: only one tab at a time may play it. */
  lockName: string
  seed?: number
  /** CSS variables (`--biz-*`) that give the screen this game's colours. */
  colors?: Record<`--biz-${string}`, string>
  onExit(): void
  onGoal(goalId: string): void
  closeUps?: CloseUps
  /** For tests, which cannot draw 3D. */
  createView?(canvas: HTMLCanvasElement): SceneView
}

type OpenPanel = 'jobs' | 'upgrades' | 'team' | 'pause' | 'decorate'

const PANELS: Record<OpenPanel, { title: string; icon: string }> = {
  jobs: { title: 'Jobs', icon: '📋' },
  upgrades: { title: 'Upgrades', icon: '⭐' },
  team: { title: 'Team', icon: '👋' },
  pause: { title: 'Paused', icon: '⏸️' },
  decorate: { title: 'Decorate', icon: '🎨' },
}

// Only exists in development builds, at `?debug`.
const DebugPanel = import.meta.env.DEV ? lazy(() => import('./DebugPanel')) : null

const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]

export function BusinessGame(props: BusinessGameProps) {
  const { pack: written, scene, store, lockName, seed, colors, onExit, onGoal, closeUps, createView } = props
  const canvas = useRef<HTMLCanvasElement>(null)
  const [controller] = useState(
    () =>
      new GameController({
        pack: written,
        store,
        lockName,
        seed: seed ?? randomSeed(),
        createView: createView ?? ((c) => createSceneView(c, written, scene)),
      }),
  )
  const state = useSyncExternalStore(controller.subscribe, controller.getState)
  const [panel, setPanel] = useState<OpenPanel | null>(null)
  const { world, phase } = state
  // Everything on screen asks about tiles where the chosen plans put them.
  const pack = effectivePack(written, world.counters)
  const closeUp = phase === 'playing' && closeUpJob(world, pack, closeUps) !== null

  useEffect(() => {
    controller.setOnGoal(onGoal)
  }, [controller, onGoal])
  useEffect(() => {
    if (canvas.current) void controller.start(canvas.current)
    return () => controller.stop()
  }, [controller])
  useEffect(() => {
    controller.setPanelOpen(panel !== null)
  }, [controller, panel, phase])
  useEffect(() => {
    controller.holdKeys(closeUp)
  }, [controller, closeUp])
  useEffect(() => {
    // Escape means "later" to a close-up.
    if (panel !== null || closeUp) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPanel('pause')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [panel, closeUp])

  const close = () => setPanel(null)
  const decor = useDecorate(controller, pack, panel === 'decorate', () => setPanel('decorate'))
  const goal = goalNow(world, pack)
  const tip = currentTip(world, pack)
  const openJobs = world.tasks.filter((t) => !t.ownerId).length
  const canBuy = pack.upgrades.filter((u) => quote(world, pack, u.id)?.problem === null).length
  const blocked = phase === 'otherTab' || phase === 'noGraphics' || state.pictureLost

  return (
    <div className="biz" style={colors as CSSProperties} data-phase={phase} data-panel={panel ?? undefined}>
      <div className="biz-game" inert={panel !== null || blocked}>
        <canvas ref={canvas} className="biz-canvas" aria-label={`${pack.title}. Use the Jobs button for a list of what to do.`} role="img" />
        <LiftDoors world={world} pack={pack} />
        <header className="biz-top" inert={closeUp}>
          <button type="button" className="biz-round" aria-label="Back to games" onClick={onExit}>
            <span aria-hidden="true">‹</span>
          </button>
          <h1>{pack.title}</h1>
          <p className="biz-coins">
            <span aria-hidden="true">{pack.currency.icon}</span> <span key={world.wallet} className="biz-pop">{world.wallet}</span>
            <span className="biz-hidden"> {pack.currency.label}</span>
            <PurseChip world={world} pack={pack} />
          </p>
          <button type="button" className="biz-round" aria-label="Pause" onClick={() => setPanel('pause')}>
            <span aria-hidden="true">Ⅱ</span>
          </button>
        </header>
        <div className="biz-stack">
          <div className="biz-goal">
            {goal ? (
              <>
                <span>
                  <span aria-hidden="true">{goal.endless ? '🌟 ' : '🎯 '}</span>
                  {goal.label}
                </span>
                {goal.target > 1 && (
                  <>
                    <progress max={goal.target} value={goal.have} aria-label="Goal progress" />
                    <span>{goal.have} of {goal.target}</span>
                  </>
                )}
              </>
            ) : (
              <span>🏆 Every goal done! Keep playing as long as you like.</span>
            )}
          </div>
          <LevelChip world={world} pack={pack} />
          {tip && phase === 'playing' && <p className="biz-tip" role="status">💡 {tip.text}</p>}
          <RushBanner world={world} pack={pack} />
          <div className="biz-toasts" role="log" aria-label="News">
            {state.toasts.map((t) => (
              <p key={t.id} className="biz-toast"><span aria-hidden="true">{t.icon}</span> {t.text}</p>
            ))}
          </div>
        </div>
        {state.joystick && (
          <div className="biz-stick" aria-hidden="true" style={{ translate: `${state.joystick.originX}px ${state.joystick.originY}px` }}>
            <i style={{ translate: `${state.joystick.knobX}px ${state.joystick.knobY}px` }} />
          </div>
        )}
        <nav className="biz-dock" aria-label="Game menu" inert={closeUp}>
          <DockButton icon="📋" label="Jobs" count={openJobs} onClick={() => setPanel('jobs')} />
          <DockButton icon="⭐" label="Upgrades" count={canBuy} highlight={canBuy > 0} onClick={() => setPanel('upgrades')} />
          <DockButton icon="👋" label="Team" count={0} onClick={() => setPanel('team')} />
          {pack.decorating && <DockButton icon="🎨" label="Decorate" count={0} onClick={decor.openNearest} />}
        </nav>
      </div>

      {phase === 'playing' && (
        <HandsOn world={world} pack={pack} closeUps={closeUps} send={controller.send} ready={panel === null && !blocked} blocked={blocked} />
      )}

      {phase === 'playing' && <LiftControls world={world} pack={pack} send={controller.send} ready={panel === null && !blocked} />}

      {panel && !blocked && (
        <Panel title={PANELS[panel].title} icon={PANELS[panel].icon} onClose={close} className={panel === 'decorate' ? 'biz-decor' : undefined}>
          {panel === 'jobs' && (
            <JobsPanel
              world={world}
              pack={pack}
              onGo={(taskId) => {
                controller.send({ type: 'goToTask', taskId })
                close()
              }}
            />
          )}
          {panel === 'upgrades' && (
            <UpgradesPanel world={world} pack={pack} onBuy={(upgradeId, level, choice) => controller.apply({ type: 'buy', upgradeId, level, ...choice })} />
          )}
          {panel === 'decorate' && (
            <DecorateSheet world={world} pack={pack} spotId={decor.spotId} onSpot={decor.setSpotId} send={controller.apply} />
          )}
          {panel === 'team' && <TeamPanel world={world} pack={pack} />}
          {panel === 'pause' && <PausePanel world={world} pack={pack} controller={controller} onExit={onExit} onClose={close} />}
        </Panel>
      )}
      {DebugPanel && new URLSearchParams(window.location.search).has('debug') && (
        <Suspense>
          <DebugPanel controller={controller} world={world} />
        </Suspense>
      )}
      {phase === 'loading' && <p className="biz-cover" role="status">Opening the doors…</p>}
      {blocked && (
        <div className="biz-cover" role="alert">
          {phase === 'otherTab' ? (
            <>
              <p>You’re playing {pack.title} in another tab.</p>
              <button type="button" className="biz-button" onClick={controller.playHere}>Play here</button>
            </>
          ) : state.pictureLost ? (
            <p>Getting the picture back… If it takes long, go back to games and open {pack.title} again. Your game is saved.</p>
          ) : (
            <p>This device can’t show 3D right now, and {pack.title} needs it. Your game is saved.</p>
          )}
          <button type="button" className="biz-button biz-quiet" onClick={onExit}>Back to games</button>
        </div>
      )}
    </div>
  )
}

interface DockButtonProps {
  icon: string
  label: string
  count: number
  highlight?: boolean
  onClick(): void
}

function DockButton({ icon, label, count, highlight = false, onClick }: DockButtonProps) {
  return (
    <button type="button" className="biz-dock-button" data-highlight={highlight} onClick={onClick}>
      <span aria-hidden="true">{icon}</span>
      {label}
      {count > 0 && <span className="biz-count">{count}</span>}
    </button>
  )
}
