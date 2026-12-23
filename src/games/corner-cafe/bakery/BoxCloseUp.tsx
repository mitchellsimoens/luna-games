import { useEffect, useRef, useState } from 'react'
import type { CloseUpProps } from '../../../engines/business-sim'
import { orderedTreats, type Drawings } from './box'
import { BoxStep } from './BoxStep'
import { IceStep } from './IceStep'
import './box.css'

/** The bakery's hands-on job: ice the treats, then box the order. */
export function BoxCloseUp({ wants, items, onDone, onLater }: CloseUpProps) {
  // The game keeps running behind: what she was asked for must not change under her fingers.
  const [order] = useState(() => ({ ...wants }))
  const [treats] = useState(() => orderedTreats(order))
  const [drawings, setDrawings] = useState<Drawings>({})
  const [step, setStep] = useState<'ice' | 'box'>('ice')
  const [ready, setReady] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const told = useRef(false)
  const labels = Object.fromEntries(items.map((item) => [item.id, item.label]))

  useEffect(() => {
    root.current?.focus()
  }, [step])

  useEffect(() => {
    if (!ready) return
    // The box is packed: Escape must not throw it away while it is being wrapped. Asked first, before the game.
    const keep = (e: KeyboardEvent) => {
      if (e.key === 'Escape') e.preventDefault()
    }
    window.addEventListener('keydown', keep, true)
    return () => window.removeEventListener('keydown', keep, true)
  }, [ready])

  const finish = () => {
    if (told.current) return
    told.current = true
    onDone()
  }
  const title = step === 'ice' ? 'Ice the treats' : 'Fill the box'
  return (
    <div ref={root} className="bx" data-step={step} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
      <header className="bx-head">
        <h2>{title}</h2>
        {!ready && (
          <button type="button" className="bx-button bx-later" onClick={onLater}>Later</button>
        )}
      </header>
      {step === 'ice' ? (
        <IceStep treats={treats} labels={labels} drawings={drawings} onDrawings={setDrawings} onNext={() => setStep('box')} />
      ) : (
        <BoxStep wants={order} treats={treats} labels={labels} drawings={drawings} onReady={() => setReady(true)} onPacked={finish} />
      )}
    </div>
  )
}
