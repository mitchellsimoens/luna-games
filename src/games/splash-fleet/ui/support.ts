/** Without matchMedia (old browsers, jsdom) we play safe and keep still. */
export function prefersReducedMotion(): boolean {
  if (typeof window.matchMedia !== 'function') return true
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

let answer: boolean | undefined

/** Whether three.js can draw here. Asked once: every try uses up a WebGL context. */
export function canDraw3d(): boolean {
  if (answer !== undefined) return answer
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    answer = gl !== null
  } catch {
    answer = false
  }
  return answer
}
