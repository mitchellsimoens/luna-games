// @vitest-environment node
import { describeSaves } from '../../../../tests/saves/describeSaves'
import { loadCornerCafe } from './pack'

describeSaves(loadCornerCafe())
