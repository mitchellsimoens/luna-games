// @vitest-environment node
import { describeEarlySection } from '../../../../tests/packs/describeShop'
import { groundInput } from './pack'

// A full hotel turns a few guests away on purpose. Without the section the same buyer loses as many.
describeEarlySection(groundInput, 'restaurant', 0.1)
