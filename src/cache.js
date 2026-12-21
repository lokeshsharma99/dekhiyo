'use strict';
const DEFAULT_TTL_MS = 6 * 60 * 60 * 1000; // 6h
class TtlCache {
  constructor(ttlMs = DEFAULT_TTL_MS, now = () => Date.now()) {
    this.ttlMs = ttlMs; this.now = now; this.map = new Map();
  }
  get(key) {
    const e = this.map.get(key);
    if (!e) return undefined;
    if (this.now() - e.at > this.ttlMs) { this.map.delete(key); return undefined; }
    return e.value;
  }
  set(key, value) { this.map.set(key, { at: this.now(), value }); return value; }
  clear() { this.map.clear(); }
  get size() { return this.map.size; }
}
module.exports = { TtlCache, DEFAULT_TTL_MS };
