/** The shape and style picked when a section is bought. Both are kept in counters. */
import { planKey, spotsIn } from '../content/plans'
import { partOf, styleKey } from '../content/layouts'
import type { Pack, UpgradeDef } from '../content/schema'
import { opens } from '../content/sectionChecks'
import type { Command, World } from '../core/types'

type Buy = Extract<Command, { type: 'buy' }>

const plannedBy = (pack: Pack, upgrade: UpgradeDef) =>
  pack.map.sections.find((s) => s.plans.length > 0 && opens(upgrade).includes(s.id))

const among = (chosen: number | undefined, count: number): boolean =>
  chosen === undefined || (Number.isInteger(chosen) && chosen >= 0 && chosen < Math.max(1, count))

/** Whether there is such a plan and such a set. Only the first level has a choice. */
export const rightChoice = (upgrade: UpgradeDef, level: number, pack: Pack, { plan, set }: Buy): boolean =>
  among(plan, level === 0 ? (plannedBy(pack, upgrade)?.plans.length ?? 0) : 0) &&
  among(set, level === 0 ? upgrade.sets.length : 0)

/** Call once, when the first level is bought. The first plan and option are what an absent counter means. */
export function applyChoice(world: World, pack: Pack, upgrade: UpgradeDef, { level, plan = 0, set = 0 }: Buy): void {
  if (level > 0) return
  const section = plannedBy(pack, upgrade)
  if (section && plan > 0) world.counters[planKey(section.id)] = plan
  const parts = upgrade.sets[set]?.parts ?? {}
  for (const spot of opens(upgrade).flatMap((zone) => spotsIn(pack, zone)))
    for (const partId of spot.parts) {
      const option = partOf(pack, partId)!.options.findIndex((o) => o.id === parts[partId])
      if (option > 0) world.counters[styleKey(spot.id, partId)] = option
    }
}
