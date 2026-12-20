import type { ZodType } from 'zod'

export type KvFailure = 'unavailable' | 'quota' | 'corrupt'
export type KvResult<T> = { ok: true; value: T } | { ok: false; reason: KvFailure }
export type Migrations = Record<number, (old: unknown) => unknown>

export const PROFILES_KEY = 'luna.v1.profiles'
const GAME_PREFIX = 'luna.v1.game.'
export const gameSaveKey = (gameId: string, profileId: string) =>
  `${GAME_PREFIX}${gameId}.${profileId}`
export const gameSaveKeyPrefix = GAME_PREFIX

// ---- storage health ------------------------------------------------------

type StatusListener = (ok: boolean) => void
const listeners = new Set<StatusListener>()
let healthy = true

function setHealthy(next: boolean): void {
  if (next === healthy) return
  healthy = next
  listeners.forEach((fn) => fn(next))
}

export const storageStatus = {
  subscribe(fn: StatusListener): () => void {
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  },
}

// Raw values whose write failed: play continues in memory for this session.
const memory = new Map<string, string>()

/** Test helper: forget in-memory fallback values and reset health. */
export function resetStorageStateForTests(): void {
  memory.clear()
  healthy = true
}

// ---- raw access (the only place localStorage is touched) ------------------

function rawGet(key: string): string | null {
  const mem = memory.get(key)
  if (mem !== undefined) return mem
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function failureReason(err: unknown): KvFailure {
  const name = err instanceof Error || err instanceof DOMException ? err.name : ''
  return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED'
    ? 'quota'
    : 'unavailable'
}

function rawSet(key: string, text: string): KvResult<void> {
  try {
    localStorage.setItem(key, text)
    memory.delete(key)
    setHealthy(true)
    return { ok: true, value: undefined }
  } catch (err) {
    memory.set(key, text)
    setHealthy(false)
    return { ok: false, reason: failureReason(err) }
  }
}

export function removeKey(key: string): void {
  memory.delete(key)
  try {
    localStorage.removeItem(key)
  } catch {
    // storage unavailable: nothing persisted to remove
  }
}

export function listKeys(): string[] {
  const keys = new Set(memory.keys())
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k !== null) keys.add(k)
    }
  } catch {
    // storage unavailable: memory keys only
  }
  return [...keys]
}

// ---- versioned envelope ---------------------------------------------------

function backupCorrupt(key: string, text: string): void {
  removeKey(key)
  rawSet(`${key}.corrupt-${Date.now()}`, text)
}

function parseEnvelope(text: string): { version: number; data: unknown } | null {
  try {
    const parsed: unknown = JSON.parse(text)
    if (typeof parsed !== 'object' || parsed === null) return null
    const { schemaVersion, data } = parsed as Record<string, unknown>
    if (typeof schemaVersion !== 'number' || !Number.isInteger(schemaVersion)) return null
    return { version: schemaVersion, data }
  } catch {
    return null
  }
}

function migrate(
  data: unknown,
  from: number,
  to: number,
  migrations: Migrations,
): unknown {
  let current = data
  for (let v = from; v < to; v++) {
    const step = migrations[v]
    if (!step) throw new Error(`no migration from v${v}`)
    current = step(current)
  }
  return current
}

export function readVersioned<T>(
  key: string,
  schema: ZodType<T>,
  version: number,
  migrations: Migrations = {},
): T | null {
  const text = rawGet(key)
  if (text === null) return null

  const envelope = parseEnvelope(text)
  if (!envelope || envelope.version > version) {
    backupCorrupt(key, text)
    return null
  }

  try {
    const migrated = migrate(envelope.data, envelope.version, version, migrations)
    const result = schema.safeParse(migrated)
    if (!result.success) {
      backupCorrupt(key, text)
      return null
    }
    if (envelope.version < version) writeVersioned(key, version, result.data)
    return result.data
  } catch {
    backupCorrupt(key, text)
    return null
  }
}

export function writeVersioned<T>(key: string, version: number, data: T): KvResult<void> {
  return rawSet(key, JSON.stringify({ schemaVersion: version, data }))
}
