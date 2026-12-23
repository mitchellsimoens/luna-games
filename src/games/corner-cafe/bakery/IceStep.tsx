import { useRef, useState } from 'react'
import { copyDrawing, smile, type Drawing, type Drawings, type Treat } from './box'
import { DrawPad } from './DrawPad'
import { Colours, ICINGS, IceTray } from './IceControls'
import { nameOf } from './names'

interface IceStepProps {
  treats: readonly Treat[]
  labels: Readonly<Record<string, string>>
  drawings: Drawings
  onDrawings(update: (drawings: Drawings) => Drawings): void
  onNext(): void
}

/** Which treat is under her finger, and which she has finished with. */
function useTurns({ treats, drawings, onDrawings, onNext }: IceStepProps) {
  const [current, setCurrent] = useState(treats[0]?.key)
  const [done, setDone] = useState<readonly string[]>([])
  const treat = treats.find((t) => t.key === current) ?? treats[0]
  const toDo = treats.filter((t) => t.key !== treat.key && !done.includes(t.key))
  const change = (update: (d: Drawing) => Drawing) =>
    onDrawings((all) => ({ ...all, [treat.key]: update(all[treat.key] ?? []) }))
  const next = () => {
    if (!toDo.length) return onNext()
    setDone([...done, treat.key])
    setCurrent(toDo[0].key)
  }
  const sameOnAll = () => {
    const to = toDo.map((t) => t.key)
    onDrawings((all) => copyDrawing(all, treat.key, to))
    setDone([...done, ...to])
  }
  return { treat, drawing: drawings[treat.key] ?? [], last: !toDo.length, setCurrent, change, next, sameOnAll }
}

export function IceStep(props: IceStepProps) {
  const { treats, labels, drawings } = props
  const [colour, setColour] = useState(ICINGS[0].colour)
  const { treat, drawing, last, setCurrent, change, next, sameOnAll } = useTurns(props)
  const big = useRef<HTMLButtonElement>(null)
  const addSmile = () => change((d) => [...d.filter((s) => !s.smile), ...smile(treat.kind, colour, Math.random)])

  return (
    <div className="bx-ice">
      <div className="bx-stage">
        {/* A new pad for each treat, so a line never carries over from the last one. */}
        <DrawPad key={treat.key} kind={treat.kind} label={nameOf(labels, treat)} drawing={drawing} colour={colour} onChange={change} />
      </div>
      <Colours colour={colour} onPick={setColour} />
      <div className="bx-tools">
        <button type="button" className="bx-button" onClick={() => change(() => [])}>Start again</button>
        <button type="button" className="bx-button" onClick={addSmile}>Smile for me</button>
        <button
          type="button"
          className="bx-button"
          disabled={last || !drawing.length}
          onClick={() => {
            sameOnAll()
            // This button is about to switch off: leave the keyboard on what comes next.
            big.current?.focus()
          }}
        >
          Same on all
        </button>
      </div>
      <IceTray treats={treats} labels={labels} drawings={drawings} current={treat.key} onPick={setCurrent} />
      <button ref={big} type="button" className="bx-button bx-big" onClick={next}>
        {last ? 'Box them!' : 'Next treat'}
      </button>
    </div>
  )
}
