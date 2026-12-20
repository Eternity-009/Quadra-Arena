/**
 * QUADRA ARENA v3.0.1 — Pro Real-Time Online Multiplayer Engine (Firebase Auth + RTDB)
 * - Background/foreground WebSocket resilience (visibilitychange, pageshow, focus, online)
 * - Zombie mobile socket cycle (goOffline -> goOnline) + instant fresh snapshot pull
 * - Rules-compliant atomic match start (zero silent PERMISSION_DENIED rollbacks)
 * - Match-scoped moves (matchSeq tagged) — no parent-node wipes required on rematch
 * - Lightweight lobby safety sync so Guest never gets stuck on "Waiting for Host"
 * - Atomic runTransaction for guest slot claiming & authoritative quiz round winners
 * - Live presence (connected vs left vs reconnecting) with awaited onDisconnect
 * - 2-Way Rematch handshake + Play Another Game Together coordination
 */

const CONFIG_STORAGE_KEY = 'qa_firebase_config';
const SESSION_ROOM_KEY = 'qa_active_online_room';
const CONNECT_TIMEOUT_MS = 8500;

export const DEFAULT_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBK0ATP-VB1lz0CCFVx6OdRlrr_dxWCBbg',
  authDomain: 'quadra-arena.firebaseapp.com',
  databaseURL: 'https://quadra-arena-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'quadra-arena',
  storageBucket: 'quadra-arena.firebasestorage.app',
  messagingSenderId: '604856902050',
  appId: '1:604856902050:web:92d5e356cc543838a0d2fb',
};

export const FRIENDLY_EMOTES = [
  { id: 'gg', label: 'GG!', icon: '🤝' },
  { id: 'nice', label: 'Nice!', icon: '⚡' },
  { id: 'fire', label: 'Fire!', icon: '🔥' },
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
    this._unsubConn = null;
    this._unsubOffset = null;
    this._roomCallback = null;
    this._heartbeatTimer = null;
    this._lobbyPollTimer = null;
    this._serverOffsetMs = 0;
    this._isSocketConnected = false;
    this._lastSnapshotAt = 0;
    this._lastRoomStatus = null;
    this._lastRecoverAt = 0;
    this._lifecycleBound = false;
    this._globalConnBound = false;
    this._cyclingSocket = false;
  }

  nowServerMs() {
    return Date.now() + (this._serverOffsetMs || 0);
  }

  isSocketConnected() {
    return this._isSocketConnected;
  }

  _bindLifecycleListeners() {
    if (this._lifecycleBound || typeof window === 'undefined' || typeof document === 'undefined') return;
    this._lifecycleBound = true;

    const triggerRecover = (reason) => {
      if (!this.currentRoomCode) return;
      this.recoverConnection(reason).catch(() => {});
    };

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        triggerRecover('visibility');
      }
    });
    window.addEventListener('pageshow', () => triggerRecover('pageshow'));
    window.addEventListener('focus', () => triggerRecover('focus'));
    window.addEventListener('online', () => triggerRecover('online'));
  }

  _bindGlobalConnectionMonitor() {
    if (this._globalConnBound || !this.db || !this.sdk) return;
    this._globalConnBound = true;
    try {
      const { ref, onValue } = this.sdk.dbMod;
      onValue(ref(this.db, '.info/connected'), (snap) => {
        this._isSocketConnected = snap.val() === true;
      });
    } catch {}
  }

  async _waitForSocketConnected(maxWaitMs = 2500) {
    if (this._isSocketConnected) return true;
    const start = Date.now();
    while (Date.now() - start < maxWaitMs) {
      if (this._isSocketConnected) return true;
      await new Promise((r) => setTimeout(r, 120));
    }
    return this._isSocketConnected;
  }

  async ensureConnected() {
    if (!this.db || !this.sdk) {
      const conn = await this.connect();
      if (!conn.connected) return false;
    }
    if (!this.isOnlineBrowser()) return false;
    this._bindGlobalConnectionMonitor();
    if (this._isSocketConnected) return true;

    const { goOffline, goOnline } = this.sdk.dbMod;
    try {
      if (typeof goOnline === 'function') goOnline(this.db);
    } catch {}
    if (await this._waitForSocketConnected(1400)) return true;

    // Force-cycle zombie mobile WebSocket after background freeze
    if (!this._cyclingSocket && typeof goOffline === 'function' && typeof goOnline === 'function') {
      this._cyclingSocket = true;
      try {
        goOffline(this.db);
        await new Promise((r) => setTimeout(r, 150));
        goOnline(this.db);
      } catch {} finally {
        this._cyclingSocket = false;
      }
      await this._waitForSocketConnected(2200);
    }
    return this._isSocketConnected;
  }

  async recoverConnection(reason = 'manual') {
    const code = this.currentRoomCode;
    const role = this.currentRole;
    if (!code || !role || !this.db || !this.sdk) return { ok: false };
    if (!this.isOnlineBrowser()) return { ok: false, reason: 'OFFLINE' };

    const now = Date.now();
    if (reason !== 'manual' && now - this._lastRecoverAt < 650) {
      return { ok: true, skipped: true };
    }
    this._lastRecoverAt = now;

    await this.ensureConnected();

    const { ref, get, update, onDisconnect, serverTimestamp } = this.sdk.dbMod;
    const playerRef = ref(this.db, `rooms/${code}/players/${role}`);

    try {
      await onDisconnect(playerRef).update({ connected: false, lastSeen: serverTimestamp() });
      await update(playerRef, {
        connected: true,
        left: false,
        heartbeatAt: this.nowServerMs(),
        lastSeen: serverTimestamp(),
      });
    } catch {}

    // Force-pull latest room snapshot so missed background events sync immediately
    try {
      const snap = await withTimeout(get(ref(this.db, `rooms/${code}`)), 5000);
      if (this.currentRoomCode === code && typeof this._roomCallback === 'function') {
        const val = snap.exists() ? snap.val() : null;
        this._lastSnapshotAt = Date.now();
        this._lastRoomStatus = val?.status || null;
        this._roomCallback(val);
      }
      return { ok: true, room: snap.exists() ? snap.val() : null };
    } catch {
      return { ok: false };
    }
  }

  async syncRoomNow() {
    const code = this.currentRoomCode;
    if (!code || !this.db || !this.sdk) return null;
    try {
      const { ref, get } = this.sdk.dbMod;
      const snap = await withTimeout(get(ref(this.db, `rooms/${code}`)), 5000);
      const val = snap.exists() ? snap.val() : null;
      this._lastSnapshotAt = Date.now();
      this._lastRoomStatus = val?.status || null;
      if (typeof this._roomCallback === 'function') this._roomCallback(val);
      return val;
    } catch {
      return null;
    }
  }

  _startLobbySafetyPoll(code) {
    this._stopLobbySafetyPoll();
    if (!this.db || !this.sdk || !code) return;
    this._lobbyPollTimer = setInterval(() => {
      if (this.currentRoomCode !== code) {
        this._stopLobbySafetyPoll();
        return;
      }
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (!this.isOnlineBrowser()) return;
      // Only poll while waiting in lobby AND no push received recently
      if (this._lastRoomStatus && this._lastRoomStatus !== 'waiting') return;
      if (Date.now() - this._lastSnapshotAt < 2600) return;
      this.syncRoomNow().catch(() => {});
    }, 3000);
  }

  _stopLobbySafetyPoll() {
    if (this._lobbyPollTimer) {
      clearInterval(this._lobbyPollTimer);
      this._lobbyPollTimer = null;
    }
  }

  _startHeartbeat(code, role) {
    this._stopHeartbeat();
    if (!this.db || !this.sdk || !code || !role) return;
    const { ref, update, serverTimestamp } = this.sdk.dbMod;
    const playerRef = ref(this.db, `rooms/${code}/players/${role}`);
    const beat = () => {
      if (this.currentRoomCode !== code || this.currentRole !== role) {
        this._stopHeartbeat();
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      update(playerRef, {
        connected: true,
        left: false,
        heartbeatAt: this.nowServerMs(),
        lastSeen: serverTimestamp(),
      }).catch(() => {});
    };
    beat();
    this._heartbeatTimer = setInterval(beat, 4000);
  }

  _stopHeartbeat() {
    if (this._heartbeatTimer) {
      clearInterval(this._heartbeatTimer);
      this._heartbeatTimer = null;
    }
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

  saveSessionRoom(code, role) {
    try {
      if (typeof localStorage !== 'undefined' && code) {
        localStorage.setItem(SESSION_ROOM_KEY, JSON.stringify({ code, role, ts: Date.now() }));
      }
    } catch {}
  }

  getSavedSessionRoom() {
    try {
      if (typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem(SESSION_ROOM_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed?.code || Date.now() - (parsed.ts || 0) > 2 * 60 * 60 * 1000) {
        localStorage.removeItem(SESSION_ROOM_KEY);
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  clearSessionRoom() {
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(SESSION_ROOM_KEY);
    } catch {}
  }

  isConfigured() {
    return Boolean(this.config && this.config.apiKey && this.config.databaseURL && this.config.projectId);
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
      this._bindLifecycleListeners();
      this._bindGlobalConnectionMonitor();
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
      this._bindLifecycleListeners();
      this._bindGlobalConnectionMonitor();
      return { connected: true, uid: this.user.uid };
    } catch (err) {
      if (isBusyOrLimitError(err)) {
        return { connected: false, busy: true, reason: 'ROOMS_BUSY' };
      }
      return { connected: false, reason: err?.message || 'CONNECTION_FAILED' };
    }
  }

  async _bindPresence(code, role) {
    if (!this.db || !this.sdk || !code || !role) return;
    const { ref, onValue, onDisconnect, update, serverTimestamp } = this.sdk.dbMod;
    if (this._unsubConn) {
      try { this._unsubConn(); } catch {}
      this._unsubConn = null;
    }
    if (this._unsubOffset) {
      try { this._unsubOffset(); } catch {}
      this._unsubOffset = null;
    }
    const playerRef = ref(this.db, `rooms/${code}/players/${role}`);
    const connectedRef = ref(this.db, '.info/connected');

    try {
      const offsetRef = ref(this.db, '.info/serverTimeOffset');
      this._unsubOffset = onValue(offsetRef, (os) => {
        if (typeof os.val() === 'number') this._serverOffsetMs = os.val();
      });
    } catch {}

    try {
      await onDisconnect(playerRef).update({ connected: false, lastSeen: serverTimestamp() });
      await update(playerRef, {
        connected: true,
        left: false,
        heartbeatAt: this.nowServerMs(),
        lastSeen: serverTimestamp(),
      });
    } catch {}
    this._startHeartbeat(code, role);

    this._unsubConn = onValue(connectedRef, async (snap) => {
      const isConn = snap.val() === true;
      this._isSocketConnected = isConn;
      if (isConn && this.currentRoomCode === code && this.currentRole === role) {
        try {
          await onDisconnect(playerRef).update({ connected: false, lastSeen: serverTimestamp() });
          await update(playerRef, {
            connected: true,
            left: false,
            heartbeatAt: this.nowServerMs(),
            lastSeen: serverTimestamp(),
          });
          // Pull latest snapshot right after a reconnect so nothing was missed
          this.syncRoomNow().catch(() => {});
        } catch {}
      }
    });
  }

  async createRoom({ gameMode, hostProfile, config = {} }) {
    const conn = await this.connect();
    if (!conn.connected) return { ok: false, busy: Boolean(conn.busy), error: conn.reason };

    try {
      await this.ensureConnected();
      const { ref, set, serverTimestamp } = this.sdk.dbMod;
      const code = generateRoomCode();
      const roomRef = ref(this.db, `rooms/${code}`);

      const roomData = {
        code,
        gameMode,
        status: 'waiting',
        matchSeq: 0,
        createdAt: serverTimestamp(),
        expiresAt: Date.now() + 2 * 60 * 60 * 1000,
        config: {
          tttVariant: config.tttVariant || 'classic',
          dotDashRows: config.dotDashRows || 5,
          dotDashCols: config.dotDashCols || 4,
          difficulty: config.difficulty || 'medium',
        },
        players: {
          host: {
            uid: this.user.uid,
            playerId: hostProfile.playerId || 'QA-HOST',
            displayName: hostProfile.displayName || 'Host',
            mascotId: hostProfile.mascotId || 'sakura_chan',
            ready: true,
            connected: true,
            left: false,
            heartbeatAt: this.nowServerMs(),
            lastSeen: serverTimestamp(),
          },
        },
        turnUid: this.user.uid,
      };

      await withTimeout(set(roomRef, roomData));
      this.currentRoomCode = code;
      this.currentRole = 'host';
      this._lastRoomStatus = 'waiting';
      this.saveSessionRoom(code, 'host');
      await this._bindPresence(code, 'host');
      return { ok: true, code, role: 'host', room: roomData };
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
      await this.ensureConnected();
      const { ref, get, runTransaction, serverTimestamp } = this.sdk.dbMod;
      const roomRef = ref(this.db, `rooms/${cleanCode}`);
      const snap = await withTimeout(get(roomRef));
      if (!snap.exists()) return { ok: false, error: 'ROOM_NOT_FOUND' };

      const room = snap.val();
      if (room.expiresAt && Date.now() > room.expiresAt) {
        return { ok: false, error: 'ROOM_EXPIRED' };
      }

      // Host reconnecting to their own room
      if (room.players?.host?.uid === this.user.uid) {
        this.currentRoomCode = cleanCode;
        this.currentRole = 'host';
        this._lastRoomStatus = room.status || 'waiting';
        this.saveSessionRoom(cleanCode, 'host');
        await this._bindPresence(cleanCode, 'host');
        return { ok: true, code: cleanCode, role: 'host', room, reconnected: true };
      }

      // Atomic guest slot allocation via Firebase Transaction (prevents simultaneous join race)
      const guestRef = ref(this.db, `rooms/${cleanCode}/players/guest`);
      const guestData = {
        uid: this.user.uid,
        playerId: guestProfile.playerId || 'QA-GUEST',
        displayName: guestProfile.displayName || 'Challenger',
        mascotId: guestProfile.mascotId || 'shiba_kun',
        ready: true,
        connected: true,
        left: false,
        heartbeatAt: this.nowServerMs(),
        lastSeen: serverTimestamp(),
      };

      const txRes = await withTimeout(
        runTransaction(guestRef, (currentGuest) => {
          if (currentGuest === null || currentGuest.uid === this.user.uid || currentGuest.left === true) {
            return guestData;
          }
          return; // Abort transaction: slot already taken by another user
        })
      );

      if (!txRes.committed) {
        return { ok: false, error: 'ROOM_FULL' };
      }

      this.currentRoomCode = cleanCode;
      this.currentRole = 'guest';
      this.saveSessionRoom(cleanCode, 'guest');
      await this._bindPresence(cleanCode, 'guest');
      const freshSnap = await withTimeout(get(roomRef));
      const freshRoom = freshSnap.exists()
        ? freshSnap.val()
        : { ...room, players: { ...(room.players || {}), guest: guestData } };
      this._lastRoomStatus = freshRoom.status || 'waiting';
      return {
        ok: true,
        code: cleanCode,
        role: 'guest',
        room: freshRoom,
      };
    } catch (err) {
      if (isBusyOrLimitError(err)) return { ok: false, busy: true, error: 'ROOMS_BUSY' };
      return { ok: false, error: err?.message || 'JOIN_FAILED' };
    }
  }

  /**
   * Rules-compliant atomic match start:
   * Only writes explicitly whitelisted RTDB fields (never wipes moves/roundWinners parent nodes
   * or writes disallowed fields like forfeitedBy, preventing silent PERMISSION_DENIED rollbacks).
   */
  async startOnlineMatch(code, { gameMode, config, questions = null, matchSeq = 1, firstPlayerIdx = 0 } = {}) {
    if (!this.db || !this.sdk || !code) return { ok: false, error: 'NOT_CONNECTED' };
    try {
      await this.ensureConnected();
      const { ref, update, serverTimestamp } = this.sdk.dbMod;
      const patch = {
        status: 'playing',
        matchSeq,
        firstPlayerIdx: firstPlayerIdx === 1 ? 1 : 0,
        rematchRequest: null,
        nextGameProposal: null,
        startedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (gameMode) patch.gameMode = gameMode;
      if (config) patch.config = JSON.parse(JSON.stringify(config));
      patch.questions = questions ? JSON.parse(JSON.stringify(questions)) : null;

      await withTimeout(update(ref(this.db, `rooms/${code}`), patch));
      this._lastRoomStatus = 'playing';
      return { ok: true };
    } catch (err) {
      if (isBusyOrLimitError(err)) return { ok: false, busy: true, error: 'ROOMS_BUSY' };
      return { ok: false, error: err?.code || err?.message || 'START_FAILED' };
    }
  }

  // Authoritative atomic quiz round winner claim (applyLocally: false prevents unconfirmed optimistic score divergence on simultaneous taps)
  async claimQuizRound(code, matchSeq, roundIdx, playerIndex) {
    if (!this.db || !this.sdk || !code) return { ok: false, won: false, winner: null };
    try {
      if (!this._isSocketConnected) await this.ensureConnected();
      const seqNum = Number(matchSeq);
      const roundNum = Number(roundIdx);
      if (!Number.isInteger(seqNum) || seqNum < 1 || !Number.isInteger(roundNum) || roundNum < 0 || (playerIndex !== 0 && playerIndex !== 1)) {
        return { ok: false, won: false, winner: null };
      }
      const { ref, runTransaction, serverTimestamp } = this.sdk.dbMod;
      const roundKey = String(seqNum * 1000 + roundNum);
      const roundRef = ref(this.db, `rooms/${code}/roundWinners/${roundKey}`);
      const txRes = await withTimeout(
        runTransaction(
          roundRef,
          (current) => {
            if (current !== null) {
              return; // Already claimed on server (strict write-once compliant for every rematch!)
            }
            return {
              matchSeq: seqNum,
              roundIdx: roundNum,
              playerIndex,
              uid: this.user.uid,
              ts: serverTimestamp(),
            };
          },
          { applyLocally: false }
        )
      );
      const val = txRes.snapshot?.val() || null;
      const validWinner =
        val && val.matchSeq === seqNum && (val.playerIndex === 0 || val.playerIndex === 1)
          ? val
          : null;
      return {
        ok: Boolean(validWinner),
        won: Boolean(txRes.committed && validWinner && validWinner.playerIndex === playerIndex),
        winner: validWinner,
      };
    } catch {
      return { ok: false, won: false, winner: null };
    }
  }

  async requestRematch(code) {
    if (!this.db || !this.sdk || !code || !this.currentRole) return { ok: false };
    try {
      await this.ensureConnected();
      const { ref, update, serverTimestamp } = this.sdk.dbMod;
      await withTimeout(
        update(ref(this.db, `rooms/${code}`), {
          rematchRequest: {
            fromRole: this.currentRole,
            fromUid: this.user.uid,
            status: 'pending',
            ts: serverTimestamp(),
          },
        })
      );
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }

  async respondRematch(code, accepted) {
    if (!this.db || !this.sdk || !code || !this.currentRole) return { ok: false };
    try {
      await this.ensureConnected();
      const { ref, update, serverTimestamp } = this.sdk.dbMod;
      await withTimeout(
        update(ref(this.db, `rooms/${code}/rematchRequest`), {
          status: accepted ? 'accepted' : 'declined',
          respondedBy: this.currentRole,
          respondedAt: serverTimestamp(),
        })
      );
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }

  async proposeNextGame(code, gameMode, config) {
    if (!this.db || !this.sdk || !code || !this.currentRole) return { ok: false };
    try {
      await this.ensureConnected();
      const { ref, update, serverTimestamp } = this.sdk.dbMod;
      await withTimeout(
        update(ref(this.db, `rooms/${code}`), {
          nextGameProposal: {
            fromRole: this.currentRole,
            fromUid: this.user.uid,
            gameMode,
            config: JSON.parse(JSON.stringify(config || {})),
            status: 'pending',
            ts: serverTimestamp(),
          },
        })
      );
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }

  async respondNextGame(code, accepted) {
    if (!this.db || !this.sdk || !code || !this.currentRole) return { ok: false };
    try {
      await this.ensureConnected();
      const { ref, update, serverTimestamp } = this.sdk.dbMod;
      await withTimeout(
        update(ref(this.db, `rooms/${code}/nextGameProposal`), {
          status: accepted ? 'accepted' : 'declined',
          respondedBy: this.currentRole,
          respondedAt: serverTimestamp(),
        })
      );
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }

  async claimDisconnectForfeit(code, disconnectedRole) {
    if (!this.db || !this.sdk || !code || !disconnectedRole) return { ok: false };
    try {
      const { ref, update } = this.sdk.dbMod;
      try {
        await withTimeout(
          update(ref(this.db, `rooms/${code}`), {
            forfeitedBy: disconnectedRole,
            status: 'ended',
          })
        );
      } catch {
        // Fallback if RTDB rules don't allow forfeitedBy child write
        await withTimeout(update(ref(this.db, `rooms/${code}`), { status: 'ended' }));
      }
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }

  async leaveRoom({ forfeitActiveMatch = false } = {}) {
    this._stopHeartbeat();
    this._stopLobbySafetyPoll();
    const code = this.currentRoomCode;
    const role = this.currentRole;
    if (this._unsubRoom) {
      try { this._unsubRoom(); } catch {}
      this._unsubRoom = null;
    }
    if (this._unsubConn) {
      try { this._unsubConn(); } catch {}
      this._unsubConn = null;
    }
    if (this._unsubOffset) {
      try { this._unsubOffset(); } catch {}
      this._unsubOffset = null;
    }
    this._roomCallback = null;
    this.currentRoomCode = null;
    this.currentRole = null;
    this._lastRoomStatus = null;
    this.clearSessionRoom();

    if (code && role && this.db && this.sdk) {
      try {
        const { ref, update, onDisconnect, serverTimestamp } = this.sdk.dbMod;
        try { await onDisconnect(ref(this.db, `rooms/${code}/players/${role}`)).cancel(); } catch {}
        const playerPatch = {
          connected: false,
          left: true,
          lastSeen: serverTimestamp(),
        };
        await update(ref(this.db, `rooms/${code}/players/${role}`), playerPatch);
        if (forfeitActiveMatch) {
          try {
            await update(ref(this.db, `rooms/${code}`), { forfeitedBy: role, status: 'ended' });
          } catch {
            await update(ref(this.db, `rooms/${code}`), { status: 'ended' }).catch(() => {});
          }
        }
      } catch {}
    }
  }

  subscribeRoom(code, callback) {
    if (!this.db || !this.sdk) return () => {};
    if (this._unsubRoom) {
      try { this._unsubRoom(); } catch {}
      this._unsubRoom = null;
    }

    this._roomCallback = callback;
    const { ref, onValue } = this.sdk.dbMod;
    const roomRef = ref(this.db, `rooms/${code}`);
    const unsub = onValue(
      roomRef,
      (snap) => {
        const val = snap.exists() ? snap.val() : null;
        this._lastSnapshotAt = Date.now();
        this._lastRoomStatus = val?.status || null;
        callback(val);
      },
      () => {
        // Silent recovery on transient listener hiccup
      }
    );
    this._unsubRoom = unsub;
    this._startLobbySafetyPoll(code);
    return unsub;
  }

  async submitMove(code, movePayload, matchSeq = 1) {
    if (!this.db || !this.user) return { ok: false };
    try {
      if (!this._isSocketConnected) await this.ensureConnected();
      const { ref, push, serverTimestamp } = this.sdk.dbMod;
      const cleanPayload = JSON.parse(JSON.stringify(movePayload));
      await withTimeout(
        push(ref(this.db, `rooms/${code}/moves`), {
          uid: this.user.uid,
          role: this.currentRole,
          matchSeq,
          payload: cleanPayload,
          ts: serverTimestamp(),
        })
      );
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }

  async sendEmote(code, emoteId) {
    if (!this.db || !this.user) return { ok: false };
    try {
      const { ref, push, serverTimestamp } = this.sdk.dbMod;
      await push(ref(this.db, `rooms/${code}/emotes`), {
        uid: this.user.uid,
        role: this.currentRole,
        emoteId,
        ts: serverTimestamp(),
      });
      return { ok: true };
    } catch {
      return { ok: false };
    }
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
