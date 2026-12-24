// @vitest-environment node
import { describeTowerPace } from './towerPaceSpec'

// With 62 rooms, guests cannot walk up to the one desk fast enough to fill them all.
describeTowerPace(10, { fullness: 60 })
