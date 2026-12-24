import { useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'

/**
 * Calls back when a finger is gone, whatever took it: lifted, or cancelled by the system. For
 * letting go of what it dragged. react-three-fiber's own onPointerOut cannot tell: it stays silent
 * for a finger cancelled before it moved, and names the wrong finger when another one lifts.
 * After a normal lift this comes last, once onPointerUp has run.
 */
export function usePointerLost(onLost: (pointerId: number) => void): void {
  const canvas = useThree((s) => s.gl.domElement)
  const latest = useRef(onLost)
  useEffect(() => {
    latest.current = onLost
  })
  useEffect(() => {
    const lost = (e: PointerEvent) => latest.current(e.pointerId)
    canvas.addEventListener('pointercancel', lost)
    canvas.addEventListener('lostpointercapture', lost)
    return () => {
      canvas.removeEventListener('pointercancel', lost)
      canvas.removeEventListener('lostpointercapture', lost)
    }
  }, [canvas])
}
