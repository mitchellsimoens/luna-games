import { Suspense, useEffect, useState, type ReactNode } from 'react'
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
import { AppErrorBoundary } from './platform/ui/AppErrorBoundary'
import { StorageNotice } from './platform/ui/StorageNotice'
import type { Profile } from './platform/storage/profileRepo'

interface ShellProps {
  onAddToHomeScreen?: () => void
  installTipOpen: boolean
  onInstallTipClose: () => void
}

function Shell({ onAddToHomeScreen, installTipOpen, onInstallTipClose }: ShellProps) {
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

  const screen = ((): ReactNode => {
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
            <AppErrorBoundary onBack={() => back({ name: 'hub' })}>
              <Suspense fallback={<p className="shell loading">Loading…</p>}>
                <game.Screen
                  profile={current}
                  options={route.options}
                  onExit={() => back({ name: 'hub' })}
                  onScore={(delta) => addScore(current.id, delta)}
                />
              </Suspense>
            </AppErrorBoundary>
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
  })()

  return (
    <>
      {screen}
      {/* One instance so a win during play stays pending; it never shows over the game screen. */}
      <InstallSuggestion
        suppressed={route.name === 'game'}
        forceOpen={installTipOpen}
        onClose={onInstallTipClose}
      />
    </>
  )
}

export default function App() {
  const [installTipOpen, setInstallTipOpen] = useState(false)
  return (
    <AppErrorBoundary>
      <ProfileProvider>
        <Shell
          onAddToHomeScreen={isStandalone() ? undefined : () => setInstallTipOpen(true)}
          installTipOpen={installTipOpen}
          onInstallTipClose={() => setInstallTipOpen(false)}
        />
      </ProfileProvider>
    </AppErrorBoundary>
  )
}
