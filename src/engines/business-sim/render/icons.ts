import { CanvasTexture, Sprite, SpriteMaterial, SRGBColorSpace } from 'three'

const SIZE = 128
/** Size of a signboard in tiles, post included. */
export const SIGN_WIDTH = 2.6
export const SIGN_HEIGHT = 2
const BOARD = { width: SIGN_WIDTH * SIZE, height: SIGN_HEIGHT * SIZE, bottom: 206, text: 284 }

const FONT = 'Fredoka'
const WEIGHTS = [600, 700]

/** Runs `then` when the font for words has arrived. Not at all if it is there already, or never comes. */
function onceFontArrives(then: () => void): void {
  const fonts = document.fonts as FontFaceSet | undefined
  const waiting = WEIGHTS.map((w) => `${w} 50px ${FONT}`).filter((font) => fonts && !fonts.check(font))
  if (!fonts || waiting.length === 0) return
  // Without the font the words stay in the browser's own, which can be read just as well.
  Promise.all(waiting.map((font) => fonts.load(font))).then(then, () => {})
}

/** Draws icons and short words onto textures, one per distinct label. */
export class IconSet {
  private readonly materials = new Map<string, SpriteMaterial>()
  /** Draws every texture made so far again, each on its own canvas. */
  private readonly redraws = new Map<string, () => void>()

  constructor() {
    onceFontArrives(() => this.redraws.forEach((redraw) => redraw()))
  }

  /** An icon in a round white bubble. */
  bubble(icon: string): SpriteMaterial {
    return this.get(`b:${icon}`, (c) => {
      c.fillStyle = 'rgba(40, 30, 50, 0.22)'
      c.beginPath()
      c.arc(SIZE / 2, SIZE / 2 + 5, 54, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#ffffff'
      c.beginPath()
      c.arc(SIZE / 2, SIZE / 2, 54, 0, Math.PI * 2)
      c.fill()
      c.font = '66px sans-serif'
      c.fillStyle = '#2b2430'
      c.fillText(icon, SIZE / 2, SIZE / 2 + 5)
    })
  }

  /** Outlined text with no background, for amounts that float up. */
  text(label: string, color: string): SpriteMaterial {
    return this.get(`t:${color}:${label}`, (c) => {
      c.font = `700 52px ${FONT}, sans-serif`
      c.lineWidth = 12
      c.lineJoin = 'round'
      c.strokeStyle = '#ffffff'
      c.strokeText(label, SIZE / 2, SIZE / 2)
      c.fillStyle = color
      c.fillText(label, SIZE / 2, SIZE / 2)
    })
  }

  /** A wooden signboard on a post: an icon, a name of up to two lines, and a price. Stands on its bottom edge. */
  board(icon: string, name: string, price: string): Sprite {
    const s = this.sprite(this.get(`s:${icon}:${name}:${price}`, (c) => drawBoard(c, icon, name, price), BOARD.width, BOARD.height), 1)
    s.scale.set(SIGN_WIDTH, SIGN_HEIGHT, 1)
    s.center.set(0.5, 0)
    // Under the bubbles that say what to do.
    s.renderOrder = 9
    return s
  }

  sprite(material: SpriteMaterial, size: number): Sprite {
    const s = new Sprite(material)
    s.scale.set(size, size, 1)
    s.renderOrder = 10
    return s
  }

  dispose(): void {
    for (const m of this.materials.values()) {
      m.map?.dispose()
      m.dispose()
    }
    this.materials.clear()
    this.redraws.clear()
  }

  private get(key: string, draw: (c: CanvasRenderingContext2D) => void, width = SIZE, height = SIZE): SpriteMaterial {
    const existing = this.materials.get(key)
    if (existing) return existing
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const c = canvas.getContext('2d')
    if (c) {
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      draw(c)
    }
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    // Always readable, even behind a wall.
    const material = new SpriteMaterial({ map, depthTest: false, transparent: true })
    this.redraws.set(key, () => {
      if (!c) return
      c.clearRect(0, 0, width, height)
      draw(c)
      map.needsUpdate = true
    })
    this.materials.set(key, material)
    return material
  }
}

function drawBoard(c: CanvasRenderingContext2D, icon: string, name: string, price: string): void {
  const { width, height, bottom } = BOARD
  c.fillStyle = '#7a5233'
  c.fillRect(width / 2 - 13, bottom - 10, 26, height - bottom + 10)
  c.fillStyle = 'rgba(40, 30, 50, 0.22)'
  roundBox(c, 6, 14, width - 12, bottom - 8, 30)
  c.fillStyle = '#9b6b43'
  roundBox(c, 6, 6, width - 12, bottom - 8, 30)
  c.fillStyle = '#fffaf0'
  roundBox(c, 17, 17, width - 34, bottom - 30, 21)
  c.fillStyle = '#2b2430'
  c.font = `600 50px ${FONT}, sans-serif`
  const lines = c.measureText(name).width > BOARD.text ? inTwo(name) : [name]
  const [size, first, gap, last] = lines.length > 1 ? [42, 48, 42, 148] : [50, 66, 0, 138]
  c.font = `600 ${size}px ${FONT}, sans-serif`
  lines.forEach((line, i) => c.fillText(line, width / 2, first + i * gap, BOARD.text))
  c.font = `600 52px ${FONT}, sans-serif`
  c.fillText(`${icon} ${price}`, width / 2, last, BOARD.text)
}

function roundBox(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  // Not roundRect: older iPads that can play the game do not have it.
  c.beginPath()
  c.moveTo(x + r, y)
  c.arcTo(x + w, y, x + w, y + h, r)
  c.arcTo(x + w, y + h, x, y + h, r)
  c.arcTo(x, y + h, x, y, r)
  c.arcTo(x, y, x + w, y, r)
  c.fill()
}

/** Splits a name at the space nearest its middle. A single long word stays whole and is squeezed to fit. */
function inTwo(name: string): string[] {
  const spaces = [...name].flatMap((char, i) => (char === ' ' ? [i] : []))
  if (spaces.length === 0) return [name]
  const at = spaces.reduce((a, b) => (Math.abs(b - name.length / 2) < Math.abs(a - name.length / 2) ? b : a))
  return [name.slice(0, at), name.slice(at + 1)]
}
