const KEYS: Record<string, readonly [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
}

const FULL_TILT_PX = 48
const DEAD_ZONE_PX = 8

export interface Joystick {
  originX: number
  originY: number
  knobX: number
  knobY: number
}

export interface SteerInput {
  /** Lets go of everything, for pausing or losing focus. */
  reset(): void
  dispose(): void
}

const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))

/** Turns keys and touches into a direction, each axis -1000..1000. */
export function createSteerInput(
  surface: HTMLElement,
  onSteer: (x: number, y: number) => void,
  onJoystick: (stick: Joystick | null) => void,
  /** While false, keys are left alone, for instance to scroll an open panel. */
  isPlaying: () => boolean,
  /** A touch or click that went nowhere. */
  onTap: (x: number, y: number) => void = () => {},
): SteerInput {
  const held = new Set<string>()
  let pointer: { id: number; x: number; y: number; dragged: boolean } | null = null
  let last = '0,0'
  /** The last press went nowhere, so the click that follows it is a tap. */
  let tapped = false

  const send = (x: number, y: number) => {
    const key = `${x},${y}`
    if (key === last) return
    last = key
    onSteer(x, y)
  }
  const sendKeys = () => {
    let x = 0
    let y = 0
    for (const code of held) {
      x += KEYS[code][0]
      y += KEYS[code][1]
    }
    send(Math.sign(x) * 1000, Math.sign(y) * 1000)
  }
  const reset = () => {
    held.clear()
    pointer = null
    onJoystick(null)
    send(0, 0)
  }

  const keyDown = (e: KeyboardEvent) => {
    if (!isPlaying() || !(e.code in KEYS) || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return
    e.preventDefault()
    held.add(e.code)
    sendKeys()
  }
  const keyUp = (e: KeyboardEvent) => {
    if (held.delete(e.code)) sendKeys()
  }
  const down = (e: PointerEvent) => {
    if (pointer || (e.pointerType === 'mouse' && e.button !== 0)) return
    tapped = false
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, dragged: false }
    // Keeps the drag alive when the finger slides over a button. Missing in some test browsers.
    surface.setPointerCapture?.(e.pointerId)
    onJoystick({ originX: e.clientX, originY: e.clientY, knobX: 0, knobY: 0 })
  }
  const move = (e: PointerEvent) => {
    if (pointer?.id !== e.pointerId) return
    const dx = e.clientX - pointer.x
    const dy = e.clientY - pointer.y
    const length = Math.hypot(dx, dy)
    const scale = Math.min(length, FULL_TILT_PX) / Math.max(length, 1)
    onJoystick({ originX: pointer.x, originY: pointer.y, knobX: dx * scale, knobY: dy * scale })
    pointer.dragged ||= length >= DEAD_ZONE_PX
    if (length < DEAD_ZONE_PX) send(0, 0)
    else send(Math.round((dx * scale * 1000) / FULL_TILT_PX), Math.round((dy * scale * 1000) / FULL_TILT_PX))
  }
  const up = (e: PointerEvent) => {
    if (pointer?.id !== e.pointerId) return
    tapped ||= e.type === 'pointerup' && !pointer.dragged
    reset()
  }
  // Acting on the click, not on lifting the finger: whatever opens then cannot be clicked by the same tap.
  const click = (e: MouseEvent) => {
    if (tapped && isPlaying()) onTap(e.clientX, e.clientY)
    tapped = false
  }

  window.addEventListener('keydown', keyDown)
  window.addEventListener('keyup', keyUp)
  window.addEventListener('blur', reset)
  surface.addEventListener('pointerdown', down)
  surface.addEventListener('pointermove', move)
  surface.addEventListener('pointerup', up)
  surface.addEventListener('pointercancel', up)
  surface.addEventListener('lostpointercapture', up)
  surface.addEventListener('click', click)
  return {
    reset,
    dispose() {
      reset()
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
      window.removeEventListener('blur', reset)
      surface.removeEventListener('pointerdown', down)
      surface.removeEventListener('pointermove', move)
      surface.removeEventListener('pointerup', up)
      surface.removeEventListener('pointercancel', up)
      surface.removeEventListener('lostpointercapture', up)
      surface.removeEventListener('click', click)
    },
  }
}
