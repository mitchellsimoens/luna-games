import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { Mesh, PerspectiveCamera } from 'three'
import { cameraPosition, FOV, TILT, type Camera } from './camera'
import { towards } from './motion'
import './canvas.css'

/** The part of the screen between the bars, in pixels. */
export interface Opening {
  left: number
  top: number
  width: number
  height: number
}

/** Glides to the view that fits everything in the opening. The picture itself carries on behind the bars. */
export function CameraRig({ goal, opening, calm, tilt = TILT }: { goal: Camera; opening: Opening; calm: boolean; tilt?: number }) {
  const now = useRef<Camera | null>(null)
  useFrame(({ camera, size }, dt) => {
    if (camera instanceof PerspectiveCamera) {
      camera.aspect = opening.width / opening.height
      camera.setViewOffset(opening.width, opening.height, -opening.left, -opening.top, size.width, size.height)
    }
    const at = now.current ?? goal
    now.current = {
      x: towards(at.x, goal.x, 4, dt, calm),
      z: towards(at.z, goal.z, 4, dt, calm),
      distance: towards(at.distance, goal.distance, 4, dt, calm),
    }
    camera.position.set(...cameraPosition(now.current, tilt))
    // Away from the player is up on screen, also for a camera straight above or a little past it.
    camera.up.set(0, 0, -1)
    camera.lookAt(now.current.x, 0, now.current.z)
  })
  return null
}

/**
 * Shapes and materials are shared by every round of a game. Letting go of them when a picture
 * closes frees its copies on the graphics card; the next picture uploads them again.
 */
export function useReleaseGraphics(): void {
  const scene = useThree((s) => s.scene)
  useLayoutEffect(
    () => () =>
      scene.traverse((o) => {
        if (!(o instanceof Mesh)) return
        o.geometry.dispose()
        for (const m of [o.material].flat()) m.dispose()
      }),
    [scene],
  )
}

/** Follows the size and place of the space left between the bars. */
function useOpening(): [Ref<HTMLDivElement>, Opening | null] {
  const box = useRef<HTMLDivElement>(null)
  const [opening, setOpening] = useState<Opening | null>(null)
  useEffect(() => {
    const element = box.current
    if (!element) return
    const measure = () => {
      const { left, top, width, height } = element.getBoundingClientRect()
      if (width > 0 && height > 0) setOpening({ left, top, width, height })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [box, opening]
}

/** A full-screen 3D picture whose subject sits in the space its parent leaves free. */
export function GameCanvas({ calm, children }: { calm: boolean; children(opening: Opening): ReactNode }) {
  const [box, opening] = useOpening()
  return (
    <div ref={box} className="game-opening">
      {opening && (
        <Canvas
          className="game-canvas"
          aria-hidden="true"
          flat
          shadows="percentage"
          dpr={[1, 2]}
          frameloop={calm ? 'demand' : 'always'}
          camera={{ manual: true, fov: FOV, near: 1, far: 300, position: [0, 20, 10] }}
          gl={{ alpha: true, antialias: true }}
        >
          {children(opening)}
        </Canvas>
      )}
    </div>
  )
}
