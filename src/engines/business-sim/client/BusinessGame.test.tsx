import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SceneKit } from '../render/kit'
import { upgradeGroup } from '../systems/economy'
import { BusinessGame, type BusinessGameProps } from './BusinessGame'
import { exportText } from './saveSession'
import { fakeView, frames, memoryStore, testPack, worldAt } from './testHelpers'

let raf: ReturnType<typeof frames>
beforeEach(() => {
  raf = frames()
})
afterEach(() => vi.unstubAllGlobals())

async function open(saved: unknown = null, over: Partial<BusinessGameProps> = {}) {
  const memory = memoryStore(saved)
  const props: BusinessGameProps = {
    pack: testPack(), scene: {} as SceneKit, store: memory.store, lockName: 'g', seed: 1,
    onExit: vi.fn(), onGoal: vi.fn(), createView: fakeView, ...over,
  }
  render(<BusinessGame {...props} />)
  if (!over.createView) await waitFor(() => expect(screen.queryByText('Opening the doors…')).toBeNull())
  return { ...memory, props, user: userEvent.setup() }
}
const play = (count: number) => act(() => raf.run(count, 50))

describe('BusinessGame', () => {
  it('T01 shows money, the goal and a clear first instruction', async () => {
    await open()
    expect(document.querySelector('.biz-coins')).toHaveTextContent('100 credits')
    expect(screen.getByText('Serve 1')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Walk around')
  })

  it('buys from the upgrades panel, and explains what is out of reach', async () => {
    const { user } = await open()
    await user.click(screen.getByRole('button', { name: /^Upgrades/ }))
    const panel = screen.getByRole('dialog', { name: /Upgrades/ })
    expect(within(panel).getByText('🔒 First get: Annex')).toBeInTheDocument()
    await user.click(within(panel).getByRole('button', { name: 'Buy Helper for 50 credits' }))
    expect(within(panel).getByText('✓ Yours')).toBeInTheDocument()
    expect(within(panel).getByText(/50/, { selector: 'strong' })).toBeInTheDocument()
    await user.click(within(panel).getByRole('button', { name: 'Close' }))
    await user.click(screen.getByRole('button', { name: 'Team' }))
    expect(screen.getByText('Waiting for a job')).toBeInTheDocument()
  })

  it('T30 lists what makes the building bigger first, under its own heading', async () => {
    const { user } = await open()
    await user.click(screen.getByRole('button', { name: /^Upgrades/ }))
    const panel = screen.getByRole('dialog', { name: /Upgrades/ })
    expect(within(panel).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Build', 'More upgrades'])
    const names = (list: string) =>
      within(within(panel).getByRole('list', { name: list })).getAllByRole('listitem').map((li) => li.querySelector('strong')?.firstChild?.textContent)
    expect(names('Build')).toEqual(['Annex'])
    expect(names('More upgrades')).toEqual(['Helper', 'Shoes', 'Bay 2'])
    await user.click(within(panel).getByRole('button', { name: 'Buy Annex for 40 credits' }))
    expect(within(within(panel).getByRole('list', { name: 'Build' })).getByText('✓ Yours')).toBeInTheDocument()
  })

  it('needs no headings when nothing can be built', async () => {
    const pack = testPack()
    const { user } = await open(null, { pack: { ...pack, upgrades: pack.upgrades.filter((u) => upgradeGroup(pack, u) === 'other') } })
    await user.click(screen.getByRole('button', { name: /^Upgrades/ }))
    const panel = screen.getByRole('dialog', { name: /Upgrades/ })
    expect(within(panel).queryAllByRole('heading', { level: 3 })).toEqual([])
    expect(within(panel).getAllByRole('listitem')).toHaveLength(3)
  })

  it('sends the player to a job from the list, using only the keyboard', async () => {
    const { user, data } = await open()
    play(260)
    screen.getByRole('button', { name: /^Jobs/ }).focus()
    await user.keyboard('{Enter}')
    const go = screen.getByRole('button', { name: 'Go: Greet (Front)' })
    go.focus()
    await user.keyboard('{Enter}')
    expect(screen.queryByRole('dialog')).toBeNull()
    play(150)
    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog', { name: /Paused/ })).toBeInTheDocument()
    expect((data.main as { counters: Record<string, number> }).counters['task.greet']).toBe(1)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('asks before starting over, and can hide tips', async () => {
    const { user } = await open({ ...worldAt(50), wallet: 55 })
    await user.click(screen.getByRole('button', { name: 'Pause' }))
    await user.click(screen.getByRole('checkbox', { name: 'Show tips' }))
    expect(screen.queryByText(/Walk around/)).toBeNull()
    await user.click(screen.getByText('Save files'))
    await user.click(screen.getByRole('button', { name: 'Start over' }))
    await user.click(screen.getByRole('button', { name: 'Keep my game' }))
    expect(document.querySelector('.biz-coins')).toHaveTextContent('55 credits')
    await user.click(screen.getByText('Save files'))
    await user.click(screen.getByRole('button', { name: 'Start over' }))
    await user.click(screen.getByRole('button', { name: 'Start over' }))
    expect(document.querySelector('.biz-coins')).toHaveTextContent('100 credits')
  })

  it('opens a save file after asking, and refuses a bad one', async () => {
    const { user } = await open()
    await user.click(screen.getByRole('button', { name: 'Pause' }))
    const input = screen.getByLabelText('Save file')
    await user.upload(input, new File(['nonsense'], 'a.json', { type: 'application/json' }))
    expect(await screen.findByText(/can’t be used: the file is not a save/)).toBeInTheDocument()
    await user.upload(input, new File([exportText({ ...worldAt(40), wallet: 77 })], 'b.json', { type: 'application/json' }))
    await user.click(await screen.findByRole('button', { name: 'Use the file' }))
    expect(document.querySelector('.biz-coins')).toHaveTextContent('77 credits')
  })

  it('offers a way back when 3D is not available', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { user, props } = await open(null, { createView: () => { throw new Error('no webgl') } })
    expect(await screen.findByText(/can’t show 3D/)).toBeInTheDocument()
    await user.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Back to games' }))
    expect(props.onExit).toHaveBeenCalled()
  })

  it('keeps keyboard focus in the panel when the focused button goes away, and Escape still closes it', async () => {
    const { user } = await open()
    await user.click(screen.getByRole('button', { name: 'Pause' }))
    await user.click(screen.getByText('Save files'))
    await user.click(screen.getByRole('button', { name: 'Start over' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus())
    act(() => (document.activeElement as HTMLElement).blur())
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('closes a panel only when a tap outside it is finished', async () => {
    const { user } = await open()
    await user.click(screen.getByRole('button', { name: 'Team' }))
    const backdrop = document.querySelector('.biz-backdrop')!
    await user.pointer({ target: backdrop, keys: '[MouseLeft>]' })
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await user.pointer({ target: backdrop, keys: '[/MouseLeft]' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('explains itself while the 3D picture is lost', async () => {
    await open()
    const canvas = document.querySelector('canvas')!
    act(() => void canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true })))
    expect(screen.getByRole('alert')).toHaveTextContent('Getting the picture back')
    act(() => void canvas.dispatchEvent(new Event('webglcontextrestored')))
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
