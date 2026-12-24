import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Color, MeshStandardMaterial, Object3D, type BufferGeometry, type InstancedMesh } from 'three'
import { noise } from './motion'

interface DriftProps {
  geometry: BufferGeometry
  opacity: number
  speed: number
  colors: readonly string[]
  /** Half the width of what is on screen. */
  reach: number
  calm: boolean
  count?: number
}

/** Small things floating by underneath the boards. */
export function Drift({ geometry, opacity, speed, colors, reach, calm, count = 44 }: DriftProps) {
  const mesh = useRef<InstancedMesh>(null)
  const dummy = useMemo(() => new Object3D(), [])
  const material = useMemo(() => new MeshStandardMaterial({ transparent: true, opacity, roughness: 0.2 }), [opacity])
  useEffect(() => () => material.dispose(), [material])
  useEffect(() => {
    for (let i = 0; i < count; i++) mesh.current?.setColorAt(i, new Color(colors[i % colors.length]))
    if (mesh.current?.instanceColor) mesh.current.instanceColor.needsUpdate = true
  }, [colors, count, geometry])
  useFrame(({ clock }) => {
    if (!mesh.current) return
    const now = calm ? 0 : clock.elapsedTime
    const span = reach * 3
    for (let i = 0; i < count; i++) {
      const along = (noise(i, 1) * span + now * speed * (0.5 + noise(i, 2))) % span
      dummy.position.set((noise(i, 3) - 0.5) * 3.4 * reach + Math.sin(now * 0.6 + i) * 0.3, -2.6 - noise(i, 4) * 2, span / 2 - along)
      dummy.rotation.set(now * 0.3 + i, now * 0.2 + i * 2, i)
      dummy.scale.setScalar((0.5 + noise(i, 5) * 1.1) * (1 + Math.sin(now * 2 + i * 3) * 0.12))
      dummy.updateMatrix()
      mesh.current.setMatrixAt(i, dummy.matrix)
    }
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh key={geometry.uuid} ref={mesh} args={[geometry, material, count]} frustumCulled={false} />
}
