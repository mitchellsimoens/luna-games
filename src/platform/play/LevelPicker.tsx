import type { ReactNode } from 'react'

export interface LevelChoice<T extends string> {
  id: T
  label: string
  about: string
  /** Under the text, e.g. the board's size and the best score. */
  extra?: ReactNode
}

interface LevelPickerProps<T extends string> {
  title: string
  levels: readonly LevelChoice<T>[]
  value: T
  onChange(level: T): void
}

/** Cards with a green-to-red badge, one of them chosen. */
export function LevelPicker<T extends string>({ title, levels, value, onChange }: LevelPickerProps<T>) {
  return (
    <section>
      <h2 id="play-levels">{title}</h2>
      <div className="play-levels" role="radiogroup" aria-labelledby="play-levels">
        {levels.map(({ id, label, about, extra }) => (
          <button key={id} type="button" role="radio" aria-checked={value === id} className="play-level" onClick={() => onChange(id)}>
            <span className="play-badge" data-level={id}>{label}</span>
            <span>{about}</span>
            {extra && <small>{extra}</small>}
          </button>
        ))}
      </div>
    </section>
  )
}
