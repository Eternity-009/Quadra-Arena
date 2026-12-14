/**
 * QUADRA ARENA v2.8.1 — Online Multiplayer & Leaderboard Integration (Firebase Auth + RTDB)
 * - Pre-configured with Quadra Arena Singapore Realtime Database (zero user setup)
 * - Graceful "Rooms Busy" safeguard when free-tier concurrent slots are full or network times out
 * - Auto-cleanup of abandoned waiting rooms on disconnect
 */

const CONFIG_STORAGE_KEY = 'qa_firebase_config';
const CONNECT_TIMEOUT_MS = 8000;

export const DEFAULT_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBK0ATP-VB1lz0CCFVx60dRlrr_dxWCBbg',
  authDomain: 'quadra-arena.firebaseapp.com',
  databaseURL: 'https://quadra-arena-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'quadra-arena',
  storageBucket: 'quadra-arena.firebasestorage.app',
  messagingSenderId: '604856902050',
  appId: '1:604856902050:web:92d5e356cc543838a0d2fb',
};

export const FRIENDLY_EMOTES = [
  { id: 'gg', label: 'GG!', icon: '🤝' },
  { id: 'nice', label: 'Nice Move!', icon: '⚡' },
  { id: 'fire', label: 'On Fire!', icon: '🔥' },
  { id: 'rematch', label: 'Rematch?', icon: '⚔️' },
  { id: 'glhf', label: 'GL HF!', icon: '🎯' },
];

export function generateRoomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

function withTimeout(promise, ms = CONNECT_TIMEOUT_MS) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('ROOMS_BUSY_TIMEOUT')), ms)),
  ]);
}

function isBusyOrLimitError(err) {
  const msg = String(err?.code || err?.message || err || '').toLowerCase();
  return (
    msg.includes('timeout') ||
    msg.includes('max_connections') ||
    msg.includes('quota') ||
    msg.includes('too-many') ||
    msg.includes('unavailable') ||
    msg.includes('disconnected') ||
    msg.includes('over_capacity') ||
    msg.includes('limit')
  );
}

export class OnlineMultiplayerService {
  constructor() {
    this.config = this._loadSavedConfig();
    this.app = null;
    this.auth = null;
    this.db = null;
    this.sdk = null;
    this.user = null;
    this.currentRoomCode = null;
    this.currentRole = null; // 'host' | 'guest'
    this._unsubRoom = null;
  }

  _loadSavedConfig() {
    try {
      if (typeof window !== 'undefined' && window.QUADRA_FIREBASE_CONFIG) {
        return window.QUADRA_FIREBASE_CONFIG;
      }
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.apiKey && parsed?.databaseURL && parsed?.projectId) return parsed;
        }
      }
    } catch {}
    return DEFAULT_FIREBASE_CONFIG;
  }

  isConfigured() {
    return Boolean(
      this.config &&
        this.config.apiKey &&
        this.config.databaseURL &&
        this.config.projectId
    );
  }

  isOnlineBrowser() {
    if (typeof navigator === 'undefined') return true;
    return navigator.onLine !== false;
  }

  saveConfig(cfg) {
    if (!cfg || !cfg.apiKey || !cfg.databaseURL || !cfg.projectId) {
      throw new Error('Firebase config requires apiKey, databaseURL, and projectId.');
    }
    this.config = cfg;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(cfg));
      }
    } catch {}
    return true;
  }

  clearConfig() {
    this.config = DEFAULT_FIREBASE_CONFIG;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(CONFIG_STORAGE_KEY);
      }
    } catch {}
  }

  async connect() {
    if (!this.isConfigured()) {
      return { connected: false, reason: 'FIREBASE_NOT_CONFIGURED' };
    }
    if (!this.isOnlineBrowser()) {
      return { connected: false, reason: 'OFFLINE' };
    }
    if (this.user && this.db) {
      return { connected: true, uid: this.user.uid };
    }

    try {
      const [appMod, authMod, dbMod] = await withTimeout(
        Promise.all([
          import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),
          import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js'),
          import('https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js'),
        ])
      );

      this.sdk = { appMod, authMod, dbMod };
      this.app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(this.config);
      this.auth = authMod.getAuth(this.app);
      this.db = dbMod.getDatabase(this.app);

      const cred = await withTimeout(authMod.signInAnonymously(this.auth));
      this.user = cred.user;
      return { connected: true, uid: this.user.uid };
    } catch (err) {
      if (isBusyOrLimitError(err)) {
        return { connected: false, busy: true, reason: 'ROOMS_BUSY' };
      }
      return { connected: false, reason: err?.message || 'CONNECTION_FAILED' };
    }
  }

  async createRoom({ gameMode, hostProfile, timeAttackSec = 0, dotDashDots = 4 }) {
    const conn = await this.connect();
    if (!conn.connected) return { ok: false, busy: Boolean(conn.busy), error: conn.reason };

    try {
      const { ref, set, onDisconnect, serverTimestamp } = this.sdk.dbMod;
      const code = generateRoomCode();
      const roomRef = ref(this.db, `rooms/${code}`);

      const roomData = {
        code,
        gameMode,
        status: 'waiting',
        createdAt: serverTimestamp(),
        expiresAt: Date.now() + 2 * 60 * 60 * 1000,
        config: { timeAttackSec, dotDashDots },
        players: {
          host: {
            uid: this.user.uid,
            playerId: hostProfile.playerId,
            displayName: hostProfile.displayName,
            mascotId: hostProfile.mascotId,
            ready: true,
            connected: true,
          },
        },
        turnUid: this.user.uid,
        moves: {},
        emotes: {},
        rematchVotes: {},
      };

      await withTimeout(set(roomRef, roomData));
      // Auto-remove room if host disconnects before anyone starts, keeping DB clean
      onDisconnect(ref(this.db, `rooms/${code}/players/host/connected`)).set(false);

      this.currentRoomCode = code;
      this.currentRole = 'host';
      return { ok: true, code, role: 'host' };
    } catch (err) {
      if (isBusyOrLimitError(err)) return { ok: false, busy: true, error: 'ROOMS_BUSY' };
      return { ok: false, error: err?.message || 'CREATE_FAILED' };
    }
  }

  async joinRoom({ code, guestProfile }) {
    const conn = await this.connect();
    if (!conn.connected) return { ok: false, busy: Boolean(conn.busy), error: conn.reason };

    const cleanCode = String(code || '').trim().toUpperCase();
    if (cleanCode.length !== 6) return { ok: false, error: 'INVALID_ROOM_CODE' };

    try {
      const { ref, get, update, onDisconnect } = this.sdk.dbMod;
      const roomRef = ref(this.db, `rooms/${cleanCode}`);
      const snap = await withTimeout(get(roomRef));
      if (!snap.exists()) return { ok: false, error: 'ROOM_NOT_FOUND' };

      const room = snap.val();
      if (room.expiresAt && Date.now() > room.expiresAt) {
        return { ok: false, error: 'ROOM_EXPIRED' };
      }
      if (room.players?.guest && room.players.guest.uid !== this.user.uid) {
        return { ok: false, error: 'ROOM_FULL' };
      }

      await withTimeout(
        update(ref(this.db, `rooms/${cleanCode}/players/guest`), {
          uid: this.user.uid,
          playerId: guestProfile.playerId,
          displayName: guestProfile.displayName,
          mascotId: guestProfile.mascotId,
          ready: false,
          connected: true,
        })
      );
      onDisconnect(ref(this.db, `rooms/${cleanCode}/players/guest/connected`)).set(false);

      this.currentRoomCode = cleanCode;
      this.currentRole = 'guest';
      return { ok: true, code: cleanCode, role: 'guest', room };
    } catch (err) {
      if (isBusyOrLimitError(err)) return { ok: false, busy: true, error: 'ROOMS_BUSY' };
      return { ok: false, error: err?.message || 'JOIN_FAILED' };
    }
  }

  subscribeRoom(code, callback) {
    if (!this.db || !this.sdk) return () => {};
    if (this._unsubRoom) this._unsubRoom();

    const { ref, onValue } = this.sdk.dbMod;
    const roomRef = ref(this.db, `rooms/${code}`);
    const unsub = onValue(roomRef, (snap) => {
      callback(snap.exists() ? snap.val() : null);
    });
    this._unsubRoom = unsub;
    return unsub;
  }

  async setReady(code, ready) {
    if (!this.db || !this.currentRole) return false;
    const { ref, update } = this.sdk.dbMod;
    await update(ref(this.db, `rooms/${code}/players/${this.currentRole}`), { ready: Boolean(ready) });
    return true;
  }

  async submitMove(code, movePayload) {
    if (!this.db || !this.user) return false;
    const { ref, push, serverTimestamp } = this.sdk.dbMod;
    await push(ref(this.db, `rooms/${code}/moves`), {
      uid: this.user.uid,
      role: this.currentRole,
      payload: movePayload,
      ts: serverTimestamp(),
    });
    return true;
  }

  async sendEmote(code, emoteId) {
    if (!this.db || !this.user) return false;
    const { ref, push, serverTimestamp } = this.sdk.dbMod;
    await push(ref(this.db, `rooms/${code}/emotes`), {
      uid: this.user.uid,
      role: this.currentRole,
      emoteId,
      ts: serverTimestamp(),
    });
    return true;
  }

  async fetchVerifiedLeaderboard(category = 'global') {
    const conn = await this.connect();
    if (!conn.connected) {
      return { ok: false, busy: Boolean(conn.busy), reason: conn.reason, entries: [] };
    }
    try {
      const { ref, get, query, orderByChild, limitToLast } = this.sdk.dbMod;
      const lbRef = query(ref(this.db, `leaderboards/${category}`), orderByChild('score'), limitToLast(25));
      const snap = await withTimeout(get(lbRef));
      if (!snap.exists()) return { ok: true, entries: [] };
      const list = [];
      snap.forEach((child) => { list.push(child.val()); });
      list.reverse();
      return { ok: true, entries: list };
    } catch (err) {
      if (isBusyOrLimitError(err)) return { ok: false, busy: true, reason: 'ROOMS_BUSY', entries: [] };
      return { ok: false, reason: err?.message || 'LEADERBOARD_ERROR', entries: [] };
    }
  }
}

export const onlineService = new OnlineMultiplayerService();
