import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'
import { boundaries } from './eslint-rules/boundaries.js'

const BROWSER_GLOBALS = [
  'window', 'document', 'navigator', 'localStorage', 'performance', 'Date',
  'setTimeout', 'setInterval', 'requestAnimationFrame', 'fetch',
  'globalThis', 'self', 'crypto',
]

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'playwright-report', 'test-results', '.superpowers'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      ...tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
    ],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  {
    // Who may import whom: see docs/superpowers/specs/2026-12-22-business-sim-design.md §4.
    files: ['src/**/*.{ts,tsx}'],
    plugins: { luna: { rules: { boundaries } } },
    rules: { 'luna/boundaries': 'error' },
  },
  {
    // The simulation must be deterministic and run without a browser.
    files: ['src/engines/*/{core,content,systems}/**/*.ts', 'src/games/{splash-fleet,block-party,cat-stack,parking-muddle,treasure-shells,paw-solitaire,mahjong-garden}/engine/**/*.ts'],
    rules: {
      'no-restricted-globals': ['error', ...BROWSER_GLOBALS],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use the seeded RNG.' },
        { object: 'Math', property: 'hypot', message: 'Not exact across browsers; use Math.sqrt.' },
      ],
    },
  },
)
