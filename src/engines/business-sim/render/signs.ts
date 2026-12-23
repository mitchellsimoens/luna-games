import { Group, type Scene, type Sprite } from 'three'
import { levelAt } from '../content/levels'
import type { Pack } from '../content/schema'
import { doorsInto, planTiles } from '../content/sections'
import { sameTile } from '../core/grid'
import type { Tile } from '../core/types'
import { SQUEEZE } from './angle'
import { SIGN_HEIGHT, SIGN_WIDTH, type IconSet } from './icons'

/** Space between the wall and a sign below it. */
const GAP = 0.1
/** A sign beside a door reaches over the doorstep, so a narrow phone shows all of it from the door. */
const OVERLAP = 0.1
/** How far below the middle of a side door the post stands, so the board is level with the door. */
const DROP = 1

export interface SectionSign {
  id: string
  icon: string
  label: string
  price: string
  /** The ground it covers on screen, in tiles. Its post stands at the bottom, in the middle. */
  left: number
  right: number
  top: number
  bottom: number
  /** The door it stands by. */
  door: Tile
}

/** The signs to show now: one for each closed section with a door to an open one. */
export function signsFor(pack: Pack, open: readonly string[]): SectionSign[] {
  return pack.map.sections.flatMap(({ id, icon, label }) => {
    const doors = doorsInto(pack, id, open)
    const upgrade = pack.upgrades.find((u) => u.effects.some((e) => e.kind === 'openZone' && e.zone === id))
    if (doors.length === 0 || !upgrade) return []
    return [{ id, icon, label, price: `${pack.currency.icon} ${upgrade.costs[0]}`, door: doors[0], ...spot(pack, id, doors) }]
  })
}

function spot(pack: Pack, id: string, doors: Tile[]): Pick<SectionSign, 'left' | 'right' | 'top' | 'bottom'> {
  const inside = planTiles(pack).filter((t) => t.sections.includes(id) && t.char !== '#')
  const [door] = doors
  const ways = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }]
  const way = ways.find((w) => inside.some((t) => sameTile(t, { x: door.x + w.x, y: door.y + w.y }))) ?? ways[0]
  // A door may be two tiles wide; another door of the same section does not count.
  const wide = doors.filter((d) => Math.abs(d.x - door.x) + Math.abs(d.y - door.y) <= 1)
  const middle = (axis: 'x' | 'y') => wide.reduce((n, d) => n + d[axis] + 0.5, 0) / wide.length
  const tall = SIGN_HEIGHT / SQUEEZE
  const x = middle('x') + way.x * (0.5 - OVERLAP + SIGN_WIDTH / 2)
  const bottom = middle('y') + (way.y > 0 ? 0.5 + GAP + tall : way.y < 0 ? -0.5 - GAP : DROP)
  return { left: x - SIGN_WIDTH / 2, right: x + SIGN_WIDTH / 2, top: bottom - tall, bottom }
}

/** Boards that show which section could be built past a closed door. Pictures only: buying is in Upgrades. */
export class SignLayer {
  private readonly group = new Group()
  private readonly sprites = new Map<string, Sprite>()
  private readonly pack: Pack
  private readonly icons: IconSet
  private shown: string | null = null

  constructor(scene: Scene, pack: Pack, icons: IconSet) {
    this.pack = pack
    this.icons = icons
    scene.add(this.group)
  }

  draw(open: readonly string[], level = 0): void {
    const key = `${level}:${open.join()}`
    if (key === this.shown) return
    this.shown = key
    this.group.clear()
    for (const sign of signsFor(this.pack, open).filter((s) => levelAt(this.pack, s.door) === level)) {
      const sprite = this.sprites.get(sign.id) ?? this.icons.board(sign.icon, sign.label, sign.price)
      this.sprites.set(sign.id, sprite)
      sprite.position.set((sign.left + sign.right) / 2, 0, sign.bottom)
      this.group.add(sprite)
    }
  }

  dispose(): void {
    this.group.removeFromParent()
    this.group.clear()
    this.sprites.clear()
  }
}
