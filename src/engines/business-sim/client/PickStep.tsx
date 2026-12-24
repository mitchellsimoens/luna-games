/** Shown before buying a section that comes in several shapes or styles. Coins are taken at the end. */
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { writtenPack } from '../content/layouts'
import type { Pack, UpgradeDef } from '../content/schema'
import { opens } from '../content/sectionChecks'
import type { Quote } from '../systems/economy'
import { PlanPicture } from './PlanPicture'
import './pick.css'

/** What there is to choose from. */
function choicesOf(pack: Pack, upgrade: UpgradeDef) {
  const section = writtenPack(pack).map.sections.find((s) => s.plans.length > 0 && opens(upgrade).includes(s.id))
  return { section, sets: upgrade.sets }
}

export const hasChoice = (pack: Pack, q: Quote): boolean => {
  const { section, sets } = choicesOf(pack, q.upgrade)
  return q.level === 0 && (section !== undefined || sets.length > 0)
}

interface PickProps {
  pack: Pack
  quote: Quote
  onBack(): void
  onBuy(choice: { plan?: number; set?: number }): void
}

export function PickStep({ pack, quote, onBack, onBuy }: PickProps) {
  const { upgrade, cost } = quote
  const { section, sets } = choicesOf(pack, upgrade)
  const [plan, setPlan] = useState(0)
  const [set, setSet] = useState(0)
  const top = useRef<HTMLDivElement>(null)
  useEffect(() => {
    top.current?.querySelector<HTMLInputElement>('input:checked')?.focus()
  }, [])
  const buy = () => onBuy({ ...(section && { plan }), ...(sets.length > 0 && { set }) })
  return (
    <div className="biz-pick" ref={top}>
      <div className="biz-pick-head">
        <button type="button" className="biz-button biz-quiet" onClick={onBack}>
          <span aria-hidden="true">‹ </span>Back
        </button>
        <h3>
          <span aria-hidden="true">{upgrade.icon} </span>
          {upgrade.label}
        </h3>
      </div>
      <div className="biz-pick-choices">
        {section && (
          <Choices legend="Pick a shape" kind="shapes" options={section.plans} chosen={plan} onChoose={setPlan}>
            {(i) => <PlanPicture pack={writtenPack(pack)} sectionId={section.id} index={i} />}
          </Choices>
        )}
        {sets.length > 0 && (
          <Choices legend="Pick a style" kind="styles" options={sets} chosen={set} onChoose={setSet}>
            {(i) => <span className="biz-pick-colours" style={{ '--mix': wheel(sets[i].colors) } as CSSProperties} aria-hidden="true" />}
          </Choices>
        )}
      </div>
      <div className="biz-pick-foot">
        <button type="button" className="biz-button biz-wide" aria-label={`Buy ${upgrade.label} for ${cost} ${pack.currency.label}`} onClick={buy}>
          Buy <span aria-hidden="true">{pack.currency.icon}</span> {cost}
        </button>
      </div>
    </div>
  )
}

/** Equal slices of a circle, one for each colour. */
const wheel = (colors: readonly string[]): string =>
  `conic-gradient(${colors.map((c, i) => `${c} ${(i * 100) / colors.length}% ${((i + 1) * 100) / colors.length}%`).join()})`

interface ChoicesProps {
  legend: string
  kind: 'shapes' | 'styles'
  options: ReadonlyArray<{ id: string; label: string }>
  chosen: number
  onChoose(index: number): void
  children(index: number): ReactNode
}

/** Real radio buttons, so arrow keys and screen readers work by themselves. */
function Choices({ legend, kind, options, chosen, onChoose, children }: ChoicesProps) {
  const name = useId()
  return (
    <fieldset className="biz-pick-group" data-kind={kind}>
      <legend>{legend}</legend>
      <div>
        {options.map((o, i) => (
          <label key={o.id} className="biz-pick-card">
            <input type="radio" name={name} checked={i === chosen} onChange={() => onChoose(i)} />
            {children(i)}
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
