import { PriorityQueue } from '.'
import { Context, SerializedContext } from '../../core/context'
import { isBrowser } from '../../core/environment'

let loc:
  | Storage
  | { getItem: () => void; setItem: () => void; removeItem: () => void } = {
  getItem() {},
  setItem() {},
  removeItem() {},
}

try {
  loc = isBrowser() && window.localStorage ? window.localStorage : loc
} catch (err) {
  console.warn('Unable to access localStorage', err)
}

function safeSetItem(key: string, value: string): boolean {
  try {
    loc.setItem(key, value)
    return true
  } catch (err) {
    // e.g. QuotaExceededError (full storage, Safari private mode, etc.)
    console.warn(`Unable to write to localStorage key "${key}"`, err)
    return false
  }
}

function persisted(key: string): Context[] {
  const items = loc.getItem(key)
  return (items ? JSON.parse(items) : []).map(
    (p: SerializedContext) => new Context(p.event, p.id)
  )
}

/**
 * Max number of items persisted per queue. Queues for destinations that never
 * become ready (e.g. blocked by an ad blocker) are never flushed, and would
 * otherwise grow across page loads until they exhaust the localStorage quota.
 */
export const MAX_PERSISTED_ITEMS = 500

function persistItems(key: string, items: Context[]): string[] {
  const existing = persisted(key)
  // newest last, so that the oldest items are dropped first
  const all = [...existing, ...items]

  const merged = all.reduce((acc, item) => {
    return {
      ...acc,
      [item.id]: item,
    }
  }, {} as Record<string, Context>)

  const kept = Object.values(merged).slice(-MAX_PERSISTED_ITEMS)
  safeSetItem(key, JSON.stringify(kept))
  return kept.map((item) => item.id)
}

function seen(key: string): Record<string, number> {
  const stored = loc.getItem(key)
  return stored ? JSON.parse(stored) : {}
}

function persistSeen(
  key: string,
  memory: Record<string, number>,
  keepIds: string[]
): void {
  const stored = seen(key)
  const all = { ...stored, ...memory }

  // only keep attempt counts for items that are still persisted
  const pruned = keepIds.reduce((acc, id) => {
    if (id in all) acc[id] = all[id]
    return acc
  }, {} as Record<string, number>)

  safeSetItem(key, JSON.stringify(pruned))
}

function remove(key: string): void {
  loc.removeItem(key)
}

const now = (): number => new Date().getTime()

function mutex(key: string, onUnlock: Function, attempt = 0): void {
  const lockTimeout = 50
  const lockKey = `persisted-queue:v1:${key}:lock`

  const expired = (lock: number): boolean => new Date().getTime() > lock
  const rawLock = loc.getItem(lockKey)
  const lock = rawLock ? (JSON.parse(rawLock) as number) : null

  const allowed = lock === null || expired(lock)
  if (allowed) {
    safeSetItem(lockKey, JSON.stringify(now() + lockTimeout))
    try {
      onUnlock()
    } finally {
      loc.removeItem(lockKey)
    }
    return
  }

  if (!allowed && attempt < 3) {
    setTimeout(() => {
      mutex(key, onUnlock, attempt + 1)
    }, lockTimeout)
  } else {
    console.error('Unable to retrieve lock')
  }
}

export class PersistedPriorityQueue extends PriorityQueue<Context> {
  constructor(maxAttempts: number, key: string) {
    super(maxAttempts, [])

    const itemsKey = `persisted-queue:v1:${key}:items`
    const seenKey = `persisted-queue:v1:${key}:seen`

    let saved: Context[] = []
    let lastSeen: Record<string, number> = {}

    mutex(key, () => {
      try {
        saved = persisted(itemsKey)
        lastSeen = seen(seenKey)
        remove(itemsKey)
        remove(seenKey)

        this.queue = [...saved, ...this.queue]
        this.seen = { ...lastSeen, ...this.seen }
      } catch (err) {
        console.error(err)
      }
    })

    window.addEventListener('pagehide', () => {
      // we deliberately want to use the less powerful 'pagehide' API to only persist on events where the analytics instance gets destroyed, and not on tab away.
      if (this.todo > 0) {
        const items = [...this.queue, ...this.future]
        try {
          mutex(key, () => {
            const keptIds = persistItems(itemsKey, items)
            persistSeen(seenKey, this.seen, keptIds)
          })
        } catch (err) {
          console.error(err)
        }
      }
    })
  }
}
