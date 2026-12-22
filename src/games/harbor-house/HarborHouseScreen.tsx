import { useCallback, useState } from 'react'
import { BusinessGame, worldSchema } from '../../engines/business-sim'
import { bankOnce } from '../../platform/games/bankOnce'
import type { GameScreenProps } from '../../platform/games/types'
import { createSlotStore } from '../../platform/storage/slotStore'
import { StorageNotice } from '../../platform/ui/StorageNotice'
import { loadHarborHouse } from './pack/pack'
import { GAME_ID, SAVE_VERSION } from './progress'
import { sceneKit } from './scene/kit'

const POINTS_PER_GOAL = 50
const pack = loadHarborHouse()

const COLORS = { '--biz-accent': '#14776f', '--biz-ink': '#22365c', '--biz-bg': '#bfe0e2' } as const

/** `?seed=1234` makes a new game repeatable, for tests. */
function seedFromUrl(): number | undefined {
  const raw = new URLSearchParams(window.location.search).get('seed')
  const seed = Number(raw)
  return raw && Number.isInteger(seed) && seed >= 0 ? seed : undefined
}

export default function HarborHouseScreen({ profile, onExit, onScore }: GameScreenProps) {
  const [store] = useState(() => createSlotStore(GAME_ID, profile.id, worldSchema, SAVE_VERSION))
  const onGoal = useCallback(
    (goalId: string) => {
      if (bankOnce(GAME_ID, profile.id, goalId)) onScore(POINTS_PER_GOAL)
    },
    [profile.id, onScore],
  )
  return (
    <>
      <BusinessGame
        pack={pack}
        scene={sceneKit}
        store={store}
        lockName={`${GAME_ID}.${profile.id}`}
        seed={seedFromUrl()}
        colors={COLORS}
        onExit={onExit}
        onGoal={onGoal}
      />
      <div className="game-notice">
        <StorageNotice />
      </div>
    </>
  )
}
