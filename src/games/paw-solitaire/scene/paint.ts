import { LETTERS, makeSheet as sheetOf, onSheet as cellOnSheet, PICTURES, type Grid, type Pen, type Sheet } from '../../../platform/three/sheet'
import { DECKS, isRoyal, pictureOf, rankText, type Deck, type DeckId } from '../content/decks'
import type { Look } from '../content/looks'
import { DECK, isRed, RANKS, rankOf, suitOf, SUITS } from '../engine/cards'

/** All pictures of a pack on one sheet, so every card shares one material. */
const [W, H] = [200, 280]
const SHEET: Grid = { columns: RANKS, rows: SUITS.length + 1, width: W, height: H }
/** The cells of the last row. */
export const EXTRA = { back: DECK, home: DECK + 1, again: DECK + 5, stop: DECK + 6, paper: DECK + 7, free: DECK + 8 }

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

function drawCell(pen: Pen, cell: number, deck: Deck, look: Look): void {
  const sign = (text: string) =>
    place(pen, look, () => {
      pen.fillStyle = look.slot
      pen.font = `700 130px ${LETTERS}`
      pen.fillText(text, W / 2, H / 2 + 6)
    })
  if (cell < DECK) face(pen, cell, deck, look)
  else if (cell === EXTRA.back) back(pen, deck, look)
  else if (cell < EXTRA.home + SUITS.length)
    place(pen, look, () => {
      pen.fillStyle = look.slot
      suitSign(pen, cell - EXTRA.home, W / 2, H / 2, 110)
    })
  else if (cell === EXTRA.again) sign('↻')
  else if (cell === EXTRA.stop) sign('×')
  else if (cell === EXTRA.free) place(pen, look)
  else if (cell === EXTRA.paper) {
    pen.fillStyle = look.paper
    pen.fillRect(0, 0, W, H)
  }
}

export const makeSheet = (id: DeckId, look: Look, onPainted: () => void): Sheet =>
  sheetOf(SHEET, (pen, cell) => drawCell(pen, cell, DECKS[id], look), onPainted)
export const onSheet = (cell: number, u: number, v: number): [number, number] => cellOnSheet(SHEET, cell, u, v)
