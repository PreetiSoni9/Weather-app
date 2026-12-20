/**
 * Small in-memory TTL cache with a stale window.
 *
 * Fresh entries are served directly. Expired entries are kept for `staleTtlMs`
 * so that, if the upstream provider fails, the API can fall back to the last
 * known-good response and mark it `stale: true` rather than failing the user.
 */
export class TtlCache {
  #store = new Map();
  #order = [];

  constructor({ ttlMs = 10 * 60 * 1000, staleTtlMs = 24 * 60 * 60 * 1000, maxEntries = 500, now = () => Date.now() } = {}) {
    this.ttlMs = ttlMs;
    this.staleTtlMs = staleTtlMs;
    this.maxEntries = maxEntries;
    this.now = now;
  }

  get size() {
    return this.#store.size;
  }

  /** Returns the fresh value for `key`, or undefined when missing/expired. */
  get(key) {
    const entry = this.#store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt > this.now()) return entry.value;
    return undefined;
  }

  /** Returns the last value for `key` even if expired, within the stale window. */
  getStale(key) {
    const entry = this.#store.get(key);
    if (!entry) return undefined;
    if (entry.dropAt > this.now()) return entry.value;
    this.#store.delete(key);
    return undefined;
  }

  set(key, value) {
    const t = this.now();
    if (!this.#store.has(key)) this.#order.push(key);
    this.#store.set(key, { value, expiresAt: t + this.ttlMs, dropAt: t + this.staleTtlMs });
    this.#prune();
  }

  delete(key) {
    this.#store.delete(key);
  }

  clear() {
    this.#store.clear();
    this.#order.length = 0;
  }

  #prune() {
    const t = this.now();
    // Drop entries past the stale window.
    for (const [key, entry] of this.#store) {
      if (entry.dropAt <= t) this.#store.delete(key);
    }
    // Enforce the size cap by evicting the oldest entries first.
    while (this.#store.size > this.maxEntries) {
      const oldest = this.#order.shift();
      if (oldest === undefined) break;
      this.#store.delete(oldest);
    }
    // Keep the insertion order list from growing unbounded.
    if (this.#order.length > this.maxEntries * 4) {
      this.#order = [...this.#store.keys()];
    }
  }
}
