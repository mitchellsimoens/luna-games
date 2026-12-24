import { render, screen } from '@testing-library/react'
import type { Profile } from '../storage/profileRepo'
import { Leaderboard } from './Leaderboard'
import { rank } from './ranking'

const player = (id: string): Profile => ({ id, name: id, avatar: 'cat', theme: 'cozy', createdAt: 1, totalScore: 0 })
const scores: Record<string, number> = { Luna: 50, Mia: 120, Kai: 50, Zoe: 0 }
const ranking = (...names: string[]) => rank(names.map(player), (p) => scores[p.id])

it('puts the best first, shares places, and leaves out who has not played', () => {
  expect(ranking('Luna', 'Mia', 'Kai', 'Zoe').map((r) => [r.profile.name, r.place])).toEqual([['Mia', 1], ['Luna', 2], ['Kai', 2]])
})
it('shows everybody with their score', () => {
  render(<Leaderboard title="Best on Easy" ranking={ranking('Luna', 'Mia')} me="Luna" />)
  expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([expect.stringContaining('Mia120'), expect.stringContaining('Luna50')])
})
it('says something friendly to nobody, and to one player alone', () => {
  const { rerender } = render(<Leaderboard title="Best" ranking={[]} me="Luna" />)
  expect(screen.getByText(/nobody yet/i)).toBeInTheDocument()
  rerender(<Leaderboard title="Best" ranking={ranking('Luna')} me="Luna" />)
  expect(screen.getByText(/can beat that/i)).toBeInTheDocument()
})
