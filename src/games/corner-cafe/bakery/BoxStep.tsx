import { useEffect, useRef, useState } from 'react'
import { boxTray, countOf, isPacked, verdict, type Drawings, type Treat } from './box'
import { Box, Counter, OrderCard } from './BoxParts'
import { wordFor } from './names'
import { useDrag } from './useDrag'

/** Long enough to watch the lid close and the ribbon tie. */
const WRAP_MS = 1200
/** Dropping a little outside the box still counts: fingers are not exact. */
const NEAR = 24

interface BoxStepProps {
  wants: Readonly<Record<string, number>>
  treats: readonly Treat[]
  labels: Readonly<Record<string, string>>
  drawings: Drawings
  /** The order is in: there is no going back. */
  onReady(): void
  onPacked(): void
}

function useBoxing({ wants, labels, onReady, onPacked }: BoxStepProps, tray: readonly Treat[]) {
  const [boxed, setBoxed] = useState<readonly Treat[]>([])
  const [news, setNews] = useState('Put the order in the box.')
  const [hop, setHop] = useState<{ key: string; turn: number } | null>(null)
  const kinds = boxed.map((t) => t.kind)
  const packed = boxed.length > 0 && isPacked(wants, kinds)
  const done = useRef(onPacked)

  useEffect(() => {
    done.current = onPacked
  })
  useEffect(() => {
    if (!packed) return
    // Held in a ref, so the game rendering behind cannot restart the wait.
    const wait = setTimeout(() => done.current(), WRAP_MS)
    return () => clearTimeout(wait)
  }, [packed])

  const put = (key: string) => {
    const treat = tray.find((t) => t.key === key)
    if (!treat || packed || boxed.includes(treat)) return
    const answer = verdict(wants, kinds, treat.kind)
    if (answer !== 'fits') {
      setHop((h) => ({ key, turn: (h?.turn ?? 0) + 1 }))
      setNews(
        answer === 'unwanted'
          ? `Nobody asked for a ${wordFor(labels, treat.kind)}. Back it goes!`
          : `We have enough ${wordFor(labels, treat.kind, 2)}. Back it goes!`,
      )
      return
    }
    const next = [...boxed, treat]
    const count = wants[treat.kind]
    setBoxed(next)
    if (isPacked(wants, next.map((t) => t.kind))) onReady()
    setNews(
      isPacked(wants, next.map((t) => t.kind))
        ? 'The box is ready!'
        : `${countOf([...kinds, treat.kind], treat.kind)} of ${count} ${wordFor(labels, treat.kind, count)} in the box`,
    )
  }
  const takeOut = (treat: Treat) => {
    if (packed) return
    setBoxed(boxed.filter((t) => t !== treat))
    setNews(`The ${wordFor(labels, treat.kind)} is back on the tray.`)
  }
  return { boxed, news, hop, packed, put, takeOut }
}

export function BoxStep(props: BoxStepProps) {
  const { wants, treats: ordered, labels, drawings } = props
  const [tray] = useState(() => boxTray(wants))
  const box = useRef<HTMLDivElement>(null)
  const counter = useRef<HTMLDivElement>(null)
  const { boxed, news, hop, packed, put, takeOut } = useBoxing(props, tray)
  const { drag, handlers } = useDrag((x, y) => {
    const r = box.current?.getBoundingClientRect()
    return !!r && x >= r.left - NEAR && x <= r.right + NEAR && y >= r.top - NEAR && y <= r.bottom + NEAR
  }, put)

  // A treat that leaves takes the keyboard with it, so hand it the next one.
  useEffect(() => {
    if (document.activeElement === document.body) counter.current?.querySelector('button')?.focus()
  }, [boxed])

  const shown = { labels, drawings, packed }
  return (
    <div className="bx-boxing">
      <OrderCard wants={wants} labels={labels} />
      <div className="bx-stage">
        <Box ref={box} {...shown} places={ordered.length} boxed={boxed} onTakeOut={takeOut} />
      </div>
      <p className="bx-news" role="status">{news}</p>
      <Counter ref={counter} {...shown} tray={tray} boxed={boxed} hop={hop} drag={drag} handlers={handlers} />
    </div>
  )
}
