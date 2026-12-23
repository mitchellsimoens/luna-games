// @vitest-environment node
import { describeOrders } from '../../../../tests/packs/describeShop'
import { cornerCafeInput, samplePlan } from './pack'

describeOrders(cornerCafeInput, samplePlan)
