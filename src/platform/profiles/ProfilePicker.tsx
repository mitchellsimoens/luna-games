import type { CSSProperties } from 'react'
import { Avatar } from '../ui/Avatar'
import type { Profile } from '../storage/profileRepo'
import './profiles.css'

interface ProfilePickerProps {
  profiles: Profile[]
  onSelect(profile: Profile): void
  onAdd(): void
}

export function ProfilePicker({ profiles, onSelect, onAdd }: ProfilePickerProps) {
  return (
    <section className="picker" aria-labelledby="picker-title">
      <p className="brand">Luna's Games</p>
      <h1 id="picker-title" className="picker-title">
        Who's playing?
      </h1>
      <ul className="bubbles">
        {profiles.map((p, i) => (
          <li key={p.id} style={{ '--i': i } as CSSProperties}>
            <button type="button" className="bubble" onClick={() => onSelect(p)}>
              <Avatar animal={p.avatar} size="lg" />
              <span className="bubble-name">{p.name}</span>
              <span className="bubble-score">⭐ {p.totalScore.toLocaleString()}</span>
            </button>
          </li>
        ))}
        <li style={{ '--i': profiles.length } as CSSProperties}>
          <button type="button" className="bubble bubble-add" onClick={onAdd}>
            <span className="bubble-add-disc" aria-hidden="true">＋</span>
            <span className="bubble-name">Add</span>
          </button>
        </li>
      </ul>
      <p className="picker-footer">Saved only on this device</p>
    </section>
  )
}
