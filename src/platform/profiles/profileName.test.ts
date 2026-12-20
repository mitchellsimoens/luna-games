import { describe, expect, it } from 'vitest'
import { validateProfileName } from './profileName'

describe('validateProfileName', () => {
  it('trims', () => {
    expect(validateProfileName('  Luna  ', [])).toEqual({ ok: true, name: 'Luna' })
  })
  it('rejects empty and whitespace-only', () => {
    expect(validateProfileName('', [])).toEqual({ ok: false, error: 'empty' })
    expect(validateProfileName('   ', [])).toEqual({ ok: false, error: 'empty' })
  })
  it('rejects 21 graphemes', () => {
    expect(validateProfileName('a'.repeat(21), [])).toEqual({ ok: false, error: 'too-long' })
    expect(validateProfileName('a'.repeat(20), []).ok).toBe(true)
  })
  it('counts emoji families as one grapheme', () => {
    const r = validateProfileName('👩‍👧‍👦'.repeat(20), [])
    expect(r.ok).toBe(true)
    expect(validateProfileName('👩‍👧‍👦'.repeat(21), [])).toEqual({ ok: false, error: 'too-long' })
  })
  it('detects duplicates case-insensitively', () => {
    expect(validateProfileName('luna', ['Luna'])).toEqual({ ok: false, error: 'duplicate' })
    expect(validateProfileName(' LUNA ', ['Luna'])).toEqual({ ok: false, error: 'duplicate' })
  })
})
