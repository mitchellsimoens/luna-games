import type { ReactNode } from 'react'

export interface StyleChoice<T extends string> {
  id: T
  name: string
  /** A small picture of it. */
  sample: ReactNode
}

interface StylePickerProps<T extends string> {
  title: string
  styles: readonly StyleChoice<T>[]
  value: T
  onChange(style: T): void
}

/** Which pictures to play with: each style shows a few of its pieces, and the chosen one waves. */
export function StylePicker<T extends string>({ title, styles, value, onChange }: StylePickerProps<T>) {
  return (
    <section>
      <h2 id="play-styles">{title}</h2>
      <div className="play-styles" role="radiogroup" aria-labelledby="play-styles">
        {styles.map(({ id, name, sample }) => (
          <button key={id} type="button" role="radio" aria-checked={value === id} className="play-style" onClick={() => onChange(id)}>
            <span className="play-sample" aria-hidden="true">{sample}</span>
            <span>{name}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
