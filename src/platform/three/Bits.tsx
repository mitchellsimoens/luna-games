import { useFrame, useThree } from '@react-three/fiber'
import { useImperativeHandle, useMemo, useRef, type Ref } from 'react'
import { Color, Object3D, type BufferGeometry, type InstancedMesh, type Material } from 'three'

export interface Bit {
  /** Seconds from now. */
  delay?: number
  life: number
  from: readonly [number, number, number]
  /** Units per second. */
  speed: readonly [number, number, number]
  gravity: number
  size: number
  color: string
}

export interface BitsHandle {
  throwBits(bits: readonly Bit[]): void
}

interface BitsProps {
  ref: Ref<BitsHandle>
  geometry: BufferGeometry
  material: Material
  /** The most at the same time; more replace the oldest. */
  room?: number
}

/** Confetti, splinters, sugar: little things that fly and are gone. One draw call for all of them. */
export function Bits({ ref, geometry, material, room = 320 }: BitsProps) {
  const mesh = useRef<InstancedMesh>(null)
  const clock = useThree((s) => s.clock)
  const dummy = useMemo(() => new Object3D(), [])
  const live = useRef<{ bits: (Bit & { at: number })[]; next: number }>({ bits: [], next: 0 })

  useImperativeHandle(ref, () => ({
    throwBits(bits) {
      for (const bit of bits) {
        const slot = live.current.next++ % room
        live.current.bits[slot] = { ...bit, at: clock.elapsedTime + (bit.delay ?? 0) }
        mesh.current?.setColorAt(slot, new Color(bit.color))
      }
      if (mesh.current?.instanceColor) mesh.current.instanceColor.needsUpdate = true
    },
  }), [clock, room])

  useFrame(() => {
    if (!mesh.current) return
    for (let i = 0; i < room; i++) {
      const bit = live.current.bits[i]
      const t = bit ? clock.elapsedTime - bit.at : -1
      if (!bit || t < 0 || t > bit.life) dummy.scale.setScalar(0)
      else {
        const { from, speed, gravity, size, life } = bit
        dummy.position.set(from[0] + speed[0] * t, from[1] + speed[1] * t - (gravity * t * t) / 2, from[2] + speed[2] * t)
        dummy.rotation.set(t * 7 + i, t * 5, i)
        dummy.scale.setScalar(size * Math.min(1, (1 - t / life) * 3))
      }
      dummy.updateMatrix()
      mesh.current.setMatrixAt(i, dummy.matrix)
    }
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[geometry, material, room]} frustumCulled={false} />
}
