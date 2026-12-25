import { CanvasTexture, SRGBColorSpace } from 'three'
import { DECKS, isRoyal, pictureOf, rankText, type Deck, type DeckId } from '../content/decks'
import type { Look } from '../content/looks'
import { DECK, isRed, RANKS, rankOf, suitOf, SUITS } from '../engine/cards'

/** All pictures of a pack on one sheet, so every card shares one material. */
const [W, H] = [200, 280]
export const SHEET = { columns: RANKS, rows: SUITS.length + 1 }
/** The cells of the last row. */
export const EXTRA = { back: DECK, home: DECK + 1, again: DECK + 5, stop: DECK + 6, paper: DECK + 7, free: DECK + 8 }

const LETTERS = 'Fredoka, sans-serif'
const PICTURES = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'
type Pen = CanvasRenderingContext2D

function rounded(pen: Pen, inset: number, radius: number): void {
  pen.beginPath()
  pen.roundRect(inset, inset, W - inset * 2, H - inset * 2, radius)
}

/** Drawn by hand: as letters some phones would turn them into pictures. */
function suitSign(pen: Pen, suit: number, x: number, y: number, size: number): void {
  pen.save()
  pen.translate(x, y)
  pen.scale(size, size)
  pen.beginPath()
  const heart = (up: number) => {
    pen.moveTo(0, 0.48 * up)
    pen.bezierCurveTo(-0.75, -0.05 * up, -0.45, -0.62 * up, 0, -0.22 * up)
    pen.bezierCurveTo(0.45, -0.62 * up, 0.75, -0.05 * up, 0, 0.48 * up)
  }
  const stem = () => {
    pen.moveTo(0, 0.05)
    pen.lineTo(0.2, 0.5)
    pen.lineTo(-0.2, 0.5)
  }
  if (suit === 1) heart(1)
  else if (suit === 3) [[0, -0.52], [0.38, 0], [0, 0.52], [-0.38, 0]].forEach(([px, py]) => pen.lineTo(px, py))
  else if (suit === 0) {
    heart(-1)
    stem()
  } else {
    for (const [cx, cy] of [[0, -0.24], [-0.24, 0.12], [0.24, 0.12]]) {
      pen.moveTo(cx + 0.23, cy)
      pen.arc(cx, cy, 0.23, 0, Math.PI * 2)
    }
    stem()
  }
  pen.fill()
  pen.restore()
}

function picture(pen: Pen, emoji: string, x: number, y: number, size: number): void {
  pen.font = `${size}px ${PICTURES}`
  pen.fillText(emoji, x, y)
}

function face(pen: Pen, card: number, deck: Deck, look: Look): void {
  const ink = isRed(card) ? look.red : look.dark
  const royal = isRoyal(card)
  pen.fillStyle = look.paper
  pen.fillRect(0, 0, W, H)
  pen.fillStyle = ink
  pen.globalAlpha = royal ? 0.2 : 0.09
  pen.beginPath()
  pen.roundRect(14, 92, W - 28, H - 106, 22)
  pen.fill()
  pen.globalAlpha = 1
  pen.lineWidth = 5
  pen.strokeStyle = ink
  pen.globalAlpha = 0.35
  rounded(pen, 3, 20)
  pen.stroke()
  pen.globalAlpha = 1
  pen.font = `700 86px ${LETTERS}`
  pen.textAlign = 'left'
  pen.fillText(rankText(card), 13, 51)
  suitSign(pen, suitOf(card), W - 44, 47, 62)
  pen.textAlign = 'center'
  const big = rankOf(card) === 0
  picture(pen, pictureOf(card, deck), W / 2, royal ? 199 : 183, royal || big ? 124 : 104)
  if (royal) picture(pen, '👑', W / 2, 121, 46)
}

function back(pen: Pen, { back: [strong, soft], print }: Deck, look: Look): void {
  pen.fillStyle = look.paper
  pen.fillRect(0, 0, W, H)
  rounded(pen, 11, 18)
  pen.fillStyle = strong
  pen.fill()
  pen.save()
  pen.clip()
  pen.fillStyle = soft
  pen.globalAlpha = 0.45
  for (let row = -1; row < 7; row++)
    for (let column = -1; column < 5; column++) {
      pen.beginPath()
      pen.arc(column * 50 + (row % 2 ? 25 : 0) + 25, row * 46 + 24, 15, 0, Math.PI * 2)
      pen.fill()
    }
  pen.restore()
  pen.fillStyle = look.paper
  pen.beginPath()
  pen.arc(W / 2, H / 2, 54, 0, Math.PI * 2)
  pen.fill()
  picture(pen, print, W / 2, H / 2 + 5, 66)
}

/** A place where cards can go. */
function place(pen: Pen, look: Look, draw?: () => void): void {
  rounded(pen, 9, 20)
  pen.fillStyle = look.slot
  pen.globalAlpha = 0.22
  pen.fill()
  pen.globalAlpha = 0.75
  pen.lineWidth = 6
  pen.strokeStyle = look.slot
  pen.stroke()
  draw?.()
}

function drawSheet(pen: Pen, deck: Deck, look: Look): void {
  const cell = (i: number, draw: () => void) => {
    pen.save()
    pen.translate((i % SHEET.columns) * W, Math.floor(i / SHEET.columns) * H)
    pen.beginPath()
    pen.rect(0, 0, W, H)
    pen.clip()
    pen.clearRect(0, 0, W, H)
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    draw()
    pen.restore()
  }
  for (let card = 0; card < DECK; card++) cell(card, () => face(pen, card, deck, look))
  cell(EXTRA.back, () => back(pen, deck, look))
  SUITS.forEach((_, suit) =>
    cell(EXTRA.home + suit, () =>
      place(pen, look, () => {
        pen.fillStyle = look.slot
        suitSign(pen, suit, W / 2, H / 2, 110)
      }),
    ),
  )
  const sign = (text: string) => () =>
    place(pen, look, () => {
      pen.fillStyle = look.slot
      pen.font = `700 130px ${LETTERS}`
      pen.fillText(text, W / 2, H / 2 + 6)
    })
  cell(EXTRA.again, sign('↻'))
  cell(EXTRA.stop, sign('×'))
  cell(EXTRA.paper, () => {
    pen.fillStyle = look.paper
    pen.fillRect(0, 0, W, H)
  })
  cell(EXTRA.free, () => place(pen, look))
}

export interface Sheet {
  texture: CanvasTexture
  paint(): void
  /** Gives the memory back at once: iPads are slow to do it themselves. */
  release(): void
}

/** A sheet still to be painted. It paints itself again once the letters have loaded. `onPainted` asks for a new picture. */
export function makeSheet(id: DeckId, look: Look, onPainted: () => void): Sheet {
  const canvas = document.createElement('canvas')
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  let live = false
  const draw = () => {
    const pen = live ? canvas.getContext('2d') : null
    if (!pen) return
    canvas.width = SHEET.columns * W
    canvas.height = SHEET.rows * H
    drawSheet(pen, DECKS[id], look)
    texture.needsUpdate = true
    onPainted()
  }
  return {
    texture,
    paint() {
      live = true
      draw()
      // Without the font the cards are still readable, in the letters the device has.
      document.fonts?.load(`700 86px ${LETTERS}`).then(draw, () => {})
    },
    release() {
      live = false
      texture.dispose()
      canvas.width = canvas.height = 0
    },
  }
}

/** From a point on a card, 0 to 1 both ways, to its cell on the sheet. A hair inside, so neighbours never show. */
export function onSheet(cell: number, u: number, v: number): [number, number] {
  const [column, row] = [cell % SHEET.columns, Math.floor(cell / SHEET.columns)]
  const inset = (t: number) => 0.006 + t * 0.988
  return [(column + inset(u)) / SHEET.columns, 1 - (row + 1 - inset(v)) / SHEET.rows]
}
