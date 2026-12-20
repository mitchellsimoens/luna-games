import { readFileSync } from 'node:fs'
import { render } from '@testing-library/react'
import { ThemeRoot } from './ThemeRoot'
import { THEMES } from './themes'

describe('ThemeRoot page theming', () => {
  beforeEach(() => {
    document.head.innerHTML = '<meta name="theme-color" content="#f8efe6">'
  })

  it('makes <html> follow the active theme and updates the browser chrome colour', () => {
    const { rerender, unmount } = render(<ThemeRoot theme="night"><p /></ThemeRoot>)
    expect(document.documentElement.dataset.theme).toBe('night')
    expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute('content', THEMES.night.pageColor)
    rerender(<ThemeRoot theme="cozy"><p /></ThemeRoot>)
    expect(document.documentElement.dataset.theme).toBe('cozy')
    expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute('content', '#f8efe6')
    unmount()
    expect(document.documentElement.dataset.theme).toBeUndefined()
  })

  it('has Night declare a dark colour scheme and the page background use the theme variable', () => {
    const themes = readFileSync('src/styles/themes.css', 'utf8')
    expect(themes.split("[data-theme='night']")[1].split('}')[0]).toMatch(/color-scheme:\s*dark/)
    const global = readFileSync('src/styles/global.css', 'utf8')
    expect(global).toMatch(/body\s*\{[^}]*background:\s*var\(--bg/)
    expect(global).toMatch(/html\s*\{[^}]*background:\s*var\(--bg/)
  })
})
