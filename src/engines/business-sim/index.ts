/** Engine API for games: everything headless, plus the playable screen and prop building blocks. */
export * from './headless'
export { BusinessGame, type BusinessGameProps } from './client/BusinessGame'
export type { CloseUpProps, CloseUps } from './client/closeUp'
export type { SaveStore } from './client/saveSession'
export type { Look, PropBuilder, PropModel, SceneKit, VehicleLook } from './render/kit'
export { ball, box, cylinder, fuse, fuseParts } from './render/shapes'
