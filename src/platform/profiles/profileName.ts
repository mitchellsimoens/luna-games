export const MAX_NAME_GRAPHEMES = 20

export type NameResult =
  | { ok: true; name: string }
  | { ok: false; error: 'empty' | 'too-long' | 'duplicate' }

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

function graphemeCount(text: string): number {
  return Array.from(segmenter.segment(text)).length
}

export function validateProfileName(raw: string, existing: string[]): NameResult {
  const name = raw.trim()
  if (name.length === 0) return { ok: false, error: 'empty' }
  if (graphemeCount(name) > MAX_NAME_GRAPHEMES) return { ok: false, error: 'too-long' }
  const key = name.toLowerCase()
  if (existing.some((e) => e.trim().toLowerCase() === key)) {
    return { ok: false, error: 'duplicate' }
  }
  return { ok: true, name }
}
