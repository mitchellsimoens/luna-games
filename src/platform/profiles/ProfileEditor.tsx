import { useId, useState, type FormEvent } from 'react'
import { ANIMALS, type AnimalId } from '../../games/hide-seek/game/animals'
import { ThemePicker } from '../theme/ThemePicker'
import { ThemeRoot } from '../theme/ThemeRoot'
import type { ThemeId } from '../storage/schemas'
import type { Profile, ProfileRepo } from '../storage/profileRepo'
import { Avatar } from '../ui/Avatar'
import { MAX_NAME_GRAPHEMES, validateProfileName } from './profileName'
import './profiles.css'

/** Animals a new player can pick from before unlocking any (levels 1–5). */
const STARTER_ANIMALS = ANIMALS.filter((a) => a.unlockLevel <= 5)

const NAME_MESSAGES = {
  empty: 'Please type a name!',
  'too-long': `That name is a bit long. Try ${MAX_NAME_GRAPHEMES} letters or fewer!`,
  duplicate: 'Someone already has that name. Try another!',
} as const

interface ProfileEditorProps {
  repo: ProfileRepo
  /** Present when editing; absent when adding a new profile. */
  profile?: Profile
  onDone(profile?: Profile): void
  onCancel(): void
}

export function ProfileEditor({ repo, profile, onDone, onCancel }: ProfileEditorProps) {
  const [name, setName] = useState(profile?.name ?? '')
  const [avatar, setAvatar] = useState<AnimalId>(profile?.avatar ?? 'cat')
  const [theme, setTheme] = useState<ThemeId>(profile?.theme ?? 'cozy')
  const [error, setError] = useState<keyof typeof NAME_MESSAGES | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const nameId = useId()
  const errorId = useId()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const others = repo.list().filter((p) => p.id !== profile?.id).map((p) => p.name)
    const result = validateProfileName(name, others)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setError(null)
    onDone(
      profile
        ? repo.update(profile.id, { name: result.name, avatar, theme })
        : repo.create({ name: result.name, avatar, theme }),
    )
  }

  const remove = () => {
    if (!profile) return
    repo.remove(profile.id)
    onDone()
  }

  return (
    <ThemeRoot theme={theme}>
      <div className="shell">
        <form className="editor" onSubmit={submit} noValidate aria-labelledby="editor-title">
          <h1 id="editor-title" className="editor-title">
            {profile ? 'Edit profile' : 'New player'}
          </h1>

          <div className="editor-preview">
            <Avatar animal={avatar} size="lg" />
          </div>

          <div className="field">
            <label htmlFor={nameId}>Name</label>
            <input
              id={nameId}
              className="text-input"
              value={name}
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="done"
              aria-invalid={error !== null}
              aria-describedby={error ? errorId : undefined}
              onChange={(e) => {
                setName(e.target.value)
                setError(null)
              }}
            />
            {error && (
              <p id={errorId} className="field-error" role="alert">
                {NAME_MESSAGES[error]}
              </p>
            )}
          </div>

          <div className="field">
            <span className="field-label" id="avatar-label">Pick your animal avatar</span>
            <div role="radiogroup" aria-labelledby="avatar-label" className="avatar-choices">
              {STARTER_ANIMALS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  role="radio"
                  aria-checked={avatar === a.id}
                  aria-label={a.name}
                  className="avatar-choice"
                  onClick={() => setAvatar(a.id)}
                >
                  <span aria-hidden="true">{a.emoji}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="field-label">Pick a look</span>
            <ThemePicker value={theme} onChange={setTheme} />
          </div>

          <div className="editor-actions">
            <button type="submit" className="btn btn-primary">Save</button>
            <button type="button" className="btn" onClick={onCancel}>Cancel</button>
          </div>

          {profile && !confirmingDelete && (
            <button type="button" className="btn btn-quiet" onClick={() => setConfirmingDelete(true)}>
              Delete profile
            </button>
          )}
          {profile && confirmingDelete && (
            <div className="confirm card" role="alertdialog" aria-labelledby="confirm-title">
              <h2 id="confirm-title">Delete {profile.name}?</h2>
              <p>Their stars, level and animals will be erased. This can't be undone.</p>
              <div className="editor-actions">
                <button type="button" className="btn" onClick={() => setConfirmingDelete(false)}>
                  Keep {profile.name}
                </button>
                <button type="button" className="btn btn-danger" onClick={remove}>
                  Yes, delete
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </ThemeRoot>
  )
}
