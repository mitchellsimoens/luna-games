import { useId, type ReactNode } from 'react'
import { faceOf, type Drawing, type Stroke } from './box'

const DONUT = 'M50 9a41 41 0 1 1 0 82a41 41 0 1 1 0-82ZM50 40a10 10 0 1 0 0 20a10 10 0 1 0 0-20Z'
const MUFFIN_TOP = 'M15 55C4 46 12 29 28 30C29 14 46 9 55 15C68 9 82 20 79 31C93 32 97 49 85 55C83 66 70 67 63 62C56 70 42 69 37 63C29 68 17 65 15 55Z'
const CROISSANT = 'M4 68C5 52 15 37 30 35C36 21 64 21 70 35C85 37 95 52 96 68C97 79 87 80 82 73C78 67 74 66 69 70C62 80 38 80 31 70C26 66 22 67 18 73C13 80 3 79 4 68Z'

/** Where icing may go on each treat: the whole bake, but not a muffin's paper cup. */
const OUTLINES: Record<string, string> = { croissant: CROISSANT, muffin: MUFFIN_TOP, donut: DONUT }

function Bake({ kind }: { kind: string }) {
  if (kind === 'croissant')
    return (
      <>
        <path d={CROISSANT} fill="#e9a83f" stroke="#a9651f" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M34 33C40 24 60 24 66 33C71 48 70 64 66 72C57 78 43 78 34 72C30 64 29 48 34 33Z" fill="#f6c15a" stroke="#b9732a" strokeWidth="1.8" />
        <path d="M20 41C25 49 26 60 21 70M80 41C75 49 74 60 79 70M9 56C13 61 13 68 11 74M91 56C87 61 87 68 89 74" fill="none" stroke="#b9732a" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M40 31C46 27 55 27 60 31M24 45C27 42 29 40 32 39M76 45C73 42 71 40 68 39" fill="none" stroke="#ffe3a3" strokeWidth="3.5" strokeLinecap="round" />
      </>
    )
  if (kind === 'muffin')
    return (
      <>
        <path d="M22 56L78 56L71 92Q50 97 29 92Z" fill="#f59ab5" stroke="#c8674a" strokeWidth="2" strokeLinejoin="round" />
        <path d="M32 62L36 92M44 64L45 94M56 64L55 94M68 62L64 92" stroke="#fff6e6" strokeWidth="3.5" strokeLinecap="round" />
        <path d={MUFFIN_TOP} fill="#d8904a" stroke="#96592a" strokeWidth="2.5" />
        <path d="M27 36C30 30 36 28 40 29M50 19C56 16 64 18 68 22" fill="none" stroke="#f0bb7a" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M24 49h.1M77 46h.1M63 25h.1M39 58h.1M68 58h.1" stroke="#5b3a29" strokeWidth="5" strokeLinecap="round" />
      </>
    )
  return (
    <>
      <path d={DONUT} fill="#e3a355" stroke="#a8682b" strokeWidth="2.5" />
      <path d="M50 16a34 34 0 1 1 0 68a34 34 0 1 1 0-68ZM50 35a15 15 0 1 0 0 30a15 15 0 1 0 0-30Z" fill="#f0bb6c" fillRule="evenodd" />
      <path d="M22 38C27 26 36 20 46 19" fill="none" stroke="#ffdca0" strokeWidth="4" strokeLinecap="round" />
    </>
  )
}

const pathOf = ({ points }: Stroke): string =>
  points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('') + (points.length === 1 ? 'l0.1 0' : '')

/** A raised line: its shadow below, the icing, then a shine along the top. */
function Icing({ stroke }: { stroke: Stroke }) {
  const d = pathOf(stroke)
  return (
    <g data-stroke={stroke.points.length} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke="#4a2c20" strokeOpacity="0.35" strokeWidth="7" transform="translate(0.7 1.4)" />
      <path d={d} stroke={stroke.colour} strokeWidth="6.6" />
      <path d={d} stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1.8" transform="translate(-0.9 -1.2)" />
    </g>
  )
}

/** Very faint dots for two eyes and a smile: an idea, never a rule. */
function Hint({ kind }: { kind: string }) {
  const { eyes, mouth, gap, width } = faceOf(kind)
  return (
    <g fill="#5b3a29" fillOpacity="0.28">
      {[-gap, gap].map((x) => <circle key={x} cx={50 + x} cy={eyes} r="1.6" />)}
      {[-1, -0.5, 0, 0.5, 1].map((t) => <circle key={t} cx={50 + t * width} cy={mouth + 6 * (1 - t * t) - 3} r="1.2" />)}
    </g>
  )
}

interface TreatArtProps {
  kind: string
  drawing?: Drawing
  hint?: boolean
  children?: ReactNode
}

export function TreatArt({ kind, drawing = [], hint = false }: TreatArtProps) {
  const id = useId()
  return (
    <svg className="bx-art" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <clipPath id={id}>
        <path d={OUTLINES[kind] ?? DONUT} clipRule="evenodd" />
      </clipPath>
      <ellipse cx="50" cy={kind === 'croissant' ? 80 : 92} rx="36" ry="5" fill="#4a2c20" fillOpacity="0.14" />
      <Bake kind={kind} />
      {hint && drawing.length === 0 && <Hint kind={kind} />}
      <g clipPath={`url(#${id})`}>
        {drawing.map((stroke, i) => <Icing key={i} stroke={stroke} />)}
      </g>
    </svg>
  )
}
