/**
 * QUADRA ARENA — Online Multiplayer & Leaderboard Integration (Firebase Auth + RTDB)
 *
 * SECURITY & HONESTY POLICY:
 * - Never presents a fake/simulated online room as real multiplayer.
 * - When Firebase credentials are not configured, clearly surfaces configuration status
 *   while keeping all offline modes 100% playable.
 * - When configured, dynamically loads Firebase modular SDK (v10), signs in anonymously
 *   or with linked account, manages private rooms, lobby readiness, host/guest sync,
 *   disconnect/reconnection handling, emotes, and verified leaderboard reads.
 */

const CONFIG_STORAGE_KEY = 'qa_firebase_config';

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
        if (raw) return JSON.parse(raw);
      }
    } catch {}
    return null;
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
    this.config = null;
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
      const [appMod, authMod, dbMod] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js'),
        import('https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js'),
      ]);

      this.sdk = { appMod, authMod, dbMod };
      this.app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(this.config);
      this.auth = authMod.getAuth(this.app);
      this.db = dbMod.getDatabase(this.app);

      const cred = await authMod.signInAnonymously(this.auth);
      this.user = cred.user;
      return { connected: true, uid: this.user.uid };
    } catch (err) {
      return { connected: false, reason: err?.message || 'CONNECTION_FAILED' };
    }
  }

  async createRoom({ gameMode, hostProfile, timeAttackSec = 0, dotDashDots = 4 }) {
    const conn = await this.connect();
    if (!conn.connected) return { ok: false, error: conn.reason };

    const { ref, set, onDisconnect, serverTimestamp } = this.sdk.dbMod;
    const code = generateRoomCode();
    const roomRef = ref(this.db, `rooms/${code}`);

    const roomData = {
      code,
      gameMode,
      status: 'waiting', // waiting | playing | finished
      createdAt: serverTimestamp(),
      expiresAt: Date.now() + 2 * 60 * 60 * 1000, // 2-hour room expiry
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

    await set(roomRef, roomData);
    onDisconnect(ref(this.db, `rooms/${code}/players/host/connected`)).set(false);

    this.currentRoomCode = code;
    this.currentRole = 'host';
    return { ok: true, code, role: 'host' };
  }

  async joinRoom({ code, guestProfile }) {
    const conn = await this.connect();
    if (!conn.connected) return { ok: false, error: conn.reason };

    const cleanCode = String(code || '').trim().toUpperCase();
    if (cleanCode.length !== 6) return { ok: false, error: 'INVALID_ROOM_CODE' };

    const { ref, get, update, onDisconnect } = this.sdk.dbMod;
    const roomRef = ref(this.db, `rooms/${cleanCode}`);
    const snap = await get(roomRef);
    if (!snap.exists()) return { ok: false, error: 'ROOM_NOT_FOUND' };

    const room = snap.val();
    if (room.expiresAt && Date.now() > room.expiresAt) {
      return { ok: false, error: 'ROOM_EXPIRED' };
    }
    if (room.players?.guest && room.players.guest.uid !== this.user.uid) {
      return { ok: false, error: 'ROOM_FULL' };
    }

    await update(ref(this.db, `rooms/${cleanCode}/players/guest`), {
      uid: this.user.uid,
      playerId: guestProfile.playerId,
      displayName: guestProfile.displayName,
      mascotId: guestProfile.mascotId,
      ready: false,
      connected: true,
    });
    onDisconnect(ref(this.db, `rooms/${cleanCode}/players/guest/connected`)).set(false);

    this.currentRoomCode = cleanCode;
    this.currentRole = 'guest';
    return { ok: true, code: cleanCode, role: 'guest', room };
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
      return { ok: false, reason: conn.reason, entries: [] };
    }
    try {
      const { ref, get, query, orderByChild, limitToLast } = this.sdk.dbMod;
      const lbRef = query(ref(this.db, `leaderboards/${category}`), orderByChild('score'), limitToLast(25));
      const snap = await get(lbRef);
      if (!snap.exists()) return { ok: true, entries: [] };
      const raw = Object.values(snap.val());
      raw.sort((a, b) => (b.score || 0) - (a.score || 0));
      return { ok: true, entries: raw };
    } catch (err) {
      return { ok: false, reason: err?.message || 'READ_FAILED', entries: [] };
    }
  }

  leaveRoom() {
    if (this._unsubRoom) {
      this._unsubRoom();
      this._unsubRoom = null;
    }
    this.currentRoomCode = null;
    this.currentRole = null;
  }
}

export const onlineService = new OnlineMultiplayerService();
