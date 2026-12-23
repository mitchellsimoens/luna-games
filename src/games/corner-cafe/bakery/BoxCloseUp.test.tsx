import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BoxCloseUp } from './BoxCloseUp'

const items = [
  { id: 'croissant', label: 'Croissant', icon: 'c', madeToOrder: false },
  { id: 'muffin', label: 'Muffin', icon: 'm', madeToOrder: false },
  { id: 'donut', label: 'Donut', icon: 'd', madeToOrder: false },
]

function open(wants: Record<string, number> = { croissant: 2, donut: 1 }) {
  const onDone = vi.fn()
  const onLater = vi.fn()
  const view = render(<BoxCloseUp wants={wants} items={items} onDone={onDone} onLater={onLater} />)
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  return { onDone, onLater, user, view, wants }
}

type User = ReturnType<typeof userEvent.setup>
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const click = (user: User, name: string | RegExp) => user.click(button(name))
const strokes = () => screen.getByTestId('pad').querySelectorAll('[data-stroke]')

async function pressByKeyboard(user: User, name: string | RegExp) {
  const target = button(name)
  for (let i = 0; i < 40 && document.activeElement !== target; i++) await user.tab()
  expect(target).toHaveFocus()
  await user.keyboard('{Enter}')
}

async function toBox(user: User) {
  await click(user, 'Smile for me')
  await click(user, 'Same on all')
  await click(user, 'Box them!')
}

const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('icing', () => {
  it('draws with a finger, ignores a second one, and starts again', async () => {
    const { user } = open()
    const pad = screen.getByTestId('pad')
    pad.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 200 }) as DOMRect
    fireEvent.pointerDown(pad, { pointerId: 1, clientX: 80, clientY: 80 })
    fireEvent.pointerDown(pad, { pointerId: 2, clientX: 10, clientY: 10 })
    fireEvent.pointerMove(pad, { pointerId: 1, clientX: 120, clientY: 90 })
    fireEvent.pointerCancel(pad, { pointerId: 1 })
    fireEvent.pointerMove(pad, { pointerId: 1, clientX: 180, clientY: 180 })
    expect(strokes()).toHaveLength(1)
    expect(strokes()[0].getAttribute('data-stroke')).toBe('2')
    await click(user, 'Start again')
    expect(strokes()).toHaveLength(0)
  })

  it('goes treat by treat and lets one stay plain', async () => {
    const { user } = open()
    await click(user, 'Smile for me')
    expect(strokes().length).toBeGreaterThan(0)
    await click(user, 'Next treat')
    expect(strokes()).toHaveLength(0)
    await click(user, 'Next treat')
    await click(user, 'Box them!')
    expect(screen.getByRole('heading', { name: 'Fill the box' })).toBeInTheDocument()
  })

  it('keeps the keyboard on the next step after "Same on all"', async () => {
    const { user } = open()
    await click(user, 'Smile for me')
    await click(user, 'Same on all')
    expect(button('Box them!')).toHaveFocus()
  })

  it('does not carry a line on to another treat', async () => {
    const { user } = open()
    const pad = () => screen.getByTestId('pad')
    pad().getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 200 }) as DOMRect
    fireEvent.pointerDown(pad(), { pointerId: 1, clientX: 80, clientY: 80 })
    await click(user, /^croissant 2,/i)
    fireEvent.pointerMove(pad(), { pointerId: 1, clientX: 150, clientY: 150 })
    expect(strokes()).toHaveLength(0)
    pad().getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 200 }) as DOMRect
    fireEvent.pointerDown(pad(), { pointerId: 2, clientX: 80, clientY: 80 })
    expect(strokes()).toHaveLength(1)
  })

  it('does not copy over a treat that is already done', async () => {
    const { user } = open()
    await click(user, 'Next treat')
    await click(user, 'Smile for me')
    await click(user, 'Same on all')
    await click(user, /^croissant 1, plain/i)
    expect(strokes()).toHaveLength(0)
  })
})

describe('boxing', () => {
  it('can be done from start to finish with only the keyboard', async () => {
    const { user, onDone } = open()
    await pressByKeyboard(user, 'Smile for me')
    await pressByKeyboard(user, 'Same on all')
    await pressByKeyboard(user, 'Box them!')
    await pressByKeyboard(user, /^croissant 1,/i)
    expect(screen.getByRole('status')).toHaveTextContent('1 of 2 croissants in the box')
    await pressByKeyboard(user, /^croissant 2,/i)
    await pressByKeyboard(user, /^donut 1,/i)
    expect(screen.getByRole('status')).toHaveTextContent('The box is ready!')
    expect(onDone).not.toHaveBeenCalled()
    await wait(1500)
    await wait(3000)
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it('sends back a treat nobody asked for, and one too many', async () => {
    const { user, onDone } = open()
    await toBox(user)
    await click(user, /^muffin/i)
    expect(screen.getByRole('status')).toHaveTextContent('Nobody asked for a muffin')
    expect(button(/^muffin/i)).toBeInTheDocument()
    await click(user, /^donut 1,/i)
    await click(user, /take donut 1 out/i)
    expect(button(/^donut 1,/i)).toBeInTheDocument()
    await click(user, /^croissant 1,/i)
    await click(user, /^croissant 2,/i)
    await click(user, /^croissant 3,/i)
    expect(screen.getByRole('status')).toHaveTextContent('enough croissants')
    await wait(3000)
    expect(onDone).not.toHaveBeenCalled()
  })

  it('takes a dragged treat only when it is dropped on the box', async () => {
    const { user } = open()
    await toBox(user)
    screen.getByTestId('box').getBoundingClientRect = () => ({ left: 0, top: 0, right: 100, bottom: 100 }) as DOMRect
    const treat = button(/^donut 1,/i)
    const drag = (to: number, end: 'pointerUp' | 'pointerCancel') => {
      fireEvent.pointerDown(treat, { pointerId: 1, clientX: 50, clientY: 400 })
      fireEvent.pointerMove(treat, { pointerId: 1, clientX: 50, clientY: to })
      fireEvent[end](treat, { pointerId: 1, clientX: 50, clientY: to })
      fireEvent.click(treat, { detail: 1 })
    }
    drag(300, 'pointerUp')
    drag(50, 'pointerCancel')
    expect(treat).toBeInTheDocument()
    expect(treat.style.translate).toBe('')
    drag(50, 'pointerUp')
    expect(treat).not.toBeInTheDocument()
  })

  it('calls onDone once even when the game behind renders again', async () => {
    const { user, onDone, onLater, view, wants } = open({ donut: 1 })
    await toBox(user)
    await click(user, /^donut 1,/i)
    const later = vi.fn()
    for (let i = 0; i < 4; i++) {
      view.rerender(<BoxCloseUp wants={{ ...wants }} items={[...items]} onDone={() => later()} onLater={onLater} />)
      await wait(400)
    }
    await wait(3000)
    expect(later).toHaveBeenCalledTimes(1)
    expect(onDone).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Later' })).not.toBeInTheDocument()
  })

  it('is not lost to the Escape key once it is packed', async () => {
    const { user } = open({ donut: 1 })
    const heard = vi.fn((e: KeyboardEvent) => e.defaultPrevented)
    window.addEventListener('keydown', heard)
    await user.keyboard('{Escape}')
    await toBox(user)
    await click(user, /^donut 1,/i)
    await user.keyboard('{Escape}')
    window.removeEventListener('keydown', heard)
    expect(heard.mock.results.map((r) => r.value)).toEqual([false, true])
  })

  it('can be left for later', async () => {
    const { user, onLater, onDone } = open()
    await click(user, 'Later')
    expect(onLater).toHaveBeenCalledTimes(1)
    expect(onDone).not.toHaveBeenCalled()
  })
})
