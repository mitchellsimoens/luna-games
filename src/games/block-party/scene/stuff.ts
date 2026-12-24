/** What each look is made of. */
import {
  BoxGeometry, CanvasTexture, CapsuleGeometry, CylinderGeometry, DodecahedronGeometry, MeshStandardMaterial, OctahedronGeometry, RepeatWrapping,
  SphereGeometry, SRGBColorSpace, TetrahedronGeometry, type BufferGeometry,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { noise } from '../../../platform/three/motion'
import type { ThemeId } from '../../../platform/storage/schemas'

export const BLOCK_HEIGHT = 0.5

/** Pale wood with a darker grain; the block's own colour is laid over it. */
function woodGrain(): CanvasTexture | null {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const c = canvas.getContext('2d')
  if (!c) return null
  c.fillStyle = '#ffffff'
  c.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 26; i++) {
    c.strokeStyle = `rgba(110, 62, 24, ${0.08 + noise(i, 1) * 0.2})`
    c.lineWidth = 0.8 + noise(i, 2) * 2.2
    const y = (i / 26) * 128
    c.beginPath()
    c.moveTo(0, y)
    c.bezierCurveTo(40, y + noise(i, 3) * 9 - 4, 88, y - noise(i, 4) * 9 + 4, 128, y)
    c.stroke()
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  return texture
}

export interface Stuff {
  block: BufferGeometry
  bit: BufferGeometry
  drift: { geometry: BufferGeometry; opacity: number; speed: number }
  makeMaterial(): MeshStandardMaterial
}

export const STUFF: Readonly<Record<ThemeId, Stuff>> = {
  cozy: {
    block: new RoundedBoxGeometry(0.95, BLOCK_HEIGHT, 0.95, 3, 0.08),
    bit: new BoxGeometry(0.2, 0.05, 0.08),
    drift: { geometry: new DodecahedronGeometry(0.16), opacity: 0.55, speed: 0.25 },
    makeMaterial: () => new MeshStandardMaterial({ roughness: 0.7, map: woodGrain() }),
  },
  candy: {
    block: new RoundedBoxGeometry(0.95, BLOCK_HEIGHT, 0.95, 5, 0.22),
    bit: new SphereGeometry(0.09, 8, 6),
    drift: { geometry: new CapsuleGeometry(0.1, 0.32, 4, 10), opacity: 0.9, speed: 0.35 },
    makeMaterial: () => new MeshStandardMaterial({ roughness: 0.16 }),
  },
  night: {
    // Four sloping sides and a flat top: a cut gem, each side catching the light differently.
    block: new CylinderGeometry(0.43, 0.67, BLOCK_HEIGHT, 4).rotateY(Math.PI / 4),
    bit: new TetrahedronGeometry(0.13),
    drift: { geometry: new OctahedronGeometry(0.13), opacity: 0.9, speed: 0.12 },
    makeMaterial: () => new MeshStandardMaterial({ roughness: 0.1, metalness: 0.25, flatShading: true }),
  },
}
