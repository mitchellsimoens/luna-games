import { useEffect, type ReactNode } from 'react'
import type { ThemeId } from '../storage/schemas'
import { THEMES } from './themes'

/** Applies a theme's CSS custom properties (see src/styles/themes.css) to its subtree. */
export function ThemeRoot({ theme, children }: { theme: ThemeId; children: ReactNode }) {
  // The page itself (html/body, browser chrome) follows the theme too, not just this subtree.
  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    meta?.setAttribute('content', THEMES[theme].pageColor)
    return () => {
      delete root.dataset.theme
    }
  }, [theme])

  return (
    <div className="theme-root" data-theme={theme}>
      {children}
    </div>
  )
}
