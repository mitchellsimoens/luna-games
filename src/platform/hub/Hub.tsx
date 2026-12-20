import { useState } from 'react'
import { GAMES } from '../games/registry'
import type { GameDefinition } from '../games/types'
import type { Profile } from '../storage/profileRepo'
import type { ThemeId } from '../storage/schemas'
import { ThemePicker } from '../theme/ThemePicker'
import { Avatar } from '../ui/Avatar'
import './hub.css'

interface HubProps {
  profile: Profile
  games?: GameDefinition[]
  onSwitchProfile(): void
  onEditProfile(): void
  onThemeChange(theme: ThemeId): void
  onPlay(gameId: string, options: unknown): void
  /** Omit when already installed: hides the Add to Home Screen item. */
  onAddToHomeScreen?(): void
}

export function Hub({
  profile,
  games = GAMES,
  onSwitchProfile,
  onEditProfile,
  onThemeChange,
  onPlay,
  onAddToHomeScreen,
}: HubProps) {
  const [settingsOpen, setSettingsOpen] = useState(false)

  return (
    <div className="hub">
      <header className="hub-top">
        <button type="button" className="hub-avatar" onClick={onSwitchProfile} aria-label="Switch profile">
          <Avatar animal={profile.avatar} size="sm" />
        </button>
        <h1 className="hub-greeting">Hi, {profile.name}!</h1>
        <button
          type="button"
          className="btn btn-round"
          aria-label="Settings"
          aria-expanded={settingsOpen}
          aria-controls="hub-settings"
          onClick={() => setSettingsOpen((open) => !open)}
        >
          <span aria-hidden="true">⚙️</span>
        </button>
      </header>

      {settingsOpen && (
        <section id="hub-settings" className="hub-settings card" aria-label="Settings">
          <ThemePicker value={profile.theme} onChange={onThemeChange} label="Choose a look" />
          <button type="button" className="btn" onClick={onEditProfile}>
            Edit profile
          </button>
          {onAddToHomeScreen && (
            <button type="button" className="btn" onClick={onAddToHomeScreen}>
              Add to Home Screen
            </button>
          )}
        </section>
      )}

      <h2 className="hub-heading">Games</h2>
      <div className="hub-games">
        {games.map((game) => (
          <game.HubCard key={game.id} profile={profile} onPlay={(options) => onPlay(game.id, options)} />
        ))}
        <aside className="more-games card" aria-label="More games">
          <span className="more-art" aria-hidden="true">🎲</span>
          <div>
            <h3>More games</h3>
            <p>coming later</p>
          </div>
        </aside>
      </div>
    </div>
  )
}
