// @vitest-environment node
import { describeSaves } from '../../../../tests/saves/describeSaves'
import { loadHarborHouse } from './pack'

describeSaves(loadHarborHouse())
