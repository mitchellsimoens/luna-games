import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { layoutIndex, spotLevel, styleOf, wishedLayout } from '../content/layouts'
import { hasLevels, levelLabel } from '../content/levels'
import type { DecorPart, DecorSpot, Pack } from '../content/schema'
import type { Command, World } from '../core/types'
import { bonusPercent, earnsHere, optionState, partReady } from '../systems/decor'
import { openSpots, surprise } from './decorChoices'
import { DecorPlan } from './DecorPlan'
import { DecorSwatch, type SwatchState } from './DecorSwatch'
import './decorate.css'

interface SheetProps {
  world: World
  pack: Pack
  /** The spot shown. The first open one when unknown. */
  spotId: string | null
  onSpot(spotId: string): void
  send(command: Command): void
}

const LAYOUT = 'layout'

/** A refusal to show: what to say, and which option to wiggle. */
interface Refusal {
  text: string
  option?: number
  times: number
}

export function DecorateSheet({ world, pack, spotId, onSpot, send }: SheetProps) {
  const spots = openSpots(world, pack)
  const spot = spots.find((s) => s.id === spotId) ?? spots[0]
  const [tab, setTab] = useState<string | null>(null)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const id = useId()
  const shownId = spot?.id
  // She may change floor with the sheet open: the camera follows what the sheet shows.
  useEffect(() => {
    if (shownId && shownId !== spotId) onSpot(shownId)
  }, [shownId, spotId, onSpot])
  if (!spot) return <p className="biz-empty">Nothing to decorate yet. Keep playing!</p>
  const tabs = [...spot.parts, ...(spot.layouts.length > 1 ? [LAYOUT] : [])]
  const shown = tab && tabs.includes(tab) ? tab : tabs[0]
  const labelOf = (t: string) => (t === LAYOUT ? 'Layout' : pack.decorating!.parts.find((p) => p.id === t)!.label)
  const refuse = (text: string, option?: number) => setRefusal((r) => ({ text, option, times: (r?.times ?? 0) + 1 }))
  const run = (command: Command) => {
    setRefusal(null)
    send(command)
  }
  const step = (by: number) => {
    setRefusal(null)
    onSpot(spots[(spots.indexOf(spot) + by + spots.length) % spots.length].id)
  }
  const pickTab = (t: string) => {
    setRefusal(null)
    setTab(t)
  }
  const earns = earnsHere(pack, spot)
  const percent = earns ? bonusPercent(world, pack, spot.facilities.find((f) => pack.facilities.find((d) => d.id === f)!.slots.length > 0)!) : 0
  const usual = earns ? 'Fancy things earn a little more ⭐' : 'Make it just how you like it!'
  return (
    <div className="biz-decorate">
      <div className="biz-spots">
        <button type="button" className="biz-round" aria-label="Previous place" disabled={spots.length < 2} onClick={() => step(-1)}>‹</button>
        <p>
          <span aria-hidden="true">{spot.icon} </span><strong>{spot.label}</strong>
          {hasLevels(pack) && <small>{levelLabel(pack, spotLevel(pack, spot))}</small>}
        </p>
        <button type="button" className="biz-round" aria-label="Next place" disabled={spots.length < 2} onClick={() => step(1)}>›</button>
        <button type="button" className="biz-button biz-surprise" onClick={() => surprise(world, pack, spot).forEach(run)}>
          ✨ <span className="biz-surprise-words">Surprise me</span>
        </button>
      </div>
      <Tabs id={id} tabs={tabs} shown={shown} labelOf={labelOf} onPick={pickTab} />
      <p className="biz-decor-note" role="status" data-kind={refusal ? 'no' : 'bonus'}>
        {refusal?.text ?? (wishedLayout(world.counters, spot) !== null ? '⏳ It will move as soon as nobody is using this!' : percent > 0 ? `⭐ Lovely! ${percent}% more ${pack.currency.label} from ${pack.words.customers} here` : usual)}
      </p>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${shown}`} className="biz-swatches">
        {shown === LAYOUT ? (
          <Layouts world={world} pack={pack} spot={spot} run={run} />
        ) : !partReady(world, pack, spot, shown) ? (
          <p className="biz-empty">Get this in ⭐ Upgrades first. Then make it pretty!</p>
        ) : (
          <Options world={world} pack={pack} spot={spot} partId={shown} refusal={refusal} run={run} refuse={refuse} />
        )}
      </div>
    </div>
  )
}

interface TabsProps {
  id: string
  tabs: string[]
  shown: string
  labelOf(tab: string): string
  onPick(tab: string): void
}

function Tabs({ id, tabs, shown, labelOf, onPick }: TabsProps) {
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (by === 0) return
    e.preventDefault()
    const next = tabs[(tabs.indexOf(shown) + by + tabs.length) % tabs.length]
    onPick(next)
    document.getElementById(`${id}-${next}`)?.focus()
  }
  return (
    <div role="tablist" aria-label="What to change" className="biz-tabs" onKeyDown={onKey}>
      {tabs.map((t) => (
        <button
          key={t}
          id={`${id}-${t}`}
          type="button"
          role="tab"
          aria-selected={t === shown}
          aria-controls={`${id}-panel`}
          tabIndex={t === shown ? 0 : -1}
          onClick={() => onPick(t)}
        >
          {labelOf(t)}
        </button>
      ))}
    </div>
  )
}

interface ChoiceProps {
  world: World
  pack: Pack
  spot: DecorSpot
  run(command: Command): void
  refuse(text: string, option?: number): void
}

function Options({ world, pack, spot, partId, refusal, run, refuse }: ChoiceProps & { partId: string; refusal: Refusal | null }) {
  const part: DecorPart = pack.decorating!.parts.find((p) => p.id === partId)!
  const now = styleOf(world, spot, partId, pack)
  const tap = (index: number, state: SwatchState) => {
    const option = part.options[index]
    if (state === 'locked') return refuse(`Finish this goal: ${pack.goals.find((g) => g.id === option.goal)?.label}`, index)
    const short = option.cost - world.wallet
    if (state === 'buy' && short > 0) return refuse(`${short} more ${pack.currency.label} needed`, index)
    run({ type: 'decorate', spotId: spot.id, partId, option: index })
  }
  return part.options.map((option, i) => {
    const state: SwatchState = i === now ? 'chosen' : optionState(world, pack, partId, i)
    return (
      <DecorSwatch
        key={`${partId}.${option.id}`}
        pack={pack}
        part={part}
        option={option}
        state={state}
        earns={earnsHere(pack, spot)}
        wiggle={refusal?.option === i ? refusal.times : 0}
        onClick={() => tap(i, state)}
      />
    )
  })
}

function Layouts({ world, pack, spot, run }: Omit<ChoiceProps, 'refuse'>) {
  const soon = wishedLayout(world.counters, spot)
  const now = soon ?? layoutIndex(world.counters, spot)
  return spot.layouts.map((l, i) => (
    <button key={l.id} type="button" className="biz-swatch" aria-pressed={i === now} aria-label={i === soon ? `${l.label}, soon` : l.label}
      onClick={() => run({ type: 'arrange', spotId: spot.id, layout: i })}>
      <DecorPlan pack={pack} spot={spot} layout={i} />
      <span className="biz-swatch-name" aria-hidden="true">{l.label}</span>
      <span className="biz-swatch-price" aria-hidden="true">{i === soon ? '⏳ Soon' : i === now ? '✓' : ' '}</span>
    </button>
  ))
}
