import path from 'node:path'

const ENGINE = 'engines/business-sim'
const PURE_LAYERS = ['core', 'content', 'systems']
/** Inside the engine: which layers each layer may import. */
const ENGINE_LAYERS = {
  core: ['core'],
  content: ['core', 'content'],
  systems: ['core', 'content', 'systems'],
  render: ['core', 'content', 'render'],
  client: ['core', 'content', 'systems', 'render', 'client'],
}
const ENGINE_PUBLIC = ['index', 'headless']

/** Describes a path relative to src/: { area, name, layer }. */
export function classify(rel) {
  const parts = rel.split('/')
  const [area, name] = parts
  if (area !== 'games' && area !== 'engines' && area !== 'platform') return { area: 'app' }
  const third = parts[2] ?? 'index'
  const layer = parts.length > 3 || third in ENGINE_LAYERS ? third : third.replace(/\.\w+$/, '')
  return { area, name, layer }
}

/** Why `from` may not import `to` (both relative to src/), or null when it may. */
export function violation(from, to) {
  const a = classify(from)
  const b = classify(to)
  const isTest = /\.test\.tsx?$/.test(from)

  if (a.area === 'games') {
    if (b.area === 'games' && b.name !== a.name) return `Game "${a.name}" must not import game "${b.name}".`
    if (b.area === 'engines' && !ENGINE_PUBLIC.includes(b.layer))
      return "Games may only import an engine's index.ts or headless.ts."
    return null
  }
  if (a.area === 'platform') {
    if (b.area === 'engines') return 'The platform must not import engines.'
    if (b.area === 'games' && !isTest && !/^platform\/games\/registry\.ts$/.test(from))
      return 'Only platform/games/registry.ts may import games.'
    return null
  }
  if (a.area === 'engines') {
    if (b.area !== 'engines' || b.name !== a.name) return 'An engine must not import the platform, games or other engines.'
    if (isTest) return null
    const allowed = ENGINE_LAYERS[a.layer]
    if (allowed && !allowed.includes(b.layer)) return `Engine layer "${a.layer}" must not import "${b.layer}".`
    if (a.layer === 'headless' && !PURE_LAYERS.includes(b.layer)) return 'headless.ts may only export pure layers.'
  }
  return null
}

/** Why `from` may not import the npm package `name`, or null. */
export function packageViolation(from, name) {
  const a = classify(from)
  if (a.area !== 'engines' || /\.test\.tsx?$/.test(from)) return null
  const isThree = /^(three|@react-three)(\/|$)/.test(name)
  const isReact = /^react(-dom)?(\/|$)/.test(name)
  if ((PURE_LAYERS.includes(a.layer) || a.layer === 'headless') && name !== 'zod')
    return `Engine layer "${a.layer}" may only use zod.`
  if (a.layer === 'render' && isReact) return 'Engine rendering must not use React.'
  if (a.layer === 'client' && isThree) return 'Only engine rendering may use three.js.'
  return null
}

export const boundaries = {
  meta: { type: 'problem', schema: [], messages: { bad: '{{why}}' } },
  create(context) {
    const src = path.join(context.cwd, 'src')
    const from = path.relative(src, context.filename).split(path.sep).join('/')
    if (from.startsWith('..')) return {}
    const check = (source) => {
      if (!source || typeof source.value !== 'string') return
      const spec = source.value
      // A leading slash means the project root to Vite.
      const base = spec.startsWith('/') ? context.cwd : path.dirname(context.filename)
      const why = /^[./]/.test(spec)
        ? violation(from, path.relative(src, path.resolve(base, spec.replace(/^\//, ''))).split(path.sep).join('/'))
        : packageViolation(from, spec)
      if (why) context.report({ node: source, messageId: 'bad', data: { why } })
    }
    return {
      // import.meta.glob('../../games/*') is an import too.
      CallExpression(n) {
        const { callee } = n
        if (callee.type !== 'MemberExpression' || callee.object.type !== 'MetaProperty' || callee.property.name !== 'glob') return
        const [first] = n.arguments
        for (const pattern of first?.type === 'ArrayExpression' ? first.elements : [first]) check(pattern)
      },
      ImportDeclaration: (n) => check(n.source),
      ImportExpression: (n) => check(n.source),
      ExportNamedDeclaration: (n) => check(n.source),
      ExportAllDeclaration: (n) => check(n.source),
      TSImportType: (n) => check(n.source ?? n.argument?.literal),
    }
  },
}
