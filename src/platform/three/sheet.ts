import { CanvasTexture, SRGBColorSpace } from 'three'

/** Many small pictures on one texture, so many things can share one material. */
export interface Grid {
  columns: number
  rows: number
  /** The size of one cell in pixels. */
  width: number
  height: number
}
export type Pen = CanvasRenderingContext2D

export const LETTERS = 'Fredoka, sans-serif'
export const PICTURES = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'

export interface Sheet {
  texture: CanvasTexture
  paint(): void
  /** Gives the memory back at once: iPads are slow to do it themselves. */
  release(): void
}

/** A sheet still to be painted. It paints itself again once the letters have loaded. `onPainted` asks for a new picture. */
export function makeSheet({ columns, rows, width, height }: Grid, drawCell: (pen: Pen, cell: number) => void, onPainted: () => void): Sheet {
  const canvas = document.createElement('canvas')
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  let live = false
  const draw = () => {
    const pen = live ? canvas.getContext('2d') : null
    if (!pen) return
    canvas.width = columns * width
    canvas.height = rows * height
    for (let cell = 0; cell < columns * rows; cell++) {
      pen.save()
      pen.translate((cell % columns) * width, Math.floor(cell / columns) * height)
      pen.beginPath()
      pen.rect(0, 0, width, height)
      pen.clip()
      pen.textAlign = 'center'
      pen.textBaseline = 'middle'
      drawCell(pen, cell)
      pen.restore()
    }
    texture.needsUpdate = true
    onPainted()
  }
  return {
    texture,
    paint() {
      live = true
      draw()
      // Without the font everything is still readable, in the letters the device has.
      document.fonts?.load(`700 80px ${LETTERS}`).then(draw, () => {})
    },
    release() {
      live = false
      texture.dispose()
      canvas.width = canvas.height = 0
    },
  }
}

/** From a point on a thing, 0 to 1 both ways, to its cell on the sheet. A hair inside, so neighbours never show. */
export function onSheet({ columns, rows }: Grid, cell: number, u: number, v: number): [number, number] {
  const inset = (t: number) => 0.006 + t * 0.988
  return [((cell % columns) + inset(u)) / columns, 1 - (Math.floor(cell / columns) + 1 - inset(v)) / rows]
}
