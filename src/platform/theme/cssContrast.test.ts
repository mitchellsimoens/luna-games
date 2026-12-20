import { readFileSync } from 'node:fs'
import { contrastRatio } from './colorMath.testHelper'

const themesCss = readFileSync('src/styles/themes.css', 'utf8')
const uiCss = readFileSync('src/platform/ui/ui.css', 'utf8')

/** The value of `--name` inside the `[data-theme='id']` block. */
function themeVar(theme: string, name: string): string {
  const block = themesCss.split(`[data-theme='${theme}']`)[1]?.split('}')[0] ?? ''
  const match = block.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{3,6})\\b`))
  if (!match) throw new Error(`${name} not found for ${theme}`)
  const hex = match[1].slice(1)
  return `#${hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex}`
}

describe('text contrast actually shipped in CSS (WCAG AA 4.5:1)', () => {
  it('Cozy secondary text is readable on the Cozy background and on cards', () => {
    const soft = themeVar('cozy', '--ink-soft')
    expect(contrastRatio(soft, themeVar('cozy', '--bg'))).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(soft, themeVar('cozy', '--surface'))).toBeGreaterThanOrEqual(4.5)
  })

  it('the danger button has readable white text', () => {
    const red = uiCss.match(/\.btn-danger\s*\{[^}]*background:\s*(#[0-9a-fA-F]{6})/)?.[1]
    expect(red).toBeDefined()
    expect(contrastRatio('#ffffff', red!)).toBeGreaterThanOrEqual(4.5)
  })
})
