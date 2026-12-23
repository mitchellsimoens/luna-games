import type { Pack } from '../content/schema'
import type { World } from '../core/types'
import { purseAmount } from '../core/money'
import './purse.css'

/** What the player is carrying and has not taken to the till yet. */
export function PurseChip({ world, pack }: { world: World; pack: Pack }) {
  const purse = purseAmount(world)
  if (!pack.cash || purse === 0) return null
  const till = pack.facilities.find((f) => f.id === pack.cash!.till)?.label
  return (
    <span className="biz-purse">
      <span aria-hidden="true">
        💰 <span key={purse} className="biz-pop">+{purse}</span>
      </span>
      <span className="biz-hidden">
        You carry {purse} {pack.currency.label}. Take them to: {till}.
      </span>
    </span>
  )
}
