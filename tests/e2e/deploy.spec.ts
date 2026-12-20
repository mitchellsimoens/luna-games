import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { CHROMIUM_ONLY_REASON, EASY_SEED, createProfile, playDifficulty } from './helpers'
import { parseHeadersFile, startDeployment } from './staticServer'

test.beforeEach(({ browserName }) => {
  test.skip(browserName !== 'chromium', `${CHROMIUM_ONLY_REASON} (also: static checks need to run only once)`)
})

/** wrangler.jsonc allows whole-line // comments; drop them so JSON.parse can read it. */
const stripJsonComments = (text: string): string => text.replace(/^\s*\/\/.*$/gm, '')

const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"

test('_headers matches the spec exactly, SPA fallback is configured, and the build has no inline scripts', () => {
  const rules = parseHeadersFile(readFileSync('public/_headers', 'utf8'))
  expect([...rules.keys()]).toEqual(['/*', '/sw.js'])
  expect(rules.get('/*')).toEqual([
    ['Content-Security-Policy', CSP],
    ['Strict-Transport-Security', 'max-age=31536000; includeSubDomains'],
    ['X-Content-Type-Options', 'nosniff'],
    ['Referrer-Policy', 'strict-origin-when-cross-origin'],
    ['Permissions-Policy', 'camera=(), microphone=(), geolocation=()'],
  ])
  expect(rules.get('/sw.js')).toEqual([['Cache-Control', 'no-cache']])
  // Workers static assets reject a `/* /index.html 200` _redirects rule as a loop; the fallback lives in wrangler.jsonc.
  expect(existsSync('public/_redirects')).toBe(false)
  const wrangler = JSON.parse(stripJsonComments(readFileSync('wrangler.jsonc', 'utf8')))
  expect(wrangler.assets).toEqual({ directory: './dist', not_found_handling: 'single-page-application' })

  const html = readFileSync('dist/index.html', 'utf8')
  const inline = [...html.matchAll(/<script\b([^>]*)>/gi)].filter(([, attrs]) => !/\bsrc\s*=/.test(attrs))
  expect(inline).toEqual([])
})

test('the app runs under the real CSP: no violations while playing', async ({ page }) => {
  const deployment = await startDeployment('dist', 'public/_headers')
  try {
    const consoleErrors: string[] = []
    page.on('console', (m) => {
      if (m.type() === 'error' || /content security policy/i.test(m.text())) consoleErrors.push(m.text())
    })
    await page.addInitScript(() => {
      ;(window as unknown as { __csp: string[] }).__csp = []
      document.addEventListener('securitypolicyviolation', (e) =>
        (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`),
      )
    })
    const response = await page.goto(`${deployment.url}/?seed=${EASY_SEED}`)
    expect(response?.headers()['content-security-policy']).toBe(CSP)

    await createProfile(page, 'Luna')
    await playDifficulty(page, 'Easy') // starts the generator worker and lazy chunks
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
    await page.reload()
    await page.getByRole('button', { name: /Luna/ }).click()
    await playDifficulty(page, 'Easy')

    expect(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)).toEqual([])
    expect(consoleErrors).toEqual([])
  } finally {
    await deployment.close()
  }
})
