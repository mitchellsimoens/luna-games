import { Vector3 } from 'three'

/** Where the camera sits, seen from the point it looks at. */
export const CAMERA_OFFSET = new Vector3(0, 15, 13)
/** Looking down at an angle squeezes the ground from front to back by this much. */
export const SQUEEZE = CAMERA_OFFSET.y / CAMERA_OFFSET.length()
