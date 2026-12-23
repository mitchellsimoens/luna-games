// @vitest-environment node
import { describeEarlySection } from '../../../../tests/packs/describeShop'
import { harborHouseInput } from './pack'

// A full hotel turns a few guests away on purpose. Without the section the same buyer loses as many.
describeEarlySection(harborHouseInput, 'restaurant', 0.15)
