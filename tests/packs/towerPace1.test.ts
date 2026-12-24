// @vitest-environment node
import { describeTowerPace } from './towerPaceSpec'

// Nobody rings here. Over 16 games it is 5.3% lost working against 10.2% standing still, and this plays only four.
describeTowerPace(1, { atLeast: 4 })
