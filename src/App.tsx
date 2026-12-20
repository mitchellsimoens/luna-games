import { Suspense, useEffect, useState } from 'react'
import { GAMES } from './platform/games/registry'
import { Hub } from './platform/hub/Hub'
import { ProfileEditor } from './platform/profiles/ProfileEditor'
import { ProfilePicker } from './platform/profiles/ProfilePicker'
import { InstallSuggestion } from './platform/pwa/InstallSuggestion'
import { isStandalone } from './platform/pwa/isStandalone'
import { requestPersist } from './platform/pwa/persist'
import { ProfileProvider, useProfiles } from './platform/profiles/ProfileContext'
import { useRoute } from './platform/routing/useRoute'
import { ThemeRoot } from './platform/theme/ThemeRoot'
import { StorageNotice } from './platform/ui/StorageNotice'
import type { Profile } from './platform/storage/profileRepo'

function Shell({ onAddToHomeScreen }: { onAddToHomeScreen?: () => void }) {
  const { repo, profiles, current, select, refresh, addScore } = useProfiles()
  const { route, navigate, replace, back } = useRoute()

  // Screens that need a player fall back to the picker (e.g. after a reload).
  const needsProfile = route.name === 'hub' || route.name === 'game'
  const missingProfile = needsProfile && !current
  useEffect(() => {
    if (missingProfile) replace({ name: 'profiles' })
  }, [missingProfile, replace])

  const choose = (profile: Profile) => {
    select(profile.id)
    navigate({ name: 'hub' })
  }

  if (route.name === 'editProfile') {
    const editing = route.id ? profiles.find((p) => p.id === route.id) : undefined
    return (
      <ProfileEditor
        repo={repo}
        profile={editing}
        onCancel={() => back({ name: 'profiles' })}
        onDone={(saved) => {
          const firstProfile = !editing && profiles.length === 0
          refresh()
          if (firstProfile) void requestPersist()
          select(saved?.id ?? null)
          // Saved → that player's hub; deleted → the picker.
          if (!saved) replace({ name: 'profiles' })
          else if (editing) back({ name: 'hub' })
          else replace({ name: 'hub' })
        }}
      />
    )
  }

  if (route.name === 'game' && current) {
    const game = GAMES.find((g) => g.id === route.gameId)
    return (
      <ThemeRoot theme={current.theme}>
        {game ? (
          <Suspense fallback={<p className="shell loading">Loading…</p>}>
            <game.Screen
              profile={current}
              options={route.options}
              onExit={() => back({ name: 'hub' })}
              onScore={(delta) => addScore(current.id, delta)}
            />
          </Suspense>
        ) : (
          <p className="shell">That game isn't here yet.</p>
        )}
      </ThemeRoot>
    )
  }

  if (route.name === 'hub' && current) {
    return (
      <ThemeRoot theme={current.theme}>
        <main className="shell">
          <StorageNotice />
          <Hub
            profile={current}
            onSwitchProfile={() => {
              select(null)
              navigate({ name: 'profiles' })
            }}
            onEditProfile={() => navigate({ name: 'editProfile', id: current.id })}
            onThemeChange={(theme) => {
              repo.update(current.id, { theme })
              refresh()
            }}
            onPlay={(gameId, options) => navigate({ name: 'game', gameId, options })}
            onAddToHomeScreen={onAddToHomeScreen}
          />
        </main>
      </ThemeRoot>
    )
  }

  return (
    <ThemeRoot theme="cozy">
      <main className="shell">
        <StorageNotice />
        <ProfilePicker profiles={profiles} onSelect={choose} onAdd={() => navigate({ name: 'editProfile' })} />
      </main>
    </ThemeRoot>
  )
}

export default function App() {
  const [installTipOpen, setInstallTipOpen] = useState(false)
  return (
    <ProfileProvider>
      <Shell onAddToHomeScreen={isStandalone() ? undefined : () => setInstallTipOpen(true)} />
      {/* One instance for the whole app so a win on the game screen still shows it after leaving. */}
      <InstallSuggestion trigger="first-win" forceOpen={installTipOpen} onClose={() => setInstallTipOpen(false)} />
    </ProfileProvider>
  )
}
