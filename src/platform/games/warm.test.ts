import { warmGames } from './warm'
import type { GameDefinition } from './types'

const game = (preload?: () => Promise<unknown>) => ({ id: 'g', preload }) as unknown as GameDefinition

describe('warmGames', () => {
  it('waits for the scheduler, then preloads every game', () => {
    const preload = vi.fn().mockResolvedValue(undefined)
    let run: () => void = () => {}
    warmGames([game(preload), game()], (fn) => (run = fn))
    expect(preload).not.toHaveBeenCalled()
    run()
    expect(preload).toHaveBeenCalledTimes(1)
  })

  it('swallows a failed preload', async () => {
    const preload = vi.fn().mockRejectedValue(new Error('offline'))
    warmGames([game(preload)], (fn) => fn())
    await Promise.resolve()
    expect(preload).toHaveBeenCalled()
  })
})
