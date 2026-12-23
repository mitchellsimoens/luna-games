/** The rules of the close-up: what goes in the box, and what icing looks like as data. */

export interface Treat {
  key: string
  kind: string
  /** 1 for the first of its kind, so two croissants have different names. */
  number: number
}
export interface Point {
  x: number
  y: number
}
/** One line of icing, in a treat's own 100 by 100 square. */
export interface Stroke {
  colour: string
  points: readonly Point[]
  /** Drawn by "Smile for me", so asking again swaps it and leaves her own lines. */
  smile?: boolean
}
export type Drawing = readonly Stroke[]
export type Drawings = Readonly<Record<string, Drawing>>
type Wants = Readonly<Record<string, number>>

export const KINDS = ['croissant', 'muffin', 'donut'] as const

const treat = (kind: string, number: number): Treat => ({ kind, number, key: `${kind}-${number}` })

export const orderedTreats = (wants: Wants): Treat[] =>
  Object.entries(wants).flatMap(([kind, count]) => Array.from({ length: count }, (_, i) => treat(kind, i + 1)))

/** The order, plus one kind nobody asked for (if there is one) and one too many. */
export function boxTray(wants: Wants): Treat[] {
  const tray = orderedTreats(wants)
  const first = tray[0]
  if (!first) return tray
  const unwanted = KINDS.find((kind) => !wants[kind])
  // Mixed in, not left at the end, so she has to look.
  if (unwanted) tray.splice(1, 0, treat(unwanted, 1))
  tray.push(treat(first.kind, wants[first.kind] + 1))
  return tray
}

export const countOf = (kinds: readonly string[], kind: string): number => kinds.filter((k) => k === kind).length

export const missing = (wants: Wants, inBox: readonly string[]): Record<string, number> =>
  Object.fromEntries(Object.entries(wants).map(([kind, count]) => [kind, Math.max(0, count - countOf(inBox, kind))]))

export const isPacked = (wants: Wants, inBox: readonly string[]): boolean =>
  Object.values(missing(wants, inBox)).every((left) => left === 0)

export function verdict(wants: Wants, inBox: readonly string[], kind: string): 'fits' | 'unwanted' | 'full' {
  if (!wants[kind]) return 'unwanted'
  return countOf(inBox, kind) < wants[kind] ? 'fits' : 'full'
}

export const copyDrawing = (drawings: Drawings, from: string, to: readonly string[]): Drawings => ({
  ...drawings,
  ...Object.fromEntries(to.map((key) => [key, drawings[from] ?? []])),
})

/** Where a face sits on each treat. The donut's eyes and mouth go either side of its hole. */
const FACES: Record<string, { eyes: number; mouth: number; gap: number; width: number }> = {
  croissant: { eyes: 43, mouth: 56, gap: 9, width: 12 },
  muffin: { eyes: 35, mouth: 48, gap: 12, width: 15 },
  donut: { eyes: 28, mouth: 68, gap: 13, width: 15 },
}

export const faceOf = (kind: string) => FACES[kind] ?? FACES.donut

/** A nice smile, a little different every time. */
export function smile(kind: string, colour: string, random: () => number): Stroke[] {
  const face = faceOf(kind)
  const stroke = (points: Point[]): Stroke => ({ colour, smile: true, points })
  const wink = random() < 0.25
  const depth = 5 + random() * 5
  const width = face.width * (0.85 + random() * 0.3)
  const eye = (x: number, winking: boolean) =>
    stroke(
      winking
        ? [{ x: x - 4, y: face.eyes }, { x, y: face.eyes - 3 }, { x: x + 4, y: face.eyes }]
        : [{ x, y: face.eyes - 1.5 }, { x, y: face.eyes + 1.5 }],
    )
  const mouth = Array.from({ length: 11 }, (_, i) => {
    const t = i / 5 - 1
    return { x: 50 + t * width, y: face.mouth + depth * (1 - t * t) - depth / 2 }
  })
  return [eye(50 - face.gap, false), eye(50 + face.gap, wink), stroke(mouth)]
}
