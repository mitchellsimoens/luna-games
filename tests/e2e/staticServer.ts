import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, normalize, relative, sep } from 'node:path'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
}

/** Parse a Cloudflare Pages `_headers` file into path -> header lines (only exact paths and `/*`). */
export function parseHeadersFile(text: string): Map<string, Array<[string, string]>> {
  const rules = new Map<string, Array<[string, string]>>()
  let current: Array<[string, string]> | null = null
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue
    if (!/^\s/.test(line)) {
      current = []
      rules.set(line.trim(), current)
      continue
    }
    const at = line.indexOf(':')
    if (current && at > 0) current.push([line.slice(0, at).trim(), line.slice(at + 1).trim()])
  }
  return rules
}

export interface Deployment {
  /** Origin to browse, e.g. http://127.0.0.1:41234 */
  url: string
  /** Start serving `build B` instead of `build A`: what a new deploy does. */
  deployNext(): void
  close(): Promise<void>
}

/** Rewrite the service worker's precache revision for index.html so the new worker re-fetches it. */
function stamp(dir: string, version: string): void {
  const html = join(dir, 'index.html')
  writeFileSync(html, readFileSync(html, 'utf8').replace('<title>', `<meta name="build" content="${version}" /><title>`))
  const sw = join(dir, 'sw.js')
  const source = readFileSync(sw, 'utf8')
  const changed = source.replace(/(\{url:"index\.html",revision:")[^"]*(")/, `$1${version}-rev$2`)
  if (changed === source) throw new Error('could not find the index.html precache entry in sw.js')
  writeFileSync(sw, `${changed}\n// build ${version}\n`)
}

/**
 * Serves two copies of the real production build (`dist/`): "A" now, "B" after deployNext().
 * B differs only by a build marker (in index.html and a byte change in sw.js), the same
 * shape as a real redeploy: a new sw.js whose precache manifest has a changed index.html.
 */
export async function startDeployment(distDir = 'dist', headersFile?: string): Promise<Deployment> {
  const rules = headersFile ? parseHeadersFile(readFileSync(headersFile, 'utf8')) : new Map()
  if (!existsSync(join(distDir, 'sw.js'))) throw new Error('dist/ has no sw.js: run the build first')
  const root = mkdtempSync(join(tmpdir(), 'luna-deploy-'))
  const a = join(root, 'a')
  const b = join(root, 'b')
  cpSync(distDir, a, { recursive: true })
  cpSync(distDir, b, { recursive: true })
  stamp(a, 'A')
  stamp(b, 'B')

  let live = a
  const server: Server = createServer((req, res) => {
    const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0])).replace(/^(\.\.[/\\])+/, '')
    let file = join(live, path)
    if (!existsSync(file) || statSync(file).isDirectory()) file = join(live, 'index.html')
    const reqPath = '/' + relative(live, file).split(sep).join('/')
    for (const key of ['/*', reqPath]) {
      for (const [name, value] of rules.get(key) ?? []) res.setHeader(name, value)
    }
    res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream')
    if (file.endsWith('sw.js')) res.setHeader('Cache-Control', 'no-cache')
    res.end(readFileSync(file))
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('no server address')

  return {
    url: `http://127.0.0.1:${address.port}`,
    deployNext: () => {
      live = b
    },
    close: () =>
      new Promise<void>((resolve) => {
        // The browser keeps sockets alive; close() alone would wait for them.
        server.closeAllConnections()
        server.close(() => {
          rmSync(root, { recursive: true, force: true })
          resolve()
        })
      }),
  }
}
