import { THEMES, THEME_IDS } from './themes'
import type { ThemeId } from '../storage/schemas'
import './theme-picker.css'

interface ThemePickerProps {
  value: ThemeId
  onChange(theme: ThemeId): void
  label?: string
}

/** Radio group of theme swatches; each swatch previews that theme's first colours. */
export function ThemePicker({ value, onChange, label = 'Theme' }: ThemePickerProps) {
  return (
    <div role="radiogroup" aria-label={label} className="theme-picker">
      {THEME_IDS.map((id) => {
        const theme = THEMES[id]
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={value === id}
            className="theme-swatch"
            data-theme={id}
            onClick={() => onChange(id)}
          >
            <span className="swatch-dots" aria-hidden="true">
              {[0, 1, 2, 3].map((n) => (
                <i key={n} style={{ background: theme.regionColors[n] }} />
              ))}
            </span>
            <span className="swatch-label">
              {theme.label}
              {value === id && <span aria-hidden="true"> ✓</span>}
            </span>
          </button>
        )
      })}
    </div>
  )
}
