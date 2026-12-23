import type { CSSProperties } from 'react'
import type { Drawings, Treat } from './box'
import { nameOf } from './names'
import { TreatArt } from './treats'

export const ICINGS = [
  { name: 'Pink', colour: '#f59ab5' },
  { name: 'White', colour: '#ffffff' },
  { name: 'Chocolate', colour: '#5b3a29' },
  { name: 'Mint', colour: '#9fcfb8' },
  { name: 'Berry', colour: '#d9416b' },
]

export function Colours({ colour, onPick }: { colour: string; onPick(colour: string): void }) {
  return (
    <div className="bx-colours" role="group" aria-label="Icing colour">
      {ICINGS.map((icing) => (
        <button
          key={icing.colour}
          type="button"
          className="bx-colour"
          style={{ '--icing': icing.colour } as CSSProperties}
          aria-label={`${icing.name} icing`}
          aria-pressed={colour === icing.colour}
          onClick={() => onPick(icing.colour)}
        />
      ))}
    </div>
  )
}

interface TrayProps {
  treats: readonly Treat[]
  labels: Readonly<Record<string, string>>
  drawings: Drawings
  current: string
  onPick(key: string): void
}

export function IceTray({ treats, labels, drawings, current, onPick }: TrayProps) {
  return (
    <div className="bx-tray" role="group" aria-label="Your tray">
      {treats.map((t) => (
        <button
          key={t.key}
          type="button"
          className="bx-treat"
          aria-current={t.key === current}
          aria-label={`${nameOf(labels, t)}, ${drawings[t.key]?.length ? 'iced' : 'plain'}`}
          onClick={() => onPick(t.key)}
        >
          <TreatArt kind={t.kind} drawing={drawings[t.key]} />
        </button>
      ))}
    </div>
  )
}
