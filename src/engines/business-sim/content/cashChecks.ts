import type { Pack } from './schema'

/** Tasks that something other than money already asks for. */
const usedElsewhere = (pack: Pack): Set<string> =>
  new Set([
    ...pack.archetypes.flatMap((a) =>
      a.stages.flatMap((s) => ((s.kind === 'task' || s.kind === 'release') && s.task ? [s.task] : [])),
    ),
    ...pack.facilities.flatMap((f) => f.stock.flatMap((s) => (s.restock ? [s.restock.task] : []))),
  ])

/** The two money jobs are for the player alone, and are opened by money and nothing else. */
function badMoneyTask(pack: Pack, id: string): string[] {
  const task = pack.tasks.find((t) => t.id === id)
  if (!task) return [`"cash" uses unknown task "${id}"`]
  const out = pack.roles.filter((r) => r.skills.includes(task.skill)).map((r) => `role "${r.id}" could do "${id}", which is the player's alone`)
  if (task.handsOn || task.needs.length > 0 || task.makes) out.push(`task "${id}" must be a plain job: nothing needed or made`)
  if (usedElsewhere(pack).has(id)) out.push(`task "${id}" is used by something else than money`)
  return out
}

export function badCash(pack: Pack): string[] {
  const { cash } = pack
  if (!cash)
    return pack.archetypes.flatMap((a) =>
      a.stages
        .filter((s) => s.kind === 'settle' && s.leaves)
        .map((s) => `customer "${a.id}" stage "${s.id}" leaves money, but the pack has no "cash"`),
    )
  const out = [...badMoneyTask(pack, cash.collect), ...badMoneyTask(pack, cash.bank)]
  if (cash.collect === cash.bank) out.push('"cash" jobs to collect and to bank must differ')
  const till = pack.facilities.find((f) => f.id === cash.till)
  if (!till) out.push(`"cash" uses unknown facility "${cash.till}"`)
  else if (!till.unlocked) out.push(`the till "${till.id}" must be open from the start`)
  for (const f of pack.facilities)
    if (f.payAt && !pack.facilities.some((x) => x.id === f.payAt)) out.push(`facility "${f.id}" pays at unknown facility "${f.payAt}"`)
  // Its pile's job would be mistaken for the one at the till.
  if (pack.facilities.some((f) => f.id === 'bank')) out.push('no facility may be called "bank" in a pack with "cash"')
  return out
}
