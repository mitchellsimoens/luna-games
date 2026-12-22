import { CanvasTexture, Sprite, SpriteMaterial, SRGBColorSpace } from 'three'

const SIZE = 128

/** Draws icons and short words onto textures, one per distinct label. */
export class IconSet {
  private readonly materials = new Map<string, SpriteMaterial>()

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
      c.font = '700 52px Fredoka, sans-serif'
      c.lineWidth = 12
      c.lineJoin = 'round'
      c.strokeStyle = '#ffffff'
      c.strokeText(label, SIZE / 2, SIZE / 2)
      c.fillStyle = color
      c.fillText(label, SIZE / 2, SIZE / 2)
    })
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
  }

  private get(key: string, draw: (c: CanvasRenderingContext2D) => void): SpriteMaterial {
    const existing = this.materials.get(key)
    if (existing) return existing
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = SIZE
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
    this.materials.set(key, material)
    return material
  }
}
