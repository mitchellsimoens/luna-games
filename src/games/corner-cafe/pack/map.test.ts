// @vitest-environment node
import { describe } from 'vitest'
import { describeSections } from '../../../../tests/packs/describeSections'
import { loadCornerCafe } from './pack'

describe('the café map', () => describeSections(loadCornerCafe()))
