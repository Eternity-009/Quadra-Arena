/**
 * QUADRA ARENA — Offline-First Storage Layer
 * Primary: IndexedDB ('quadra_arena_db').
 * Automatic Fallback: localStorage (wrapped in try/catch for restricted iframes) -> in-memory Map.
 */

const DB_NAME = 'quadra_arena_db';
const DB_VERSION = 1;
const STORE_NAME = 'kv_store';
const LS_PREFIX = 'qa_v1_';

class StorageEngine {
  constructor() {
    this.db = null;
    this.memoryFallback = new Map();
    this.backend = 'memory';
    this._readyPromise = null;
  }

  async init() {
    if (this._readyPromise) return this._readyPromise;
    this._readyPromise = this._openIndexedDB();
    return this._readyPromise;
  }

  _openIndexedDB() {
    return new Promise((resolve) => {
      if (typeof indexedDB === 'undefined') {
        this.backend = this._canUseLocalStorage() ? 'localStorage' : 'memory';
        resolve(this.backend);
        return;
      }
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        req.onsuccess = (e) => {
          this.db = e.target.result;
          this.db.onversionchange = () => {
            try { this.db.close(); } catch {}
            this.db = null;
            this._readyPromise = null;
          };
          this.backend = 'indexedDB';
          resolve('indexedDB');
        };
        req.onblocked = () => {
          this.backend = this._canUseLocalStorage() ? 'localStorage' : 'memory';
          resolve(this.backend);
        };
        req.onerror = () => {
          this.backend = this._canUseLocalStorage() ? 'localStorage' : 'memory';
          resolve(this.backend);
        };
      } catch {
        this.backend = this._canUseLocalStorage() ? 'localStorage' : 'memory';
        resolve(this.backend);
      }
    });
  }

  _canUseLocalStorage() {
    try {
      if (typeof localStorage === 'undefined') return false;
      const k = '__qa_test__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch {
      return false;
    }
  }

  async get(key, defaultValue = null) {
    await this.init();
    if (this.backend === 'indexedDB' && this.db) {
      return new Promise((resolve) => {
        try {
          const tx = this.db.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const req = store.get(key);
          req.onsuccess = () => resolve(req.result !== undefined ? req.result : defaultValue);
          req.onerror = () => resolve(this._getFallback(key, defaultValue));
        } catch {
          resolve(this._getFallback(key, defaultValue));
        }
      });
    }
    return this._getFallback(key, defaultValue);
  }

  async set(key, value) {
    await this.init();
    this.memoryFallback.set(key, value);
    try {
      if (this._canUseLocalStorage()) {
        localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
      }
    } catch {
      // Ignore quota / sandbox errors
    }

    if (this.backend === 'indexedDB' && this.db) {
      return new Promise((resolve) => {
        try {
          const tx = this.db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          store.put(value, key);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch {
          resolve(false);
        }
      });
    }
    return true;
  }

  async remove(key) {
    await this.init();
    this.memoryFallback.delete(key);
    try {
      if (this._canUseLocalStorage()) {
        localStorage.removeItem(LS_PREFIX + key);
      }
    } catch {}

    if (this.backend === 'indexedDB' && this.db) {
      return new Promise((resolve) => {
        try {
          const tx = this.db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).delete(key);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch {
          resolve(false);
        }
      });
    }
    return true;
  }

  async clearAll() {
    await this.init();
    this.memoryFallback.clear();
    try {
      if (this._canUseLocalStorage()) {
        const EXTRA_KEYS = ['quadra_math_adaptive_v1', 'quadra_lexi_adaptive_v1', 'qa_active_online_room'];
        Object.keys(localStorage)
          .filter((k) => k.startsWith(LS_PREFIX) || EXTRA_KEYS.includes(k))
          .forEach((k) => localStorage.removeItem(k));
      }
    } catch {}

    if (this.backend === 'indexedDB' && this.db) {
      return new Promise((resolve) => {
        try {
          const tx = this.db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).clear();
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch {
          resolve(false);
        }
      });
    }
    return true;
  }

  _getFallback(key, defaultValue) {
    if (this.memoryFallback.has(key)) return this.memoryFallback.get(key);
    try {
      if (this._canUseLocalStorage()) {
        const raw = localStorage.getItem(LS_PREFIX + key);
        if (raw !== null) return JSON.parse(raw);
      }
    } catch {}
    return defaultValue;
  }
}

export const storage = new StorageEngine();
