import { Avatar } from '../ui/Avatar'
import type { Ranked } from './ranking'
import './leaderboard.css'

const MEDALS = ['🥇', '🥈', '🥉'] as const

interface LeaderboardProps {
  title: string
  ranking: readonly Ranked[]
  /** Who is playing now. */
  me: string
}

/** The players of this device, best score first. */
export function Leaderboard({ title, ranking, me }: LeaderboardProps) {
  const alone = ranking.length === 1 && ranking[0].profile.id === me
  return (
    <section className="leaderboard" aria-label={title}>
      <h2>
        <span aria-hidden="true">👑 </span>
        {title}
      </h2>
      {ranking.length === 0 ? (
        <p>Nobody yet. Will you be the first?</p>
      ) : (
        <ol>
          {ranking.map(({ profile, score, place }) => (
            <li key={profile.id} data-me={profile.id === me || undefined}>
              <span className="leaderboard-place" role="img" aria-label={`Place ${place}`}>{MEDALS[place - 1] ?? place}</span>
              <Avatar animal={profile.avatar} size="sm" />
              <span className="leaderboard-name">{profile.name}</span>
              <strong>{score.toLocaleString('en')}</strong>
            </li>
          ))}
        </ol>
      )}
      {alone && <p>Who in your family can beat that?</p>}
    </section>
  )
}
