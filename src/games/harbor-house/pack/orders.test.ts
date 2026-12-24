// @vitest-environment node
import { describeOrders } from '../../../../tests/packs/describeShop'
import { groundInput, samplePlan } from './pack'

describeOrders(groundInput, samplePlan)
