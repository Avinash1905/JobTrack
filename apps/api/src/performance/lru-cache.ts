export interface CacheEntryOptions {
  ttlMs?: number;
  tags?: readonly string[];
}

export interface CacheStats {
  size: number;
  maxEntries: number;
  hits: number;
  misses: number;
  evictions: number;
  hitRate: number;
}

interface StoredCacheItem<T> {
  value: T;
  expiresAtMs: number;
  tags: string[];
}

export class TaggedLruCache<T = unknown> {
  private readonly maxEntries: number;
  private readonly defaultTtlMs: number;
  private readonly entries = new Map<string, StoredCacheItem<T>>();
  private readonly tagIndex = new Map<string, Set<string>>();
  private readonly inflight = new Map<string, Promise<T>>();

  private hits = 0;
  private misses = 0;
  private evictions = 0;

  constructor(maxEntries = 1000, defaultTtlMs = 60_000) {
    this.maxEntries = Math.max(10, maxEntries);
    this.defaultTtlMs = Math.max(100, defaultTtlMs);
  }

  private removeKeyFromTags(key: string, tags: readonly string[]): void {
    for (const tag of tags) {
      const set = this.tagIndex.get(tag);
      if (set) {
        set.delete(key);
        if (set.size === 0) {
          this.tagIndex.delete(tag);
        }
      }
    }
  }

  get(key: string, nowMs = Date.now()): T | undefined {
    const item = this.entries.get(key);
    if (!item) {
      this.misses += 1;
      return undefined;
    }

    if (item.expiresAtMs <= nowMs) {
      this.delete(key);
      this.misses += 1;
      return undefined;
    }

    // Refresh recency in Map iteration order
    this.entries.delete(key);
    this.entries.set(key, item);
    this.hits += 1;
    return item.value;
  }

  set(key: string, value: T, options: CacheEntryOptions = {}, nowMs = Date.now()): void {
    if (this.entries.has(key)) {
      const prev = this.entries.get(key)!;
      this.removeKeyFromTags(key, prev.tags);
      this.entries.delete(key);
    } else if (this.entries.size >= this.maxEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey !== undefined) {
        this.delete(oldestKey);
        this.evictions += 1;
      }
    }

    const tags = Array.from(new Set(options.tags ?? []));
    const ttlMs = Math.max(50, options.ttlMs ?? this.defaultTtlMs);
    this.entries.set(key, {
      value,
      expiresAtMs: nowMs + ttlMs,
      tags,
    });

    for (const tag of tags) {
      let set = this.tagIndex.get(tag);
      if (!set) {
        set = new Set();
        this.tagIndex.set(tag, set);
      }
      set.add(key);
    }
  }

  async getOrCompute<TResult extends T>(
    key: string,
    loader: () => Promise<TResult>,
    options: CacheEntryOptions = {},
  ): Promise<TResult> {
    const cached = this.get(key);
    if (cached !== undefined) {
      return cached as TResult;
    }

    const pending = this.inflight.get(key);
    if (pending) {
      return pending as Promise<TResult>;
    }

    const promise = loader()
      .then((result) => {
        this.set(key, result, options);
        return result;
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, promise);
    return promise;
  }

  delete(key: string): boolean {
    const existing = this.entries.get(key);
    if (!existing) return false;
    this.removeKeyFromTags(key, existing.tags);
    return this.entries.delete(key);
  }

  invalidateTag(tag: string): number {
    const keys = this.tagIndex.get(tag);
    if (!keys) return 0;
    const targets = Array.from(keys);
    for (const key of targets) {
      this.delete(key);
    }
    return targets.length;
  }

  pruneExpired(nowMs = Date.now()): number {
    let removed = 0;
    for (const [key, item] of Array.from(this.entries.entries())) {
      if (item.expiresAtMs <= nowMs) {
        this.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  clear(): void {
    this.entries.clear();
    this.tagIndex.clear();
    this.inflight.clear();
  }

  getStats(): CacheStats {
    const total = this.hits + this.misses;
    return {
      size: this.entries.size,
      maxEntries: this.maxEntries,
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      hitRate: total > 0 ? Number((this.hits / total).toFixed(4)) : 0,
    };
  }
}
