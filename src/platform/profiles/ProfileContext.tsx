import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { createProfileRepo, type Profile, type ProfileRepo } from '../storage/profileRepo'

interface ProfileContextValue {
  repo: ProfileRepo
  profiles: Profile[]
  /** The profile that is playing right now, or null on the "Who's playing?" screen. */
  current: Profile | null
  select(id: string | null): void
  /** Re-read profiles after a repo change. */
  refresh(): void
  addScore(profileId: string, delta: number): void
}

const ProfileContext = createContext<ProfileContextValue | null>(null)

export function ProfileProvider({ children, repo: given }: { children: ReactNode; repo?: ProfileRepo }) {
  const repo = useMemo(() => given ?? createProfileRepo(), [given])
  const [profiles, setProfiles] = useState<Profile[]>(() => repo.list())
  const [currentId, setCurrentId] = useState<string | null>(null)

  const refresh = useCallback(() => setProfiles(repo.list()), [repo])
  const addScore = useCallback(
    (profileId: string, delta: number) => {
      const profile = repo.get(profileId)
      if (!profile || !Number.isFinite(delta) || delta <= 0) return
      repo.update(profileId, { totalScore: profile.totalScore + Math.round(delta) })
      setProfiles(repo.list())
    },
    [repo],
  )

  const value = useMemo<ProfileContextValue>(
    () => ({
      repo,
      profiles,
      current: profiles.find((p) => p.id === currentId) ?? null,
      select: setCurrentId,
      refresh,
      addScore,
    }),
    [repo, profiles, currentId, refresh, addScore],
  )
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>
}

export function useProfiles(): ProfileContextValue {
  const ctx = useContext(ProfileContext)
  if (!ctx) throw new Error('useProfiles must be used inside <ProfileProvider>')
  return ctx
}
