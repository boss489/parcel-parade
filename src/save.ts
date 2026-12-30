import { fresh, isProgress, type Progress } from './progress.ts'

const keys = ['parcel-parade:save', 'parcel-parade:backup']
type SaveIssue = 'conflict' | 'damaged' | 'unavailable'
type Status = 'new' | 'ok' | 'recovered' | 'damaged' | 'unavailable'
type Snapshot = { progress: Progress; revision: number; raw: string; key: string }
const baseline = new WeakMap<Progress, string>()
const issues = new WeakMap<Progress, SaveIssue>()

// Detect accidental corruption. Local data is not proof of a real transaction.
function checksum(s: string) {
  let value = 2166136261
  for (let i = 0; i < s.length; i++) value = Math.imul(value ^ s.charCodeAt(i), 16777619)
  return value >>> 0
}

function encode(progress: Progress, revision: number) {
  const data = { revision, progress }
  return JSON.stringify({ ...data, checksum: checksum(JSON.stringify(data)) })
}

function inspect(storage: Storage) {
  const copies: Snapshot[] = []
  let present = false
  let newerVersion = false
  for (const key of keys) {
    const raw = storage.getItem(key)
    if (raw === null) continue
    present = true
    try {
      const { progress, revision } = JSON.parse(raw)
      if (progress?.version > 1) newerVersion = true
      if (
        Number.isSafeInteger(revision) &&
        revision > 0 &&
        isProgress(progress) &&
        raw === encode(progress, revision)
      ) {
        copies.push({ progress, revision, raw, key })
      }
    } catch {
      // Parse each copy independently.
    }
  }
  copies.sort((a, b) => b.revision - a.revision)
  const current: Snapshot | undefined = copies[0]
  const ambiguous =
    copies.length === 2 && copies[0].revision === copies[1].revision && copies[0].raw !== copies[1].raw
  const status: Status = !present
    ? 'new'
    : !current || newerVersion || ambiguous
      ? 'damaged'
      : current.raw === copies[1]?.raw
        ? 'ok'
        : 'recovered'
  return { current, status }
}

export function load(storage?: Storage): { progress: Progress; status: Status } {
  try {
    const { current, status } = inspect(storage ?? localStorage)
    if (current && status !== 'damaged') {
      baseline.set(current.progress, current.raw)
      return { progress: current.progress, status }
    }
    return { progress: fresh(), status }
  } catch {
    return { progress: fresh(), status: 'unavailable' }
  }
}

export function saveIssue(p: Progress): SaveIssue | null {
  return issues.get(p) ?? null
}

export function save(p: Progress, storage?: Storage): boolean {
  const fail = (reason: SaveIssue) => {
    issues.set(p, reason)
    return false
  }
  try {
    const db = storage ?? localStorage
    const { current, status } = inspect(db)
    if (status === 'damaged' || !isProgress(p)) return fail('damaged')
    if (current?.raw !== baseline.get(p)) return fail('conflict')
    const raw = encode(p, (current?.revision ?? 0) + 1)
    // Update the older or damaged copy first. Each setItem is atomic, so even a
    // quota failure between writes leaves the latest committed state readable.
    const first = current?.key === keys[0] ? 1 : 0
    db.setItem(keys[first], raw)
    baseline.set(p, raw)
    db.setItem(keys[1 - first], raw)
    issues.delete(p)
    return true
  } catch {
    return fail('unavailable')
  }
}

export function reset(storage?: Storage): boolean {
  try {
    const db = storage ?? localStorage
    const { current } = inspect(db)
    const first = current?.key === keys[0] ? 1 : 0
    db.removeItem(keys[first])
    db.removeItem(keys[1 - first])
    return true
  } catch {
    return false
  }
}
