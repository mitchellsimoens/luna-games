import { notifyWin, subscribeToWins } from './winSignal'

describe('winSignal', () => {
  it('notifies subscribers and stops after unsubscribe', () => {
    const fn = vi.fn()
    const off = subscribeToWins(fn)
    notifyWin()
    expect(fn).toHaveBeenCalledTimes(1)
    off()
    notifyWin()
    expect(fn).toHaveBeenCalledTimes(1)
  })
})
