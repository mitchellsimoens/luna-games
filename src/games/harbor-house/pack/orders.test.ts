// @vitest-environment node
import { describeOrders } from '../../../../tests/packs/describeShop'
import { harborHouseInput, samplePlan } from './pack'

describeOrders(harborHouseInput, samplePlan)
