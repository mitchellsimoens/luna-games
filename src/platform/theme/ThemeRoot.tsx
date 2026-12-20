import type { ReactNode } from 'react'
import type { ThemeId } from '../storage/schemas'

/** Applies a theme's CSS custom properties (see src/styles/themes.css) to its subtree. */
export function ThemeRoot({ theme, children }: { theme: ThemeId; children: ReactNode }) {
  return (
    <div className="theme-root" data-theme={theme}>
      {children}
    </div>
  )
}
