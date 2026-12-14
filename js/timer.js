/**
 * QUADRA ARENA — Configurable Time Attack Engine
 * Supports per-move countdown (10s / 15s / 20s / Off) + optional total match limit.
 * Prevents accidental double moves via an explicit action lock and triggers clear
 * warning & timeout callbacks.
 */

import { TIME_ATTACK_CONFIG } from './config.js';

export class MatchTimer {
  constructor({
    perMoveSec = 0,
    totalMatchSec = 0,
    warningThresholdSec = TIME_ATTACK_CONFIG.warningThresholdSec,
    onTick = () => {},
    onWarning = () => {},
    onMoveTimeout = () => {},
    onMatchTimeout = () => {},
  } = {}) {
    this.perMoveSec = perMoveSec;
    this.totalMatchSec = totalMatchSec;
    this.warningThresholdSec = warningThresholdSec;
    this.onTick = onTick;
    this.onWarning = onWarning;
    this.onMoveTimeout = onMoveTimeout;
    this.onMatchTimeout = onMatchTimeout;

    this.moveRemaining = perMoveSec;
    this.matchRemaining = totalMatchSec;
    this.running = false;
    this.locked = false;
    this._intervalId = null;
    this._lastTimestamp = 0;
    this._lastWarnSecond = null;
    this.elapsedSec = 0;
  }

  isEnabled() {
    return this.perMoveSec > 0 || this.totalMatchSec > 0;
  }

  start() {
    this.stop();
    this.running = true;
    this.locked = false;
    this._lastTimestamp = Date.now();
    this._lastWarnSecond = null;
    this._emitTick();

    this._intervalId = setInterval(() => this._step(), 100);
  }

  resetMoveTimer() {
    this.moveRemaining = this.perMoveSec;
    this._lastWarnSecond = null;
    this._lastTimestamp = Date.now();
    this.locked = false;
    this._emitTick();
  }

  pause() {
    this.running = false;
    if (this._intervalId) {
      clearInterval(this._intervalId);
      this._intervalId = null;
    }
  }

  stop() {
    this.pause();
    this.locked = false;
  }

  /**
   * Anti-double-move guard: acquire lock before processing a player's turn.
   */
  acquireMoveLock() {
    if (this.locked) return false;
    this.locked = true;
    return true;
  }

  releaseMoveLock() {
    this.locked = false;
  }

  _step() {
    if (!this.running) return;
    const now = Date.now();
    const dt = Math.max(0, (now - this._lastTimestamp) / 1000);
    this._lastTimestamp = now;
    this.elapsedSec += dt;

    if (this.perMoveSec > 0) {
      this.moveRemaining = Math.max(0, this.moveRemaining - dt);
      const ceilSec = Math.ceil(this.moveRemaining);
      if (
        this.moveRemaining > 0 &&
        this.moveRemaining <= this.warningThresholdSec &&
        ceilSec !== this._lastWarnSecond
      ) {
        this._lastWarnSecond = ceilSec;
        this.onWarning(ceilSec);
      }
      if (this.moveRemaining <= 0) {
        this.pause();
        this.locked = true;
        this._emitTick();
        this.onMoveTimeout();
        return;
      }
    }

    if (this.totalMatchSec > 0) {
      this.matchRemaining = Math.max(0, this.matchRemaining - dt);
      if (this.matchRemaining <= 0) {
        this.pause();
        this.locked = true;
        this._emitTick();
        this.onMatchTimeout();
        return;
      }
    }

    this._emitTick();
  }

  _emitTick() {
    const moveProgress = this.perMoveSec > 0 ? Math.max(0, Math.min(1, this.moveRemaining / this.perMoveSec)) : 1;
    const isWarning = this.perMoveSec > 0 && this.moveRemaining <= this.warningThresholdSec;
    this.onTick({
      moveRemaining: this.moveRemaining,
      matchRemaining: this.matchRemaining,
      moveProgress,
      isWarning,
      perMoveSec: this.perMoveSec,
      totalMatchSec: this.totalMatchSec,
      elapsedSec: Math.round(this.elapsedSec),
    });
  }
}
