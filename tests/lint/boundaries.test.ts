// @vitest-environment node
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

const eslint = new ESLint()

async function problems(file: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: `src/${file}` })
  return result.messages
    .map((m) => m.ruleId ?? 'fatal')
    .filter((r) => r === 'fatal' || r.startsWith('luna/') || r.startsWith('no-restricted'))
}

const BAD: Array<[string, string, string]> = [
  ['a game importing another game', 'games/corner-cafe/x.ts', "import '../harbor-house/pack/pack'"],
  ['a game re-exporting another game', 'games/corner-cafe/x.ts', "export * from '../hide-seek'"],
  ['a game lazily importing another game', 'games/corner-cafe/x.ts', "void import('../hide-seek')"],
  ['a game test importing another game', 'games/corner-cafe/x.test.ts', "import '../harbor-house'"],
  ['a game reaching into the engine', 'games/corner-cafe/x.ts', "import '../../engines/business-sim/core/types'"],
  ['the engine importing a game', 'engines/business-sim/client/x.ts', "import '../../../games/harbor-house'"],
  ['the engine importing the platform', 'engines/business-sim/client/x.ts', "import '../../../platform/storage/kv'"],
  ['core importing systems', 'engines/business-sim/core/x.ts', "import '../systems/sim'"],
  ['systems importing render', 'engines/business-sim/systems/x.ts', "import '../render/view'"],
  ['systems using three', 'engines/business-sim/systems/x.ts', "import 'three'"],
  ['core using React', 'engines/business-sim/core/x.ts', "import 'react'"],
  ['headless exporting the client', 'engines/business-sim/headless.ts', "export * from './client/save'"],
  ['the platform importing a game', 'platform/hub/x.ts', "import '../../games/hide-seek'"],
  ['the platform importing an engine', 'platform/hub/x.ts', "import '../../engines/business-sim'"],
  ['Math.random in the simulation', 'engines/business-sim/core/x.ts', 'export const a = Math.random()'],
  ['Date in the simulation', 'engines/business-sim/systems/x.ts', 'export const a = Date.now()'],
  ['the platform globbing games', 'platform/hub/x.ts', "import.meta.glob('../../games/*/index.ts')"],
  ['a game globbing from the root', 'games/corner-cafe/x.ts', "import.meta.glob(['/src/games/harbor-house/*.ts'])"],
  ['a way round the Math.random ban', 'engines/business-sim/systems/x.ts', 'export const a = globalThis.Math.random()'],
  ['crypto in the simulation', 'engines/business-sim/core/x.ts', 'export const a = crypto.randomUUID()'],
  ['window in the simulation', 'engines/business-sim/content/x.ts', 'export const a = window.innerWidth'],
]

const GOOD: Array<[string, string, string]> = [
  ['a game using the engine index', 'games/corner-cafe/x.ts', "import '../../engines/business-sim'"],
  ['a game using the headless engine', 'games/corner-cafe/pack/x.ts', "import '../../../engines/business-sim/headless'"],
  ['a game using the platform', 'games/corner-cafe/x.ts', "import '../../platform/games/types'"],
  ['a game importing itself', 'games/corner-cafe/pack/x.ts', "import '../scene/props'"],
  ['the registry importing games', 'platform/games/registry.ts', "import '../../games/hide-seek'"],
  ['systems importing core', 'engines/business-sim/systems/x.ts', "import '../core/types'"],
  ['render using three', 'engines/business-sim/render/x.ts', "import 'three'"],
]

describe('code boundaries', () => {
  it.each(BAD)('rejects %s', async (_name, file, code) => {
    expect(await problems(file, code)).toHaveLength(1)
  })
  it.each(GOOD)('allows %s', async (_name, file, code) => {
    expect(await problems(file, code)).toEqual([])
  })
})
