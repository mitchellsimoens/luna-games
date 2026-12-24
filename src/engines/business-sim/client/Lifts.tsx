/** The HUD for a business with levels: where she is, the lift buttons, and the doors that shut on a ride. */
import { useCallback, useEffect } from 'react'
import { hasLevels, levelAt, levelLabel } from '../content/levels'
import type { Pack } from '../content/schema'
import { tileOf } from '../core/grid'
import { rideLeft } from '../core/rides'
import type { Command, World } from '../core/types'
import { facilityDef, player } from '../systems/context'
import { liftChoices, type LiftChoice } from '../systems/lifts'
import { handsOnJob, offeredJob } from './handsOnJobs'
import './lifts.css'

interface Props {
  world: World
  pack: Pack
}

const playerLevel = (world: World, pack: Pack): number => levelAt(pack, tileOf(player(world).pos))
const facilityLevel = (pack: Pack, id: string): number => levelAt(pack, facilityDef(pack, id).work)

/** Added to what the Jobs list says about a job. */
export const whereText = (pack: Pack, facilityId: string): string =>
  hasLevels(pack) ? ` · ${levelLabel(pack, facilityLevel(pack, facilityId))}` : ''

export function LevelChip({ world, pack }: Props) {
  if (!hasLevels(pack)) return null
  const level = playerLevel(world, pack)
  const elsewhere = world.tasks.filter((t) => !t.ownerId && facilityLevel(pack, t.facilityId) !== level).length
  return (
    <p className="biz-level-chip">
      <span aria-hidden="true">🛗</span> {levelLabel(pack, level)}
      {elsewhere > 0 && (
        <>
          <span className="biz-level-jobs" aria-hidden="true">{elsewhere}</span>
          <span className="biz-hidden">{elsewhere === 1 ? '1 job' : `${elsewhere} jobs`} on other floors</span>
        </>
      )}
    </p>
  )
}

/** The number a level is called by, so that the key matches what she reads. */
const numberOf = (pack: Pack, level: number): number => Number(/\d+/.exec(levelLabel(pack, level))?.[0] ?? level)

/** The choice a key asks for. The arrow keys are left alone, since they steer. */
function chosen(pack: Pack, choices: readonly LiftChoice[], here: number, key: string): LiftChoice | undefined {
  if (key === 'PageUp') return choices.find((c) => c.level > here)
  if (key === 'PageDown') return choices.findLast((c) => c.level < here)
  if (!/^\d$/.test(key)) return undefined
  return choices.find((c) => numberOf(pack, c.level) === Number(key))
}

function useLiftKeys(pack: Pack, choices: readonly LiftChoice[], here: number, go: (c: LiftChoice) => void): void {
  useEffect(() => {
    if (choices.length === 0) return
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.target instanceof HTMLInputElement) return
      const choice = chosen(pack, choices, here, e.key)
      if (!choice) return
      e.preventDefault()
      go(choice)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pack, choices, here, go])
}

interface ControlsProps extends Props {
  send(command: Command): void
  /** Play is on, with nothing over it. */
  ready: boolean
}

/** More buttons than this show their numbers only, to stay within two rows. */
const NAMED = 4

/** A button for each level the lift she stands at can take her to. A hands-on job comes first. */
export function LiftControls({ world, pack, send, ready }: ControlsProps) {
  const free = ready && pack.map.lifts.length > 0 && !handsOnJob(world, pack) && !offeredJob(world, pack)
  const choices = free ? liftChoices(world, pack) : []
  const go = useCallback(({ liftId, level }: LiftChoice) => send({ type: 'ride', liftId, level }), [send])
  useLiftKeys(pack, choices, playerLevel(world, pack), go)
  if (choices.length === 0) return null
  const compact = choices.length > NAMED
  const name = pack.map.lifts.find((l) => l.id === choices[0].liftId)!.label
  return (
    // Shares the hands-on button's place, which also moves the tip out of the way.
    <div className="biz-hands biz-lift" role="group" aria-label={name} data-compact={compact}>
      {choices.map((c) => (
        <button key={`${c.liftId}:${c.level}`} type="button" className="biz-hands-button biz-lift-button" aria-label={`Go to ${levelLabel(pack, c.level)}`} onClick={() => go(c)}>
          {compact ? numberOf(pack, c.level) : levelLabel(pack, c.level)}
        </button>
      ))}
    </div>
  )
}

export function LiftDoors({ world, pack }: Props) {
  if (pack.map.lifts.length === 0) return null
  return (
    <div className="biz-doors" data-shut={rideLeft(world, player(world).id) !== null} aria-hidden="true">
      <i />
      <i />
    </div>
  )
}
