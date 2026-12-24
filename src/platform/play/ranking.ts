import type { Profile } from '../storage/profileRepo'

export interface Ranked {
  profile: Profile
  score: number
  /** 1 is first. The same score shares a place. */
  place: number
}

/** Everybody on this device with a score, best first. */
export function rank(profiles: readonly Profile[], scoreOf: (profile: Profile) => number): Ranked[] {
  const scored = profiles
    .map((profile) => ({ profile, score: scoreOf(profile) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
  return scored.map((r) => ({ ...r, place: 1 + scored.filter((o) => o.score > r.score).length }))
}
