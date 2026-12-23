import type { FacilityDef, Pack } from './schema'
import { place, planTiles } from './sections'

/** The sections that hold every tile of all these facilities. */
function sharedSections(pack: Pack, facilities: FacilityDef[]): string[] {
  const sectionsOf = new Map(planTiles(pack).map((t) => [place(t), t.sections]))
  const tiles = facilities.flatMap((f) => [f.at, f.work, ...f.slots])
  return tiles.reduce<string[]>(
    (shared, t) => shared.filter((s) => sectionsOf.get(place(t))?.includes(s) ?? true),
    ['main', ...pack.map.sections.map((s) => s.id)],
  )
}

function badPair(pack: Pack, home: FacilityDef): string[] {
  const partner = pack.facilities.find((f) => f.id === home.partner)
  const who = `facility "${home.id}"`
  if (!partner || partner === home) return [`${who} has unknown partner "${home.partner}"`]
  const out: string[] = []
  for (const f of [home, partner])
    if (f.slots.length !== 1) out.push(`facility "${f.id}" is one of a pair, so it needs exactly one customer spot`)
  if (partner.partner) out.push(`partner "${partner.id}" cannot have a partner of its own`)
  if (pack.facilities.filter((f) => f.partner === partner.id).length > 1) out.push(`"${partner.id}" is the partner of more than one place`)
  if (!partner.partnerTask) out.push(`partner "${partner.id}" needs a "partnerTask"`)
  if (sharedSections(pack, [home, partner]).length === 0) out.push(`${who} and its partner "${partner.id}" must be in the same section`)
  return out
}

/** A partner is only ever used along with its place, so no customer may be able to reserve it. */
function badPartner(pack: Pack, f: FacilityDef): string[] {
  const out: string[] = []
  const reserved = pack.archetypes.flatMap((a) =>
    a.stages.flatMap((s) => (s.kind === 'reserve' ? [s.tag] : s.kind === 'choose' ? s.options.map((o) => o.whileFree) : [])),
  )
  const isPartner = pack.facilities.some((x) => x.partner === f.id)
  if (isPartner && f.tags.some((t) => reserved.includes(t))) out.push(`partner "${f.id}" has a tag that can be reserved`)
  if (!f.partnerTask) return out
  if (!isPartner) out.push(`facility "${f.id}" has a "partnerTask" but is nobody's partner`)
  // Who can do a known job is checked with all the others: the player always can.
  const task = pack.tasks.find((t) => t.id === f.partnerTask)
  if (!task) out.push(`facility "${f.id}" uses unknown task "${f.partnerTask}"`)
  if (task?.handsOn) out.push(`task "${task.id}" is hands-on, so no partner can be left needing it`)
  return out
}

function badExtras(pack: Pack): string[] {
  return pack.archetypes.flatMap((a) =>
    a.stages.flatMap((s) =>
      s.kind === 'settle' && s.extra && !pack.upgrades.some((u) => u.id === s.extra!.upgrade)
        ? [`customer "${a.id}" stage "${s.id}" waits for unknown upgrade "${s.extra.upgrade}"`]
        : [],
    ),
  )
}

export const badPartners = (pack: Pack): string[] => [
  ...pack.facilities.flatMap((f) => [...(f.partner ? badPair(pack, f) : []), ...badPartner(pack, f)]),
  ...badExtras(pack),
]
