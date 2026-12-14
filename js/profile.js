/**
 * QUADRA ARENA — Player Identity, Statistics & Match History System
 */

import { GAME_MODES, DEFAULT_SETTINGS } from './config.js';
import { storage } from './storage.js';
import { evaluateAchievements } from './achievements.js';

const PROFILE_KEY = 'player_profile_v2';
const HISTORY_KEY = 'match_history_v2';
const SETTINGS_KEY = 'app_settings_v2';
const MAX_HISTORY = 100;

export function generatePlayerId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const seg = (len) => {
    let out = '';
    for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  };
  return `QA-${seg(4)}-${seg(4)}`;
}

export function createDefaultProfile() {
  return {
    playerId: generatePlayerId(),
    displayName: 'Arena Challenger',
    mascotId: 'sakura_chan',
    skinId: 'classic',
    isGuest: true,
    createdAt: new Date().toISOString(),
    stats: {
      wins: 0,
      losses: 0,
      draws: 0,
      currentStreak: 0,
      bestStreak: 0,
      totalMatches: 0,
      byGame: {
        [GAME_MODES.TIC_TAC_TOE]: { played: 0, wins: 0, losses: 0, draws: 0 },
        [GAME_MODES.DOT_DASH]: { played: 0, wins: 0, losses: 0, draws: 0 },
        [GAME_MODES.MATH_BLITZ]: { played: 0, wins: 0, losses: 0, draws: 0 },
        [GAME_MODES.LEXI_DUEL]: { played: 0, wins: 0, losses: 0, draws: 0 },
      },
    },
    unlockedAchievements: {},
    processedMatchIds: [],
  };
}

export class ProfileManager {
  constructor() {
    this.profile = null;
    this.history = [];
    this.settings = { ...DEFAULT_SETTINGS };
  }

  async load() {
    const savedProfile = await storage.get(PROFILE_KEY, null);
    if (savedProfile && savedProfile.playerId) {
      this.profile = this._normalizeProfile(savedProfile);
    } else {
      this.profile = createDefaultProfile();
      await storage.set(PROFILE_KEY, this.profile);
    }

    const savedHistory = await storage.get(HISTORY_KEY, []);
    this.history = Array.isArray(savedHistory) ? savedHistory : [];

    const savedSettings = await storage.get(SETTINGS_KEY, null);
    this.settings = { ...DEFAULT_SETTINGS, ...(savedSettings || {}) };

    return { profile: this.profile, history: this.history, settings: this.settings };
  }

  _normalizeProfile(p) {
    const base = createDefaultProfile();
    return {
      ...base,
      ...p,
      stats: {
        ...base.stats,
        ...(p.stats || {}),
        byGame: {
          ...base.stats.byGame,
          ...((p.stats && p.stats.byGame) || {}),
        },
      },
      unlockedAchievements: p.unlockedAchievements || {},
      processedMatchIds: Array.isArray(p.processedMatchIds) ? p.processedMatchIds.slice(-200) : [],
    };
  }

  async updateProfile(patch) {
    if (!this.profile) await this.load();
    if (typeof patch.displayName === 'string') {
      const cleaned = patch.displayName.trim().slice(0, 22);
      if (cleaned.length >= 2) this.profile.displayName = cleaned;
    }
    if (patch.mascotId) this.profile.mascotId = patch.mascotId;
    if (patch.skinId) this.profile.skinId = patch.skinId;
    await storage.set(PROFILE_KEY, this.profile);
    return this.profile;
  }

  async updateSettings(patch) {
    this.settings = { ...this.settings, ...patch };
    await storage.set(SETTINGS_KEY, this.settings);
    return this.settings;
  }

  getFavoriteGame() {
    if (!this.profile) return null;
    const byGame = this.profile.stats.byGame || {};
    let bestMode = null;
    let bestCount = 0;
    for (const [mode, rec] of Object.entries(byGame)) {
      if ((rec.played || 0) > bestCount) {
        bestCount = rec.played;
        bestMode = mode;
      }
    }
    return bestMode;
  }

  async recordMatch(matchRecord) {
    if (!this.profile) await this.load();

    const matchId = matchRecord.matchId || `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    if (this.profile.processedMatchIds.includes(matchId)) {
      return { duplicate: true, newlyUnlocked: [], profile: this.profile };
    }
    this.profile.processedMatchIds.push(matchId);
    if (this.profile.processedMatchIds.length > 200) {
      this.profile.processedMatchIds = this.profile.processedMatchIds.slice(-200);
    }

    const { gameMode, outcome } = matchRecord;
    const stats = this.profile.stats;
    if (!stats.byGame[gameMode]) {
      stats.byGame[gameMode] = { played: 0, wins: 0, losses: 0, draws: 0 };
    }

    stats.totalMatches += 1;
    stats.byGame[gameMode].played += 1;

    if (outcome === 'win') {
      stats.wins += 1;
      stats.byGame[gameMode].wins += 1;
      stats.currentStreak += 1;
      if (stats.currentStreak > stats.bestStreak) stats.bestStreak = stats.currentStreak;
    } else if (outcome === 'loss') {
      stats.losses += 1;
      stats.byGame[gameMode].losses += 1;
      stats.currentStreak = 0;
    } else {
      stats.draws += 1;
      stats.byGame[gameMode].draws += 1;
    }

    const newlyUnlocked = evaluateAchievements(this.profile, { ...matchRecord, matchId });

    const entry = {
      matchId,
      timestamp: new Date().toISOString(),
      gameMode,
      variant: matchRecord.variant || null,
      opponentType: matchRecord.opponentType || (matchRecord.vsAI ? `AI (${matchRecord.difficulty || 'medium'})` : 'Local 2P'),
      outcome,
      scoreSummary: matchRecord.scoreSummary || '',
      durationSec: matchRecord.durationSec || 0,
    };

    this.history.unshift(entry);
    if (this.history.length > MAX_HISTORY) this.history = this.history.slice(0, MAX_HISTORY);

    await Promise.all([
      storage.set(PROFILE_KEY, this.profile),
      storage.set(HISTORY_KEY, this.history),
    ]);

    return { duplicate: false, newlyUnlocked, profile: this.profile, entry };
  }

  exportDataJSON() {
    return JSON.stringify(
      { exportedAt: new Date().toISOString(), profile: this.profile, history: this.history, settings: this.settings },
      null,
      2
    );
  }

  async resetAllData() {
    await storage.clearAll();
    this.profile = createDefaultProfile();
    this.history = [];
    this.settings = { ...DEFAULT_SETTINGS };
    await Promise.all([
      storage.set(PROFILE_KEY, this.profile),
      storage.set(HISTORY_KEY, this.history),
      storage.set(SETTINGS_KEY, this.settings),
    ]);
    return { profile: this.profile, history: this.history, settings: this.settings };
  }
}

export const profileManager = new ProfileManager();
