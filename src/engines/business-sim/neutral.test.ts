// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve('src/engines/business-sim')
const BUSINESS_WORDS =
  /\b(hotel|harbou?r|guests?|rooms?|beds?|linen|check-?in|caf[eé]s?|coffee|cocoa|barista|drinks?|tables?|pastr(y|ies))\b/i

describe('the engine stays neutral', () => {
  const files = readdirSync(ROOT, { recursive: true, encoding: 'utf8' }).filter(
    (f) => /\.(ts|tsx|css)$/.test(f) && f !== 'neutral.test.ts',
  )
  it.each(files)('%s names no particular business', (file) => {
    const text = readFileSync(path.join(ROOT, file), 'utf8')
    const lines = text.split('\n').filter((line) => BUSINESS_WORDS.test(line))
    expect(lines).toEqual([])
  })
})
