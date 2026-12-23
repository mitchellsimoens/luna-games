// @vitest-environment node
import { describeEarlySection } from '../../../../tests/packs/describeShop'
import { cornerCafeInput } from './pack'

// A much bigger crowd: some leave until there are second helpers, and more go home happy all the same.
describeEarlySection(cornerCafeInput, 'dining', 0.1)
