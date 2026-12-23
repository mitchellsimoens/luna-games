// @vitest-environment node
import { describeEarlySection } from '../../../../tests/packs/describeShop'
import { cornerCafeInput } from './pack'

// The café is busier now: even without the drive-thru this player loses about 5 in 100.
describeEarlySection(cornerCafeInput, 'driveThru', 0.1)
