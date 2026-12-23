import type { Pack } from '../content/schema'
import { TICKS_PER_SECOND, type World } from '../core/types'
import { rushNow, type RushNow } from '../systems/rush'
import './rush-banner.css'

/** What a screen reader hears. It names the phase only, so the countdown is not read out every second. */
function announcement(phase: RushNow['phase'], label: string): string {
  if (phase === 'soon') return `${label} is coming soon!`
  return phase === 'on' ? `${label} is here!` : ''
}

export function RushBanner({ world, pack }: { world: World; pack: Pack }) {
  const { rush } = pack
  if (!rush) return null
  const { phase, ticksLeft } = rushNow(world, pack)
  const seconds = Math.ceil(ticksLeft / TICKS_PER_SECOND)
  return (
    <>
      {/* Always there: a live region added together with its text is often not read. */}
      <p className="biz-hidden" role="status">{announcement(phase, rush.label)}</p>
      {phase !== 'none' && (
        <div className="biz-rush" data-phase={phase}>
          <span aria-hidden="true">{rush.icon}</span>
          <span>{phase === 'soon' ? `${rush.label} in ${seconds} second${seconds === 1 ? '' : 's'}!` : rush.label}</span>
          {phase === 'on' && <progress max={rush.lastTicks} value={ticksLeft} aria-label={`${rush.label} time left`} />}
        </div>
      )}
    </>
  )
}
