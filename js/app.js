/**
 * QUADRA ARENA v3.0.0 — Main Application Controller
 * Features:
 * - Play Store 3D Retro-Arcade UI
 * - 56 Collectible 3D-Shaded Characters across 6 Packs
 * - Lexi Duel Better-English Daily Upgrade + 4.2s Meaning Reveal + Next button
 * - Math Blitz Split-Screen 2P + Direct 0-9 Hard Numpad
 * - Tic-Tac-Toe (Classic, Infinity No-Draw, Ultimate 9x9) & Custom Rectangular Dot Dash
 */

import {
  APP_VERSION,
  GAME_MODES,
  GAME_META,
  TTT_VARIANTS,
  TIME_ATTACK_CONFIG,
  DOT_DASH_CONFIG,
  MATH_BLITZ_CONFIG,
  LEXI_DUEL_CONFIG,
  AI_DIFFICULTIES,
} from './config.js';
import { icon } from './icons.js';
import { themeEngine } from './themes.js';
import { MASCOT_PACKS, MASCOT_LIST, MASCOT_SKINS, getMascotsByPack, getMascot, renderMascotHTML } from './mascots.js';
import { soundManager, BGM_TRACKS } from './sound.js';
import { commentary } from './commentary.js';
import { ACHIEVEMENTS, getAchievementPoints } from './achievements.js';
import { profileManager } from './profile.js';
import { MatchTimer } from './timer.js';
import { chooseBeastTacMove, chooseUltimateTacMove, chooseDotDashMove } from './ai.js';
import { BeastTacGame } from './games/beastTac.js';
import { UltimateTacGame } from './games/ultimateTac.js';
import { DotDashGame } from './games/dotDash.js';
import { LANGUAGES, setLanguage, getLanguage, cycleLanguage, t } from './i18n.js';
import { MathBlitzGame, setMathExpansion, getMathStats } from './games/mathBlitz.js';
import { LexiDuelGame, setVocabExpansion, getVocabStats } from './games/lexiDuel.js';
import { onlineService, FRIENDLY_EMOTES } from './online.js';
import { fx } from './fx.js';

const appState = {
  view: 'home',
  selectedGame: GAME_MODES.TIC_TAC_TOE,
  activePackTab: 'kawaii_anime',
  matchConfig: {
    vsAI: true,
    difficulty: 'medium',
    tttVariant: 'classic',
    p1Mascot: 'sakura_chan',
    p2Mascot: 'shiba_kun',
    perMoveSec: 0,
    timeoutRule: 'forfeit',
    dotDashRows: 6,
    dotDashCols: 4,
    mathCategory: ['all'],
    lexiCategory: ['all'],
  },
  activeGame: null,
  activeTimer: null,
  aiTimeoutId: null,
  quizAdvanceId: null,
  lockRefreshIds: [],
  playerTapLockUntil: { p1: 0, p2: 0 },
  meaningBanner: null,
  mathReveal: null,
  pendingWinnerFinalize: false,
  lastAnimatedBtKey: '',
  matchStartTime: 0,
  turnFairness: { starter: 0, lastWinner: null, winStreak: 0 },
  onlineTab: 'rooms',
  onlineBusy: false,
  leaderboardFilter: 'global',
  leaderboardEntries: null,
  leaderboardLoading: false,
  online: {
    active: false,
    room: null,
    role: null,
    myPlayerIdx: 0,
    matchSeq: 0,
    processedMoves: new Set(),
    processedEmotes: new Set(),
    emotesInitialized: false,
    quizDeck: [],
    quizRoundIdx: 0,
    quizRoundSolved: new Set(),
    quizRoundWinners: new Map(),
    quizRevealedRounds: new Set(),
    quizClaimInFlightRound: null,
    createGame: GAME_MODES.TIC_TAC_TOE,
    createTttVariant: 'classic',
    createDotDash: '5x4',
    createDifficulty: 'medium',
    prevOpponentConnected: null,
    prevOpponentLeft: false,
    forfeitHandledSeq: -1,
    victoryModalOpen: false,
    startingMatchSeq: 0,
    startInFlight: false,
    presenceTickId: null,
    turnFairness: { starter: 0, lastWinner: null, winStreak: 0 },
    pendingJoinCode: '',
  },
  networkOffline: typeof navigator !== 'undefined' ? navigator.onLine === false : false,
};

const $ = (id) => document.getElementById(id);

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(title, body = '', durationMs = 3600) {
  const stack = $('toast-stack');
  if (!stack) return;
  const el = document.createElement('div');
  el.className = 'toast-item';
  el.innerHTML = `<div style="font-weight:900;margin-bottom:2px;">${escapeHtml(title)}</div>${
    body ? `<div style="color:var(--text-secondary);font-size:0.78rem;">${escapeHtml(body)}</div>` : ''
  }`;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(-6px)';
    el.style.transition = 'opacity 0.24s ease, transform 0.24s ease';
    setTimeout(() => el.remove(), 250);
  }, durationMs);
}

let _lastFocusedBeforeModal = null;
function _handleModalKeydown(e) {
  if (e.key === 'Escape') {
    closeModal();
    return;
  }
  if (e.key === 'Tab') {
    const dialog = document.querySelector('#modal-root .modal-card');
    if (!dialog) return;
    const focusables = [...dialog.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')];
    if (focusables.length === 0) {
      e.preventDefault();
      dialog.focus();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
}

function closeModal() {
  document.removeEventListener('keydown', _handleModalKeydown);
  const root = $('modal-root');
  if (root) root.innerHTML = '';
  if (_lastFocusedBeforeModal && typeof _lastFocusedBeforeModal.focus === 'function') {
    try { _lastFocusedBeforeModal.focus(); } catch {}
  }
  _lastFocusedBeforeModal = null;
}

function showModal(html) {
  const root = $('modal-root');
  if (!root) return;
  if (!_lastFocusedBeforeModal && document.activeElement instanceof HTMLElement) {
    _lastFocusedBeforeModal = document.activeElement;
  }
  root.innerHTML = `<div class="modal-backdrop" id="modal-backdrop"><div class="modal-card" role="dialog" aria-modal="true" aria-label="Dialog" tabindex="-1">${html}</div></div>`;
  const bd = $('modal-backdrop');
  if (bd) bd.addEventListener('click', (e) => { if (e.target === bd) closeModal(); });
  document.addEventListener('keydown', _handleModalKeydown);
  root.querySelector('.modal-card')?.focus();
}

function showSheetModal(title, subtitle, bodyHtml) {
  const root = $('modal-root');
  if (!root) return;
  const existingBody = root.querySelector('.sheet-modal #sheet-body');
  if (existingBody) {
    const titleEl = root.querySelector('.sheet-title');
    const sameSheet = Boolean(titleEl && titleEl.textContent === title);
    const prevScroll = sameSheet ? existingBody.scrollTop : 0;
    if (titleEl) titleEl.textContent = title;
    const subEl = root.querySelector('.sheet-sub');
    if (subEl) subEl.textContent = subtitle || '';
    existingBody.innerHTML = bodyHtml;
    existingBody.scrollTop = prevScroll;
    return;
  }
  if (!_lastFocusedBeforeModal && document.activeElement instanceof HTMLElement) {
    _lastFocusedBeforeModal = document.activeElement;
  }
  root.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop">
      <div class="modal-card sheet-modal" role="dialog" aria-modal="true" aria-labelledby="sheet-modal-title" tabindex="-1">
        <div class="sheet-header">
          <div>
            <h2 class="sheet-title" id="sheet-modal-title">${escapeHtml(title)}</h2>
            ${subtitle ? `<div class="sheet-sub">${escapeHtml(subtitle)}</div>` : ''}
          </div>
          <button type="button" class="sheet-close-btn" id="sheet-close-btn" aria-label="Close">×</button>
        </div>
        <div class="sheet-body" id="sheet-body">${bodyHtml}</div>
      </div>
    </div>
  `;
  const bd = $('modal-backdrop');
  if (bd) bd.addEventListener('click', (e) => { if (e.target === bd) closeModal(); });
  $('sheet-close-btn')?.addEventListener('click', () => { soundManager.playClick(); closeModal(); });
  document.addEventListener('keydown', _handleModalKeydown);
  root.querySelector('.modal-card')?.focus();
}

function cleanupActiveMatch() {
  if (appState.activeTimer) { appState.activeTimer.stop(); appState.activeTimer = null; }
  if (appState.aiTimeoutId) { clearTimeout(appState.aiTimeoutId); appState.aiTimeoutId = null; }
  if (appState.quizAdvanceId) { clearTimeout(appState.quizAdvanceId); appState.quizAdvanceId = null; }
  appState.lockRefreshIds.forEach((id) => clearTimeout(id));
  appState.lockRefreshIds = [];
  appState.playerTapLockUntil = { p1: 0, p2: 0 };
  appState.meaningBanner = null;
  appState.mathReveal = null;
  appState.pendingWinnerFinalize = false;
}

const SPLIT_TAP_COOLDOWN_MS = 80;
const SPLIT_NUMPAD_COOLDOWN_MS = 40;
function acquireSplitPlayerLock(playerIdx, cooldownMs = SPLIT_TAP_COOLDOWN_MS) {
  const key = playerIdx === 1 ? 'p2' : 'p1';
  const now = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  if (now < appState.playerTapLockUntil[key]) return false;
  appState.playerTapLockUntil[key] = now + cooldownMs;
  return true;
}

function clearQuizLockTimers() {
  appState.lockRefreshIds.forEach((id) => clearTimeout(id));
  appState.lockRefreshIds = [];
}

function syncSplitHalfLockUI(playerIdx, isLocked) {
  const half = document.querySelector(`[data-split-half="${playerIdx}"]`);
  if (!half) return false;
  half.classList.toggle('locked-out', Boolean(isLocked));
  const game = appState.activeGame;
  const shouldDisable = Boolean(isLocked) || !game || game.winner !== null || Boolean(appState.quizAdvanceId);
  half.querySelectorAll('[data-math-opt], [data-math-digit], [data-math-back], [data-math-clear], [data-lexi-opt]').forEach((btn) => {
    btn.disabled = shouldDisable;
    if (shouldDisable) btn.classList.remove('is-pressed');
  });
  return true;
}

function syncMathNumpadDisplay(playerIdx) {
  const display = document.querySelector(`[data-numpad-display="${playerIdx}"]`);
  const game = appState.activeGame;
  if (!display || !game) return false;
  const typed = game.typed?.[playerIdx] || '';
  display.innerHTML = typed ? escapeHtml(typed) : '<span style="opacity:0.35;font-size:0.82rem;">TAP 0–9</span>';
  return true;
}

function isCatActive(current, id) {
  return Array.isArray(current) ? current.includes(id) : current === id;
}

function toggleMultiCat(current, clickedId) {
  if (clickedId === 'all') return ['all'];
  const list = Array.isArray(current) ? current.filter((x) => x !== 'all') : (current && current !== 'all' ? [current] : []);
  const idx = list.indexOf(clickedId);
  if (idx !== -1) list.splice(idx, 1);
  else list.push(clickedId);
  return list.length ? list : ['all'];
}

function updateTurnFairness(tf, winner) {
  if (!tf) return { switched: false, reason: null };
  if (winner === 'draw') {
    tf.starter = tf.starter === 0 ? 1 : 0;
    tf.lastWinner = null;
    tf.winStreak = 0;
    return { switched: true, reason: 'draw' };
  }
  if (winner === 0 || winner === 1) {
    if (tf.lastWinner === winner) {
      tf.winStreak = (tf.winStreak || 0) + 1;
    } else {
      tf.lastWinner = winner;
      tf.winStreak = 1;
    }
    if (tf.winStreak >= 3) {
      tf.starter = winner === 0 ? 1 : 0;
      tf.lastWinner = null;
      tf.winStreak = 0;
      return { switched: true, reason: 'streak_cap' };
    }
    tf.starter = winner;
    return { switched: false, reason: 'winner_keeps' };
  }
  return { switched: false, reason: null };
}

function renderChrome() {
  const p = profileManager.profile;
  if (!p) return;

  const avatarEl = $('hud-avatar');
  if (avatarEl) avatarEl.innerHTML = renderMascotHTML(p.mascotId, { size: 32, skinId: p.skinId });
  const nameEl = $('hud-player-name');
  if (nameEl) nameEl.textContent = p.displayName || 'Arena Challenger';
  const metaEl = $('hud-player-meta');
  if (metaEl) {
    const lvl = Math.max(1, Math.floor((p.stats.wins || 0) / 3) + 1);
    metaEl.textContent = `LV.${lvl} · ${p.stats.wins || 0}W · HEROES`;
  }

  const streakEl = $('top-streak-val');
  if (streakEl) streakEl.textContent = String(p.stats.currentStreak || 0);
  const langCodeEl = $('top-lang-code');
  if (langCodeEl) langCodeEl.textContent = getLanguage().code;
  const audioBtn = $('top-audio-btn');
  if (audioBtn) {
    const muted = Boolean(profileManager.settings.masterMuted);
    audioBtn.innerHTML = icon(muted ? 'volumeOff' : 'volumeOn', 18);
    audioBtn.classList.toggle('muted', muted);
    audioBtn.setAttribute('aria-label', muted ? 'Unmute Sound' : 'Mute Sound');
    audioBtn.title = muted ? 'Sound Off — Tap to Unmute' : 'Sound On — Tap to Mute';
  }
  const settingsBtn = $('top-settings-btn');
  if (settingsBtn) settingsBtn.innerHTML = icon('settings', 19);

  const navRoot = $('bottom-nav-inner');
  if (navRoot) {
    const items = [
      { id: 'home', label: t('nav_play'), ic: 'arena' },
      { id: 'online', label: t('nav_online'), ic: 'globe' },
      { id: 'trophies', label: t('nav_trophies'), ic: 'trophy' },
    ];
    navRoot.innerHTML = items
      .map((it) => {
        const active = appState.view === it.id || (appState.view === 'setup' && it.id === 'home');
        return `<button class="nav-item ${active ? 'active' : ''}" data-nav="${it.id}" type="button" ${active ? 'aria-current="page"' : ''}>${icon(it.ic, 19)}<span>${it.label}</span></button>`;
      })
      .join('');
    navRoot.querySelectorAll('[data-nav]').forEach((btn) => btn.addEventListener('click', () => navigate(btn.dataset.nav)));
  }
}

function navigate(view) {
  soundManager.playClick();
  if (view !== 'play' && appState.view === 'play' && appState.online.active && appState.activeGame && appState.activeGame.winner === null) {
    openLeaveOnlineMatchConfirm();
    return;
  }
  if (view !== 'play') {
    cleanupActiveMatch();
    appState.online.active = false;
  }
  appState.view = view;
  document.addEventListener('pointerdown', () => soundManager.unlock(), { once: true });

  renderChrome();
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

/* ============================================================================
 * VIEW 1: ARENA HOME
 * ============================================================================ */

function renderHome() {
  const p = profileManager.profile;
  const s = p.stats;

  const cardsHtml = Object.values(GAME_META)
    .map((g) => {
      const gs = s.byGame[g.id] || { played: 0, wins: 0 };
      return `
        <button class="game-card" style="--card-accent:${g.cardAccent};" type="button" data-launch-game="${g.id}">
          <div>
            <div class="game-card-top">
              <div class="game-icon-box" style="--card-accent:${g.cardAccent};">${icon(g.icon, 24)}</div>
              <span class="game-badge">${escapeHtml(g.badge)}</span>
            </div>
            <h3>${escapeHtml(g.name)}</h3>
            <p>${escapeHtml(g.description)}</p>
          </div>
          <div class="game-card-foot">
            <span>${gs.wins}W · ${gs.played}G</span>
            <span class="play-pill-cta">${escapeHtml(t('play'))}</span>
          </div>
        </button>
      `;
    })
    .join('');

  return `
    <section class="lobby-banner">
      <div class="lobby-brand-left">
        <div class="brand-mark" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <rect x="2.5" y="2.5" width="8" height="8" rx="2.2" fill="#fff" fill-opacity="0.96"/>
            <rect x="13.5" y="2.5" width="8" height="8" rx="2.2" fill="#fff" fill-opacity="0.7"/>
            <rect x="2.5" y="13.5" width="8" height="8" rx="2.2" fill="#fff" fill-opacity="0.7"/>
            <rect x="13.5" y="13.5" width="8" height="8" rx="2.2" fill="#fff" fill-opacity="0.96"/>
          </svg>
        </div>
        <div style="min-width:0;">
          <h1 class="lobby-title">QUADRA ARENA</h1>
          <p class="lobby-sub">${escapeHtml(t('lobby_sub'))}</p>
        </div>
      </div>
      <button class="btn btn-primary btn-sm" id="quick-play-btn" type="button">${icon('bolt', 15)} ${escapeHtml(t('quick_2p'))}</button>
    </section>

    <section>
      <div class="section-head">
        <h2 class="section-title">${escapeHtml(t('choose_mode'))}</h2>
        <span style="font-size:0.7rem;color:var(--text-muted);font-weight:800;">SOLO · 2P · ONLINE</span>
      </div>
      <div class="games-grid">${cardsHtml}</div>
    </section>

    <section class="lobby-banner" style="margin-top:12px;padding:12px 14px;">
      <div style="display:flex;align-items:center;gap:10px;min-width:0;">
        <div style="width:36px;height:36px;border-radius:11px;display:grid;place-items:center;background:var(--accent-primary-soft);color:var(--accent-primary);flex-shrink:0;">${icon('share', 17)}</div>
        <div style="min-width:0;">
          <div style="font-size:0.86rem;font-weight:900;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Share Quadra Arena</div>
          <div style="font-size:0.71rem;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Play in Browser &amp; Android APK links</div>
        </div>
      </div>
      <button class="btn btn-primary btn-sm" id="home-share-app-btn" type="button">${icon('share', 14)} Share</button>
    </section>
  `;
}

/* ============================================================================
 * VIEW 2: PRE-MATCH SETUP LOBBY
 * ============================================================================ */

function renderPackTabsHtml() {
  return `<div class="seg-group" style="margin-bottom:10px;">
    ${MASCOT_PACKS.map(
      (pk) => `<button type="button" class="seg-btn ${appState.activePackTab === pk.id ? 'active' : ''}" data-pack-tab="${pk.id}">${escapeHtml(pk.name)}</button>`
    ).join('')}
  </div>`;
}

function renderSetup() {
  const g = GAME_META[appState.selectedGame];
  const cfg = appState.matchConfig;
  const p = profileManager.profile;
  const rivalMascot = cfg.p2Mascot;

  return `
    <section class="glass-card setup-card">
      <div class="setup-top-row">
        <button class="btn btn-secondary btn-sm setup-back-btn" id="back-home-btn" type="button">${icon('back', 14)} ${escapeHtml(t('arena'))}</button>
        <div class="setup-title-inline">
          <div class="game-icon-box setup-icon-sm" style="--card-accent:${g.cardAccent};">${icon(g.icon, 18)}</div>
          <h2 class="setup-heading">${escapeHtml(g.name)}</h2>
        </div>
        <span class="game-badge setup-badge-sm">${escapeHtml(g.badge)}</span>
      </div>

      ${
        g.id === GAME_MODES.TIC_TAC_TOE
          ? `<div class="setup-block">
              <div class="setup-label">Evolution</div>
              <div class="seg-group">
                ${TTT_VARIANTS.map((v) => `<button type="button" class="seg-btn ${cfg.tttVariant === v.id ? 'active' : ''}" data-set-ttt="${v.id}">${escapeHtml(v.label)}</button>`).join('')}
              </div>
            </div>`
          : ''
      }

      <div class="setup-block">
        <div class="setup-label">${escapeHtml(t('match_mode'))}</div>
        <div class="seg-group">
          <button type="button" class="seg-btn ${cfg.vsAI ? 'active' : ''}" data-set-vsai="true">${icon('cpu', 13)} ${escapeHtml(t('solo_ai'))}</button>
          <button type="button" class="seg-btn ${!cfg.vsAI ? 'active' : ''}" data-set-vsai="false">${icon('users', 13)} ${escapeHtml(t('local_2p'))}</button>
        </div>
      </div>

      ${
        cfg.vsAI || g.id === GAME_MODES.MATH_BLITZ || g.id === GAME_MODES.LEXI_DUEL
          ? `<div class="setup-block">
              <div class="setup-label">${escapeHtml(t('difficulty'))}${g.id === GAME_MODES.MATH_BLITZ ? ' · <span style="opacity:0.75;font-weight:700;">Hard = Numpad</span>' : ''}</div>
              <div class="seg-group">
                ${AI_DIFFICULTIES.map((d) => `<button type="button" class="seg-btn ${cfg.difficulty === d.id ? 'active' : ''}" data-set-diff="${d.id}">${escapeHtml(t(d.id))}</button>`).join('')}
              </div>
            </div>`
          : ''
      }

      ${
        g.id === GAME_MODES.DOT_DASH
          ? `<div class="setup-block">
              <div class="setup-label">Grid Size · ${cfg.dotDashRows}×${cfg.dotDashCols} (${(cfg.dotDashRows - 1) * (cfg.dotDashCols - 1)} boxes)</div>
              <div class="seg-group">
                ${DOT_DASH_CONFIG.presets.map((pr) => `<button type="button" class="seg-btn ${cfg.dotDashRows === pr.rows && cfg.dotDashCols === pr.cols ? 'active' : ''}" data-dd-preset="${pr.rows}x${pr.cols}">${pr.label}</button>`).join('')}
              </div>
              <div class="setup-sliders-row">
                <label>R: <input type="range" id="dd-rows-slider" min="${DOT_DASH_CONFIG.minRows}" max="${DOT_DASH_CONFIG.maxRows}" value="${cfg.dotDashRows}" /></label>
                <label>C: <input type="range" id="dd-cols-slider" min="${DOT_DASH_CONFIG.minCols}" max="${DOT_DASH_CONFIG.maxCols}" value="${cfg.dotDashCols}" /></label>
              </div>
            </div>`
          : ''
      }

      ${
        g.id === GAME_MODES.MATH_BLITZ
          ? `<div class="setup-block">
              <div class="setup-label">Math Focus <span style="opacity:0.7;font-weight:700;">(multi-select)</span></div>
              <div class="seg-group">
                ${MATH_BLITZ_CONFIG.categories.map((c) => `<button type="button" class="seg-btn ${isCatActive(cfg.mathCategory, c.id) ? 'active' : ''}" data-math-cat="${c.id}">${c.label}</button>`).join('')}
              </div>
            </div>`
          : ''
      }

      ${
        g.id === GAME_MODES.LEXI_DUEL
          ? `<div class="setup-block">
              <div class="setup-label">Vocabulary Mode <span style="opacity:0.7;font-weight:700;">(multi-select)</span></div>
              <div class="seg-group">
                ${LEXI_DUEL_CONFIG.categories.map((c) => `<button type="button" class="seg-btn ${isCatActive(cfg.lexiCategory, c.id) ? 'active' : ''}" data-lexi-cat="${c.id}">${c.label}</button>`).join('')}
              </div>
            </div>`
          : ''
      }

      ${
        g.supportsTimeAttack
          ? `<div class="setup-block">
              <div class="setup-label">${escapeHtml(t('time_attack'))}</div>
              <div class="seg-group">
                ${TIME_ATTACK_CONFIG.perMoveOptions.map((o) => `<button type="button" class="seg-btn ${cfg.perMoveSec === o.seconds ? 'active' : ''}" data-set-time="${o.seconds}">${o.label}</button>`).join('')}
              </div>
            </div>`
          : ''
      }

      <div class="setup-vs-bar setup-vs-compact">
        <div class="setup-vs-side">
          ${renderMascotHTML(p.mascotId, { size: 30, skinId: p.skinId })}
          <div style="min-width:0;">
            <div class="setup-vs-name">${escapeHtml(p.displayName)}</div>
            <div class="setup-vs-role">${escapeHtml(getMascot(p.mascotId).name)}</div>
          </div>
        </div>
        <span style="font-size:0.72rem;font-weight:900;color:var(--accent-gold);">VS</span>
        <div class="setup-vs-side right">
          ${renderMascotHTML(rivalMascot, { size: 30 })}
          <div style="min-width:0;">
            <div class="setup-vs-name">${cfg.vsAI ? 'Arena AI' : 'Player 2'}</div>
            <div class="setup-vs-role">${cfg.vsAI ? cfg.difficulty.toUpperCase() : 'Local Rival'}</div>
          </div>
        </div>
      </div>

      <button class="btn btn-primary setup-start-btn" id="start-match-btn" type="button">${icon('play', 16)} Start Match</button>
    </section>
  `;
}

/* ============================================================================
 * VIEW 3: ACTIVE GAMEPLAY ARENA
 * ============================================================================ */

function getMatchPlayerMascots() {
  const isOnline = appState.online.active && Boolean(appState.online.room);
  const room = appState.online.room;
  const p1Raw = isOnline
    ? (room?.players?.host?.mascotId || appState.matchConfig.p1Mascot)
    : appState.matchConfig.p1Mascot;
  const p2Raw = isOnline
    ? (room?.players?.guest?.mascotId || appState.matchConfig.p2Mascot)
    : appState.matchConfig.p2Mascot;
  const p1Mascot = getMascot(p1Raw) ? p1Raw : 'sakura_chan';
  const p2Mascot = getMascot(p2Raw) ? p2Raw : 'shiba_kun';
  return { p1Mascot, p2Mascot };
}

function renderTttAvatarWithBadge(mascotId, playerIdx, myIdx, { size = 30, skinId = 'classic' } = {}) {
  const ownerCls = playerIdx === myIdx ? 'owner-you' : 'owner-opp';
  const mark = playerIdx === 0 ? 'X' : 'O';
  return `<span class="ttt-header-avatar-wrap ${ownerCls}">${renderMascotHTML(mascotId, { size, skinId })}<span class="ttt-header-badge ${ownerCls}" aria-hidden="true">${mark}</span></span>`;
}

function showVsSplash(p1Name, p2Name, p1Mascot, p2Mascot) {
  soundManager.playVsClash();
  if (typeof document === 'undefined' || document.body.classList.contains('reduced-motion')) return;
  const old = document.getElementById('vs-splash-overlay');
  if (old) old.remove();
  const el = document.createElement('div');
  el.id = 'vs-splash-overlay';
  el.className = 'vs-splash-overlay';
  el.innerHTML = `
    <div class="vs-splash-inner">
      <div class="vs-side left">
        ${renderMascotHTML(p1Mascot, { size: 68 })}
        <div style="font-weight:900;font-size:0.86rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:110px;">${escapeHtml(p1Name)}</div>
      </div>
      <div class="vs-badge">VS</div>
      <div class="vs-side right">
        ${renderMascotHTML(p2Mascot, { size: 68 })}
        <div style="font-weight:900;font-size:0.86rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:110px;">${escapeHtml(p2Name)}</div>
      </div>
    </div>
  `;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 960);
}

function getOpponentPresence(room) {
  if (!room || !onlineService.currentRole) return null;
  const oppRole = onlineService.currentRole === 'host' ? 'guest' : 'host';
  const opp = room.players?.[oppRole];
  if (!opp) return { status: 'reconnecting', label: 'Waiting...', canClaimTimeout: false, oppRole };
  if (opp.left) return { status: 'left', label: 'Left Match', canClaimTimeout: false, oppRole };
  const lastBeat = typeof opp.heartbeatAt === 'number' ? opp.heartbeatAt : (typeof opp.lastSeen === 'number' ? opp.lastSeen : 0);
  const staleMs = lastBeat > 0 ? Math.max(0, onlineService.nowServerMs() - lastBeat) : 0;
  if (opp.connected === false || staleMs > 9500) {
    const downSec = Math.max(1, Math.floor(staleMs / 1000));
    const remSec = Math.max(0, 30 - downSec);
    return {
      status: 'reconnecting',
      label: remSec > 0 ? `Reconnecting (${remSec}s)...` : 'Offline (30s+)',
      canClaimTimeout: staleMs >= 30000 || (opp.connected === false && staleMs >= 25000),
      oppRole,
    };
  }
  return { status: 'online', label: 'Online', canClaimTimeout: false, oppRole };
}

function startPresenceWatcher() {
  stopPresenceWatcher();
  appState.online.presenceTickId = setInterval(() => {
    if (!onlineService.currentRoomCode || !appState.online.room) {
      stopPresenceWatcher();
      return;
    }
    if ((appState.view === 'play' && appState.online.active && !appState.online.victoryModalOpen) || appState.view === 'online') {
      const pres = getOpponentPresence(appState.online.room);
      const pill = document.getElementById('live-opp-presence-pill');
      if (pill && pres) {
        pill.innerHTML = `<span class="presence-dot ${pres.status}"></span>${escapeHtml(pres.label)}`;
      }
      const claimBtn = document.getElementById('claim-timeout-win-btn');
      if (claimBtn && pres) {
        claimBtn.style.display = pres.canClaimTimeout && appState.activeGame?.winner === null ? 'inline-flex' : 'none';
      }
    }
  }, 2000);
}

function stopPresenceWatcher() {
  if (appState.online.presenceTickId) {
    clearInterval(appState.online.presenceTickId);
    appState.online.presenceTickId = null;
  }
}

function openLeaveOnlineMatchConfirm() {
  showModal(`
    <div style="font-size:2.1rem;margin-bottom:8px;">⚠️</div>
    <h2 style="margin:0 0 8px;font-size:1.25rem;font-weight:900;">Leave Online Match?</h2>
    <p style="margin:0 0 18px;font-size:0.84rem;color:var(--text-secondary);">Your opponent will be notified immediately and win by forfeit.</p>
    <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
      <button type="button" class="btn btn-primary btn-sm" id="stay-in-match-btn">Continue Playing</button>
      <button type="button" class="btn btn-danger btn-sm" id="confirm-leave-match-btn">Leave Match</button>
    </div>
  `);
  $('stay-in-match-btn')?.addEventListener('click', () => { soundManager.playClick(); closeModal(); });
  $('confirm-leave-match-btn')?.addEventListener('click', () => {
    soundManager.playClick();
    closeModal();
    exitOnlineRoom(true);
    showToast('Match Forfeited', 'You left the online room.');
    navigate('online');
  });
}

function startMatch(mode, isOnline = false, { skipSplash = false, firstPlayerIdx = null } = {}) {
  cleanupActiveMatch();
  if (!isOnline) {
    appState.online.active = false;
    appState.matchConfig.p1Mascot = profileManager.profile.mascotId;
  }
  appState.selectedGame = mode;
  appState.view = 'play';
  appState.lastAnimatedBtKey = '';
  appState.matchStartTime = Date.now();

  const cfg = appState.matchConfig;

  const starter = isOnline
    ? (firstPlayerIdx === 1 ? 1 : 0)
    : (appState.turnFairness.starter === 1 ? 1 : 0);

  if (mode === GAME_MODES.TIC_TAC_TOE) {
    appState.activeGame = cfg.tttVariant === 'ultimate' ? new UltimateTacGame() : new BeastTacGame(cfg.tttVariant);
    if (cfg.tttVariant === 'ultimate') appState.activeGame.reset(starter);
    else appState.activeGame.reset(starter, cfg.tttVariant);
  } else if (mode === GAME_MODES.DOT_DASH) {
    appState.activeGame = new DotDashGame(cfg.dotDashRows, cfg.dotDashCols);
    appState.activeGame.reset(cfg.dotDashRows, cfg.dotDashCols, starter);
  } else if (mode === GAME_MODES.MATH_BLITZ) {
    appState.activeGame = new MathBlitzGame({ category: cfg.mathCategory, difficulty: cfg.difficulty, vsAI: cfg.vsAI });
  } else if (mode === GAME_MODES.LEXI_DUEL) {
    appState.activeGame = new LexiDuelGame({ category: cfg.lexiCategory, difficulty: cfg.difficulty, vsAI: cfg.vsAI });
  }

  if ((mode === GAME_MODES.TIC_TAC_TOE || mode === GAME_MODES.DOT_DASH) && cfg.perMoveSec > 0) {
    appState.activeTimer = new MatchTimer({
      perMoveSec: cfg.perMoveSec,
      onTick: (t) => updateTimerDOM(t),
      onWarning: () => soundManager.playCountdown(true),
      onMoveTimeout: () => handleBoardTimeout(),
    });
    appState.activeTimer.start();
  }

  if ((mode === GAME_MODES.MATH_BLITZ || mode === GAME_MODES.LEXI_DUEL) && cfg.vsAI) {
    startSoloQuizRoundTimer();
  }

  renderChrome();
  render();
  if (!skipSplash) {
    soundManager.playMatchStart();
    const room = appState.online.room;
    const { p1Mascot, p2Mascot } = getMatchPlayerMascots();
    const p1Name = isOnline ? (room?.players?.host?.displayName || 'Host') : profileManager.profile.displayName;
    const p2Name = isOnline ? (room?.players?.guest?.displayName || 'Guest') : (cfg.vsAI ? `${getMascot(p2Mascot).name} AI` : 'Player 2');
    showVsSplash(p1Name, p2Name, p1Mascot, p2Mascot);
  }

  // If AI gets the first move (fair turn rotation), let AI open cleanly after splash
  if (!isOnline && cfg.vsAI && starter === 1 && (mode === GAME_MODES.TIC_TAC_TOE || mode === GAME_MODES.DOT_DASH)) {
    const delayMs = skipSplash ? 360 : 980;
    appState.aiTimeoutId = setTimeout(() => {
      const g = appState.activeGame;
      if (!g || g.winner !== null || g.currentPlayer !== 1) return;
      if (mode === GAME_MODES.TIC_TAC_TOE) {
        if (cfg.tttVariant === 'ultimate') {
          const mv = chooseUltimateTacMove(g, 1, cfg.difficulty);
          if (mv) handleUltimateCell(mv.boardIdx, mv.cellIdx, true);
        } else {
          const mv = chooseBeastTacMove(g.board, 1, cfg.difficulty, { mode: g.mode, queues: g.queues });
          if (mv !== -1) handleBeastTacCell(mv, true);
        }
      } else if (mode === GAME_MODES.DOT_DASH) {
        const mv = chooseDotDashMove(g, cfg.difficulty);
        if (mv) handleDotDashEdge(mv.type, mv.r, mv.c, true);
      }
    }, delayMs);
  }
}

function startSoloQuizRoundTimer() {
  if (appState.activeTimer) appState.activeTimer.stop();
  const mode = appState.selectedGame;
  const diff = appState.matchConfig.difficulty;
  const sec =
    mode === GAME_MODES.MATH_BLITZ
      ? MATH_BLITZ_CONFIG.singlePlayerTimers[diff] || 7
      : LEXI_DUEL_CONFIG.singlePlayerTimers[diff] || 9;

  appState.activeTimer = new MatchTimer({
    perMoveSec: sec,
    warningThresholdSec: 2.5,
    onTick: (t) => updateTimerDOM(t),
    onWarning: () => soundManager.playCountdown(true),
    onMoveTimeout: () => handleQuizTimeout(),
  });
  appState.activeTimer.start();
}

function updateTimerDOM(t) {
  const textEl = $('timer-text-val');
  const ringEl = $('timer-ring-fg');
  const wrapEl = $('timer-ring-wrap');
  if (!textEl || !ringEl || !wrapEl) return;
  textEl.textContent = `${Math.ceil(t.moveRemaining)}s`;
  const c = 2 * Math.PI * 24;
  ringEl.style.strokeDasharray = `${c}`;
  ringEl.style.strokeDashoffset = `${c * (1 - t.moveProgress)}`;
  wrapEl.classList.toggle('warning', t.isWarning);
}

function handleBoardTimeout() {
  const game = appState.activeGame;
  if (!game || game.winner !== null) return;
  if (appState.matchConfig.timeoutRule === 'skip_random') {
    if (appState.selectedGame === GAME_MODES.TIC_TAC_TOE && appState.matchConfig.tttVariant !== 'ultimate') {
      const m = game.getValidMoves();
      if (m.length) handleBeastTacCell(m[Math.floor(Math.random() * m.length)], true);
    } else if (appState.selectedGame === GAME_MODES.TIC_TAC_TOE) {
      const m = game.getValidMoves();
      if (m.length) {
        const pick = m[Math.floor(Math.random() * m.length)];
        handleUltimateCell(pick.boardIdx, pick.cellIdx, true);
      }
    } else if (appState.selectedGame === GAME_MODES.DOT_DASH) {
      const m = game.getAvailableEdges();
      if (m.length) {
        const pick = m[Math.floor(Math.random() * m.length)];
        handleDotDashEdge(pick.type, pick.r, pick.c, true);
      }
    }
  } else {
    game.forfeitCurrentPlayer();
    finalizeMatch({ timedOut: true });
  }
}

function nextUnsolvedOnlineRoundIdx() {
  const deckLen = appState.online.quizDeck.length || 1;
  for (let i = 0; i < deckLen; i++) {
    if (!appState.online.quizRoundWinners.has(i)) return i;
  }
  return 0;
}

function advanceLexiRoundNow() {
  if (appState.quizAdvanceId) {
    clearTimeout(appState.quizAdvanceId);
    appState.quizAdvanceId = null;
  }
  const game = appState.activeGame;
  clearQuizLockTimers();
  appState.playerTapLockUntil = { p1: 0, p2: 0 };
  appState.meaningBanner = null;
  if (appState.pendingWinnerFinalize || (game && game.winner !== null)) {
    appState.pendingWinnerFinalize = false;
    finalizeMatch();
    return;
  }
  if (!game) return;
  if (appState.online.active && appState.online.quizDeck.length > 0) {
    appState.online.quizRoundIdx = nextUnsolvedOnlineRoundIdx();
    game.currentQuestion = appState.online.quizDeck[appState.online.quizRoundIdx];
    game.round = appState.online.quizRoundIdx + 1;
    render();
    return;
  }
  game.nextQuestion();
  if (appState.matchConfig.vsAI) startSoloQuizRoundTimer();
  render();
}

function handleQuizTimeout() {
  const game = appState.activeGame;
  if (!game || game.winner !== null) return;
  soundManager.playLose();
  const res = game.handleQuestionTimeout();
  if (appState.selectedGame === GAME_MODES.LEXI_DUEL && res.meaningCard) {
    appState.meaningBanner = res.meaningCard;
    appState.pendingWinnerFinalize = res.winner !== null;
    render();
    appState.quizAdvanceId = setTimeout(() => advanceLexiRoundNow(), LEXI_DUEL_CONFIG.meaningReadDurationMs);
    return;
  }
  if (res.missedQuestion) {
    appState.mathReveal = {
      prompt: res.missedQuestion.prompt,
      answer: res.missedQuestion.answer,
      category: 'Time Up',
      winner: null,
    };
    appState.pendingWinnerFinalize = res.winner !== null;
    render();
    appState.quizAdvanceId = setTimeout(() => advanceMathRoundNow(), 4500);
    return;
  }
  render();
}

function renderPlayView() {
  const mode = appState.selectedGame;
  const meta = GAME_META[mode];
  const cfg = appState.matchConfig;
  const p = profileManager.profile;
  const game = appState.activeGame;

  const isOnline = appState.online.active && Boolean(appState.online.room);
  const onlineRoom = appState.online.room;
  const isSplitQuiz = mode === GAME_MODES.MATH_BLITZ || mode === GAME_MODES.LEXI_DUEL;
  const { p1Mascot, p2Mascot } = getMatchPlayerMascots();
  const myIdx = isOnline ? appState.online.myPlayerIdx : 0;
  const p1Skin = myIdx === 0 ? p.skinId : 'classic';
  const p2Skin = myIdx === 1 ? p.skinId : 'classic';
  const isTtt = mode === GAME_MODES.TIC_TAC_TOE;
  const p1Label = isOnline
    ? `${onlineRoom?.players?.host?.displayName || 'Host'}${appState.online.myPlayerIdx === 0 ? ' (You)' : ''}`
    : p.displayName;
  const p2Label = isOnline
    ? `${onlineRoom?.players?.guest?.displayName || 'Guest'}${appState.online.myPlayerIdx === 1 ? ' (You)' : ''}`
    : cfg.vsAI
      ? `${getMascot(p2Mascot).name} AI`
      : 'Player 2';
  const headerTitle =
    mode === GAME_MODES.TIC_TAC_TOE
      ? `${meta.name} · ${TTT_VARIANTS.find((v) => v.id === cfg.tttVariant)?.label}`
      : mode === GAME_MODES.DOT_DASH
      ? `${meta.name} · ${cfg.dotDashRows}×${cfg.dotDashCols}`
      : meta.name;

  if (isSplitQuiz && !cfg.vsAI && !isOnline) {
    return `
      <div class="match-top-strip">
        <button class="btn btn-secondary btn-sm" id="exit-match-btn" type="button">${icon('back', 15)} Exit</button>
        <div style="font-weight:900;font-size:0.84rem;letter-spacing:0.02em;">${escapeHtml(headerTitle)}</div>
        <div style="display:flex;gap:6px;">
          <button class="icon-btn" style="width:34px;height:34px;border-radius:10px;font-weight:900;font-size:0.9rem;" id="match-rules-btn" type="button" aria-label="How to Play" title="How to Play">?</button>
          <button class="icon-btn" style="width:34px;height:34px;border-radius:10px;" id="match-audio-btn" type="button" aria-label="Toggle Audio">${icon(profileManager.settings.masterMuted ? 'volumeOff' : 'volumeOn', 16)}</button>
          <button class="btn btn-secondary btn-sm" id="restart-match-btn" type="button">${icon('reset', 14)}</button>
        </div>
      </div>
      <div class="board-stage">
        ${mode === GAME_MODES.MATH_BLITZ ? renderMathBlitzArena() : renderLexiDuelArena()}
      </div>
    `;
  }

  const isP1Turn = !isSplitQuiz && game.winner === null && game.currentPlayer === 0;
  const isP2Turn = !isSplitQuiz && game.winner === null && game.currentPlayer === 1;

  let p1Sub = getMascot(p1Mascot).name;
  let p2Sub = isOnline ? getMascot(p2Mascot).name : cfg.vsAI ? `${cfg.difficulty.toUpperCase()} AI` : 'Local Rival';
  if (mode === GAME_MODES.DOT_DASH) { p1Sub = `${game.scores[0]} Boxes`; p2Sub = `${game.scores[1]} Boxes`; }
  else if (mode === GAME_MODES.TIC_TAC_TOE && cfg.tttVariant === 'ultimate') {
    const sc = game.getBoardScoreSummary();
    p1Sub = `${sc.p1} Boards`;
    p2Sub = `${sc.p2} Boards`;
  } else if (isSplitQuiz) {
    p1Sub = `Score: ${game.scores[0]} / ${game.targetScore}`;
    p2Sub = isOnline ? `Score: ${game.scores[1]} / ${game.targetScore}` : `AI: ${game.scores[1]} / ${game.targetScore}`;
  }

  const timerHtml =
    appState.activeTimer && appState.activeTimer.isEnabled()
      ? `<div class="timer-ring-wrap" id="timer-ring-wrap">
          <svg viewBox="0 0 58 58"><circle class="timer-ring-bg" cx="29" cy="29" r="24"/><circle class="timer-ring-fg" id="timer-ring-fg" cx="29" cy="29" r="24"/></svg>
          <span class="timer-text" id="timer-text-val">${Math.ceil(appState.activeTimer.moveRemaining)}s</span>
        </div>`
      : `<div style="font-size:0.78rem;font-weight:900;color:var(--accent-gold);">VS</div>`;

  let stageHtml = '';
  if (mode === GAME_MODES.TIC_TAC_TOE) stageHtml = cfg.tttVariant === 'ultimate' ? renderUltimateTacBoard() : renderBeastTacBoard();
  else if (mode === GAME_MODES.DOT_DASH) stageHtml = renderDotDashBoard();
  else if (mode === GAME_MODES.MATH_BLITZ) stageHtml = renderMathBlitzArena();
  else if (mode === GAME_MODES.LEXI_DUEL) stageHtml = renderLexiDuelArena();

  return `
    <div class="match-top-strip">
      <button class="btn btn-secondary btn-sm" id="exit-match-btn" type="button">${icon('back', 15)} Exit</button>
      <div style="font-weight:900;font-size:0.86rem;letter-spacing:0.02em;">${escapeHtml(headerTitle)}</div>
      <div style="display:flex;gap:6px;">
        <button class="icon-btn" style="width:34px;height:34px;border-radius:10px;font-weight:900;font-size:0.9rem;" id="match-rules-btn" type="button" aria-label="How to Play" title="How to Play">?</button>
        <button class="icon-btn" style="width:34px;height:34px;border-radius:10px;" id="match-audio-btn" type="button" aria-label="Toggle Audio">${icon(profileManager.settings.masterMuted ? 'volumeOff' : 'volumeOn', 16)}</button>
        ${isOnline ? '' : `<button class="btn btn-secondary btn-sm" id="restart-match-btn" type="button">${icon('reset', 14)}</button>`}
      </div>
    </div>

    <div class="match-hud">
      <div class="player-badge ${isP1Turn ? 'active-p1' : ''} ${isTtt ? (myIdx === 0 ? 'ttt-owner-you' : 'ttt-owner-opp') : ''}" data-player-badge="0">
        ${isTtt ? renderTttAvatarWithBadge(p1Mascot, 0, myIdx, { size: 30, skinId: p1Skin }) : renderMascotHTML(p1Mascot, { size: 30, skinId: p1Skin })}
        <div style="min-width:0;"><div class="player-name">${escapeHtml(p1Label)}</div><div class="player-sub">${escapeHtml(p1Sub)}</div></div>
      </div>
      ${timerHtml}
      <div class="player-badge right ${isP2Turn ? 'active-p2' : ''} ${isTtt ? (myIdx === 1 ? 'ttt-owner-you' : 'ttt-owner-opp') : ''}" data-player-badge="1">
        ${isTtt ? renderTttAvatarWithBadge(p2Mascot, 1, myIdx, { size: 30, skinId: p2Skin }) : renderMascotHTML(p2Mascot, { size: 30, skinId: p2Skin })}
        <div style="min-width:0;"><div class="player-name">${escapeHtml(p2Label)}</div><div class="player-sub">${escapeHtml(p2Sub)}</div></div>
      </div>
    </div>

    ${
      isOnline
        ? (() => {
            const pres = getOpponentPresence(onlineRoom);
            return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span id="live-turn-status-pill" style="font-size:0.74rem;font-weight:900;padding:4px 10px;border-radius:999px;transition:background-color 0.2s ease, color 0.2s ease;background:${isSplitQuiz || game.currentPlayer === appState.online.myPlayerIdx ? 'rgba(34,197,94,0.18)' : 'rgba(148,163,184,0.14)'};color:${isSplitQuiz || game.currentPlayer === appState.online.myPlayerIdx ? '#4ade80' : 'var(--text-secondary)'};">
                  ${game.winner !== null ? '🏆 Match Complete' : isSplitQuiz ? '⚡ Live Race · First to ' + game.targetScore : game.currentPlayer === appState.online.myPlayerIdx ? '✨ Your Turn!' : "⏳ Opponent's Turn..."}
                </span>
                ${pres ? `<span class="presence-pill" id="live-opp-presence-pill"><span class="presence-dot ${pres.status}"></span>${escapeHtml(pres.label)}</span>` : ''}
                ${appState.networkOffline ? `<span class="presence-pill" style="border-color:#f87171;color:#fca5a5;"><span class="presence-dot left"></span>No Internet</span>` : ''}
                <button type="button" class="btn btn-primary btn-sm" id="claim-timeout-win-btn" style="padding:4px 10px;font-size:0.72rem;display:${pres?.canClaimTimeout && game.winner === null ? 'inline-flex' : 'none'};">🏆 Claim Win</button>
              </div>
              <div style="display:flex;gap:4px;">
                ${FRIENDLY_EMOTES.slice(0, 4).map((em) => `<button type="button" class="btn btn-secondary btn-sm" style="padding:4px 8px;font-size:0.78rem;" data-send-emote="${em.id}" title="${escapeHtml(em.label)}">${em.icon}</button>`).join('')}
              </div>
            </div>`;
          })()
        : ''
    }

    <div class="board-stage ${isP1Turn ? 'turn-p1' : isP2Turn ? 'turn-p2' : ''}">${stageHtml}</div>
  `;
}

/* ---------- BOARDS (TIC-TAC-TOE, ULTIMATE, DOT DASH) ---------- */

function isNeonXOTheme() {
  return themeEngine.activeThemeId === 'neon_brick_glow';
}

function renderNeonXOInner(playerIdx) {
  if (playerIdx === 0) {
    return `
      <g stroke-linecap="round" fill="none">
        <line x1="14" y1="14" x2="50" y2="50" stroke="#2563eb" stroke-width="11" opacity="0.55"/>
        <line x1="50" y1="14" x2="14" y2="50" stroke="#2563eb" stroke-width="11" opacity="0.55"/>
        <line x1="14" y1="14" x2="50" y2="50" stroke="#38bdf8" stroke-width="6.5"/>
        <line x1="50" y1="14" x2="14" y2="50" stroke="#38bdf8" stroke-width="6.5"/>
        <line x1="14" y1="14" x2="50" y2="50" stroke="#f0f9ff" stroke-width="2.6"/>
        <line x1="50" y1="14" x2="14" y2="50" stroke="#f0f9ff" stroke-width="2.6"/>
      </g>
    `;
  }
  return `
    <g fill="none">
      <circle cx="32" cy="32" r="20" stroke="#dc2626" stroke-width="11" opacity="0.55"/>
      <circle cx="32" cy="32" r="20" stroke="#ff3b5c" stroke-width="6.5"/>
      <circle cx="32" cy="32" r="20" stroke="#fff1f2" stroke-width="2.6"/>
    </g>
  `;
}

function renderNeonXOHTML(playerIdx, { size = 64, className = '' } = {}) {
  const cls = playerIdx === 0 ? 'xo-p1' : 'xo-p2';
  return `<svg class="neon-xo-svg ${cls} ${className}" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">${renderNeonXOInner(playerIdx)}</svg>`;
}

function renderBeastTacBoard() {
  const game = appState.activeGame;
  const cfg = appState.matchConfig;
  const p = profileManager.profile;
  const winSet = new Set(game.winLine || []);
  const vanishIdx = game.getNextVanishingIndex(game.currentPlayer);
  const myIdx = appState.online.active ? appState.online.myPlayerIdx : 0;
  const neonMode = isNeonXOTheme();
  const { p1Mascot, p2Mascot } = getMatchPlayerMascots();

  const cells = game.board
    .map((val, idx) => {
      const isMine = val !== null && val === myIdx;
      const isOpp = val !== null && val !== myIdx;
      const ownerCls = isMine ? 'owner-you' : isOpp ? 'owner-opp' : '';
      const markLabel = val === 0 ? 'X' : val === 1 ? 'O' : '';
      const cls = neonMode
        ? (val === 0 ? 'neon-xo-cell xo-p1' : val === 1 ? 'neon-xo-cell xo-p2' : '')
        : (val !== null ? `ttt-owned ${ownerCls}` : '');
      const isWin = winSet.has(idx) ? 'win-cell' : '';
      const isVanish = vanishIdx === idx ? 'vanishing' : '';
      const moveKey = game.lastMove === idx ? `${appState.online.matchSeq || 0}:${game.moveCount || game.board.filter((x) => x !== null).length}:${idx}:${val}` : '';
      const shouldPop = Boolean(moveKey && appState.lastAnimatedBtKey !== moveKey);
      if (shouldPop) appState.lastAnimatedBtKey = moveKey;
      const isNew = shouldPop ? 'pop-in' : '';
      const content =
        val === null ? ''
        : neonMode ? renderNeonXOHTML(val, { size: 64, className: isNew })
        : val === 0 ? renderMascotHTML(p1Mascot, { size: 64, skinId: isMine ? p.skinId : 'classic', className: isNew })
        : renderMascotHTML(p2Mascot, { size: 64, skinId: isMine ? p.skinId : 'classic', className: isNew });
      const badgeHtml = !neonMode && val !== null
        ? `<span class="ttt-cell-badge ${ownerCls}" aria-hidden="true">${markLabel}</span>`
        : '';
      const disabled = val !== null || game.winner !== null || (cfg.vsAI && game.currentPlayer === 1) || (appState.online.active && game.currentPlayer !== appState.online.myPlayerIdx);
      const rowNum = Math.floor(idx / 3) + 1;
      const colNum = (idx % 3) + 1;
      const cellDesc = val === null ? 'Empty' : (isMine ? `Your ${markLabel}` : `Opponent ${markLabel}`);
      return `<button type="button" class="beast-cell ${cls} ${isWin} ${isVanish}" data-bt-cell="${idx}" data-cell-val="${val === null ? '' : val}" data-cell-vanish="${isVanish ? '1' : '0'}" aria-label="Row ${rowNum}, Column ${colNum}, ${cellDesc}" ${disabled ? 'disabled' : ''}>${isVanish ? '<span class="vanish-badge">Next</span>' : ''}${content}${badgeHtml}</button>`;
    })
    .join('');

  let winSvg = '';
  if (game.winLine) {
    const coords = (i) => ({ x: (i % 3) * 100 + 50, y: Math.floor(i / 3) * 100 + 50 });
    const start = coords(game.winLine[0]);
    const end = coords(game.winLine[2]);
    winSvg = `<svg class="win-line-svg" viewBox="0 0 300 300"><line class="win-line-path" x1="${start.x}" y1="${start.y}" x2="${end.x}" y2="${end.y}"/></svg>`;
  }
  return `<div class="beast-board-wrap"><div class="beast-grid">${cells}</div>${winSvg}</div>`;
}

async function submitOnlineMoveReliable(payload) {
  const code = onlineService.currentRoomCode;
  if (!code) return;
  const seq = appState.online.matchSeq || 1;
  const delays = [0, 500, 1200, 2500];
  for (let i = 0; i < delays.length; i++) {
    if (delays[i] > 0) await new Promise((r) => setTimeout(r, delays[i]));
    const res = await onlineService.submitMove(code, payload, seq);
    if (res?.ok) return;
  }
  showToast('Connection Unstable', 'Move sync delayed — check your internet or tap Reconnect.', 3400);
}

function patchBeastTacBoardDOM() {
  const grid = document.querySelector('.beast-grid');
  const wrap = document.querySelector('.beast-board-wrap');
  const game = appState.activeGame;
  if (!grid || !wrap || !game || !Array.isArray(game.board)) return false;

  const cfg = appState.matchConfig;
  const p = profileManager.profile;
  const winSet = new Set(game.winLine || []);
  const vanishIdx = game.getNextVanishingIndex(game.currentPlayer);
  const myIdx = appState.online.active ? appState.online.myPlayerIdx : 0;
  const neonMode = isNeonXOTheme();
  const { p1Mascot, p2Mascot } = getMatchPlayerMascots();

  for (let idx = 0; idx < 9; idx++) {
    const cell = grid.querySelector(`[data-bt-cell="${idx}"]`);
    if (!cell) return false;
    const val = game.board[idx];
    const valStr = val === null ? '' : String(val);
    const prevValStr = cell.dataset.cellVal ?? '';
    const isMine = val !== null && val === myIdx;
    const isOpp = val !== null && val !== myIdx;
    const ownerCls = isMine ? 'owner-you' : isOpp ? 'owner-opp' : '';
    const isWin = winSet.has(idx);
    const isVanish = vanishIdx === idx;
    const disabled =
      val !== null ||
      game.winner !== null ||
      (cfg.vsAI && game.currentPlayer === 1) ||
      (appState.online.active && game.currentPlayer !== appState.online.myPlayerIdx);

    cell.disabled = disabled;
    const rowNum = Math.floor(idx / 3) + 1;
    const colNum = (idx % 3) + 1;
    const markLbl = val === 0 ? 'X' : val === 1 ? 'O' : '';
    cell.setAttribute('aria-label', `Row ${rowNum}, Column ${colNum}, ${val === null ? 'Empty' : (isMine ? `Your ${markLbl}` : `Opponent ${markLbl}`)}`);
    cell.classList.toggle('ttt-owned', !neonMode && val !== null);
    cell.classList.toggle('owner-you', !neonMode && isMine);
    cell.classList.toggle('owner-opp', !neonMode && isOpp);
    cell.classList.toggle('neon-xo-cell', neonMode && val !== null);
    cell.classList.toggle('xo-p1', neonMode && val === 0);
    cell.classList.toggle('xo-p2', neonMode && val === 1);
    cell.classList.toggle('win-cell', isWin);
    cell.classList.toggle('vanishing', isVanish);

    // Only touch inner avatar DOM if the piece in this cell actually changed (zero flicker on existing pieces!)
    if (prevValStr !== valStr) {
      cell.dataset.cellVal = valStr;
      if (val === null) {
        cell.innerHTML = '';
      } else {
        const markLabel = val === 0 ? 'X' : 'O';
        const moveKey = `${appState.online.matchSeq || 0}:${game.moveCount || game.board.filter((x) => x !== null).length}:${idx}:${val}`;
        const shouldPop = game.lastMove === idx && appState.lastAnimatedBtKey !== moveKey;
        if (shouldPop) appState.lastAnimatedBtKey = moveKey;
        const popCls = shouldPop ? 'pop-in' : '';
        const content = neonMode
          ? renderNeonXOHTML(val, { size: 64, className: popCls })
          : val === 0
            ? renderMascotHTML(p1Mascot, { size: 64, skinId: isMine ? p.skinId : 'classic', className: popCls })
            : renderMascotHTML(p2Mascot, { size: 64, skinId: isMine ? p.skinId : 'classic', className: popCls });
        const badgeHtml = !neonMode ? `<span class="ttt-cell-badge ${ownerCls}" aria-hidden="true">${markLabel}</span>` : '';
        cell.innerHTML = `${isVanish ? '<span class="vanish-badge">Next</span>' : ''}${content}${badgeHtml}`;
      }
      cell.dataset.cellVanish = isVanish ? '1' : '0';
    } else {
      // Piece unchanged — only toggle the small vanish badge without touching the avatar!
      const prevVanish = cell.dataset.cellVanish === '1';
      if (prevVanish !== isVanish) {
        cell.dataset.cellVanish = isVanish ? '1' : '0';
        const existingBadge = cell.querySelector('.vanish-badge');
        if (isVanish && !existingBadge) {
          const span = document.createElement('span');
          span.className = 'vanish-badge';
          span.textContent = 'Next';
          cell.prepend(span);
        } else if (!isVanish && existingBadge) {
          existingBadge.remove();
        }
      }
    }
  }

  // Update active turn highlights in HUD + board stage without rebuilding header
  const isP1Turn = game.winner === null && game.currentPlayer === 0;
  const isP2Turn = game.winner === null && game.currentPlayer === 1;
  document.querySelector('[data-player-badge="0"]')?.classList.toggle('active-p1', isP1Turn);
  document.querySelector('[data-player-badge="1"]')?.classList.toggle('active-p2', isP2Turn);
  const stage = document.querySelector('.board-stage');
  if (stage) {
    stage.classList.toggle('turn-p1', isP1Turn);
    stage.classList.toggle('turn-p2', isP2Turn);
  }
  const turnPill = $('live-turn-status-pill');
  if (turnPill && appState.online.active) {
    const isMyTurn = game.currentPlayer === appState.online.myPlayerIdx;
    turnPill.textContent = game.winner !== null ? '🏆 Match Complete' : isMyTurn ? '✨ Your Turn!' : "⏳ Opponent's Turn...";
    turnPill.style.background = isMyTurn ? 'rgba(34,197,94,0.18)' : 'rgba(148,163,184,0.14)';
    turnPill.style.color = isMyTurn ? '#4ade80' : 'var(--text-secondary)';
  }

  // Draw win line smoothly if game just ended
  if (game.winLine && !wrap.querySelector('.win-line-svg')) {
    const coords = (i) => ({ x: (i % 3) * 100 + 50, y: Math.floor(i / 3) * 100 + 50 });
    const start = coords(game.winLine[0]);
    const end = coords(game.winLine[2]);
    wrap.insertAdjacentHTML(
      'beforeend',
      `<svg class="win-line-svg" viewBox="0 0 300 300"><line class="win-line-path" x1="${start.x}" y1="${start.y}" x2="${end.x}" y2="${end.y}"/></svg>`
    );
  }
  return true;
}

function handleBeastTacCell(index, bypassLock = false, fromRemote = false, silentReplay = false) {
  const game = appState.activeGame;
  const cfg = appState.matchConfig;
  if (!game || game.winner !== null) return;
  if (appState.online.active && !fromRemote && game.currentPlayer !== appState.online.myPlayerIdx) return;
  if (!bypassLock && appState.activeTimer && !appState.activeTimer.acquireMoveLock()) return;
  const res = game.makeMove(index);
  if (!res.valid) { if (appState.activeTimer) appState.activeTimer.releaseMoveLock(); return; }
  if (appState.online.active && !fromRemote && onlineService.currentRoomCode) {
    const moveId = `bt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    appState.online.processedMoves.add(moveId);
    submitOnlineMoveReliable({ type: 'bt', index, moveId });
  }
  if (!silentReplay) {
    soundManager.playPlace(res.player);
    if (!fromRemote) fx.haptic(12);
    if (!patchBeastTacBoardDOM()) render();
  }
  if (res.winner !== null && !silentReplay) return finalizeMatch();
  if (appState.activeTimer) appState.activeTimer.resetMoveTimer();
  if (cfg.vsAI && game.currentPlayer === 1) {
    appState.aiTimeoutId = setTimeout(() => {
      const aiMove = chooseBeastTacMove(game.board, 1, cfg.difficulty, { mode: game.mode, queues: game.queues });
      if (aiMove !== -1) handleBeastTacCell(aiMove, true);
    }, 340);
  }
}

function renderUltimateTacBoard() {
  const game = appState.activeGame;
  const cfg = appState.matchConfig;
  const p = profileManager.profile;
  const outerWinSet = new Set(game.outerWinLine || []);
  const myIdx = appState.online.active ? appState.online.myPlayerIdx : 0;
  const neonMode = isNeonXOTheme();
  const { p1Mascot, p2Mascot } = getMatchPlayerMascots();

  const miniBoardsHtml = game.boards
    .map((cells, bIdx) => {
      const bWin = game.boardWinners[bIdx];
      const playable = game.isBoardPlayable(bIdx);
      const isTarget = game.winner === null && playable && (game.activeBoard === null || game.activeBoard === bIdx);
      const boardCls = ['mini-board', isTarget ? 'target-active' : '', bWin === 0 ? 'won-p1' : bWin === 1 ? 'won-p2' : bWin === 'draw' ? 'won-draw' : '', outerWinSet.has(bIdx) ? 'outer-win' : ''].join(' ');
      const cellsHtml = cells
        .map((val, cIdx) => {
          const isLast = game.lastMove && game.lastMove.boardIdx === bIdx && game.lastMove.cellIdx === cIdx;
          const isMine = val !== null && val === myIdx;
          const isOpp = val !== null && val !== myIdx;
          const ownerCls = isMine ? 'owner-you' : isOpp ? 'owner-opp' : '';
          const markLabel = val === 0 ? 'X' : val === 1 ? 'O' : '';
          const roleCls = neonMode ? '' : (val !== null ? `ttt-owned ${ownerCls}` : '');
          const canClick = isTarget && val === null && !(cfg.vsAI && game.currentPlayer === 1) && (!appState.online.active || game.currentPlayer === appState.online.myPlayerIdx);
          const content =
            val === null ? ''
            : neonMode ? renderNeonXOHTML(val, { size: 24 })
            : val === 0 ? renderMascotHTML(p1Mascot, { size: 24, skinId: isMine ? p.skinId : 'classic' })
            : renderMascotHTML(p2Mascot, { size: 24, skinId: isMine ? p.skinId : 'classic' });
          const badgeHtml = !neonMode && val !== null
            ? `<span class="ttt-mini-badge ${ownerCls}" aria-hidden="true">${markLabel}</span>`
            : '';
          return `<button type="button" class="mini-cell ${roleCls} ${isLast ? 'last-move' : ''}" data-ut-b="${bIdx}" data-ut-c="${cIdx}" ${canClick ? '' : 'disabled'}>${content}${badgeHtml}</button>`;
        })
        .join('');
      let overlay = '';
      if (bWin === 0) {
        const winOwner = myIdx === 0 ? 'owner-you' : 'owner-opp';
        overlay = `<div class="mini-overlay ${!neonMode ? winOwner : ''}">${neonMode ? renderNeonXOHTML(0, { size: 52 }) : `${renderMascotHTML(p1Mascot, { size: 52, skinId: myIdx === 0 ? p.skinId : 'classic' })}<span class="ttt-cell-badge ${winOwner}" aria-hidden="true">X</span>`}</div>`;
      } else if (bWin === 1) {
        const winOwner = myIdx === 1 ? 'owner-you' : 'owner-opp';
        overlay = `<div class="mini-overlay ${!neonMode ? winOwner : ''}">${neonMode ? renderNeonXOHTML(1, { size: 52 }) : `${renderMascotHTML(p2Mascot, { size: 52, skinId: myIdx === 1 ? p.skinId : 'classic' })}<span class="ttt-cell-badge ${winOwner}" aria-hidden="true">O</span>`}</div>`;
      } else if (bWin === 'draw') overlay = `<div class="mini-overlay"><span class="draw-tag">DRAW</span></div>`;
      return `<div class="${boardCls}">${cellsHtml}${overlay}</div>`;
    })
    .join('');

  return `<div class="ultimate-board">${miniBoardsHtml}</div>`;
}

function handleUltimateCell(boardIdx, cellIdx, bypassLock = false, fromRemote = false, silentReplay = false) {
  const game = appState.activeGame;
  const cfg = appState.matchConfig;
  if (!game || game.winner !== null) return;
  if (appState.online.active && !fromRemote && game.currentPlayer !== appState.online.myPlayerIdx) return;
  if (!bypassLock && appState.activeTimer && !appState.activeTimer.acquireMoveLock()) return;
  const res = game.makeMove(boardIdx, cellIdx);
  if (!res.valid) { if (appState.activeTimer) appState.activeTimer.releaseMoveLock(); return; }
  if (appState.online.active && !fromRemote && onlineService.currentRoomCode) {
    const moveId = `ut_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    appState.online.processedMoves.add(moveId);
    submitOnlineMoveReliable({ type: 'ut', boardIdx, cellIdx, moveId });
  }
  if (!silentReplay) {
    if (res.miniBoardJustClosed && res.miniBoardWinner !== 'draw') {
      soundManager.playBoxCapture();
      fx.haptic([18, 28, 22]);
      fx.burst(undefined, undefined, res.player === 0 ? '#a78bfa' : '#fb7185', 18);
      fx.popText('BOARD WON!', res.player === 0 ? '#a78bfa' : '#fb7185');
    } else {
      soundManager.playPlace(res.player);
      if (!fromRemote) fx.haptic(10);
    }
    render();
  }
  if (res.winner !== null && !silentReplay) return finalizeMatch();
  if (appState.activeTimer) appState.activeTimer.resetMoveTimer();
  if (cfg.vsAI && game.currentPlayer === 1) {
    appState.aiTimeoutId = setTimeout(() => {
      const move = chooseUltimateTacMove(game, 1, cfg.difficulty);
      if (move) handleUltimateCell(move.boardIdx, move.cellIdx, true);
    }, 400);
  }
}

function renderDotDashBoard() {
  const game = appState.activeGame;
  const cfg = appState.matchConfig;
  const rows = game.rows;
  const cols = game.cols;
  const pad = 12;
  const step = cols >= 7 ? 54 : cols >= 5 ? 64 : 78;
  const width = pad * 2 + step * (cols - 1);
  const height = pad * 2 + step * (rows - 1);
  const canInteract = game.winner === null && !(cfg.vsAI && game.currentPlayer === 1) && (!appState.online.active || game.currentPlayer === appState.online.myPlayerIdx);
  const p1M = getMascot(cfg.p1Mascot);
  const p2M = getMascot(cfg.p2Mascot);

  let boxesSvg = '';
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const owner = game.boxes[r][c];
      if (owner !== null) {
        const x = pad + c * step + 5;
        const y = pad + r * step + 5;
        const w = step - 10;
        const fill = owner === 0 ? 'var(--p1-bg)' : 'var(--p2-bg)';
        const stroke = owner === 0 ? 'var(--p1-color)' : 'var(--p2-color)';
        const mObj = owner === 0 ? p1M : p2M;
        const neonMode = isNeonXOTheme();
        const iconPad = Math.max(4, Math.round(w * 0.14));
        const iconSz = Math.max(16, w - iconPad * 2);
        const uid = `dd_${r}_${c}_${owner}`;
        const innerMarkup = neonMode ? renderNeonXOInner(owner) : mObj.renderSvg(uid);
        const xoCls = neonMode ? (owner === 0 ? ' class="neon-xo-svg xo-p1"' : ' class="neon-xo-svg xo-p2"') : '';
        boxesSvg += `<rect x="${x}" y="${y}" width="${w}" height="${w}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>
          <svg${xoCls} x="${x + iconPad}" y="${y + iconPad}" width="${iconSz}" height="${iconSz}" viewBox="0 0 64 64">${innerMarkup}</svg>`;
      }
    }
  }
  let edgesSvg = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const owner = game.hEdges[r][c];
      const x1 = pad + c * step;
      const y1 = pad + r * step;
      const isLast = game.lastMove && game.lastMove.type === 'h' && game.lastMove.r === r && game.lastMove.c === c;
      edgesSvg += `<g class="dd-edge-group"><line class="dd-edge-line ${owner === 0 ? 'p1' : owner === 1 ? 'p2' : 'open'} ${isLast ? 'last-edge' : ''}" x1="${x1}" y1="${y1}" x2="${x1 + step}" y2="${y1}"/>${owner === null && canInteract ? `<line class="dd-edge-hit" x1="${x1}" y1="${y1}" x2="${x1 + step}" y2="${y1}" data-dd-type="h" data-dd-r="${r}" data-dd-c="${c}"/>` : ''}</g>`;
    }
  }
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const owner = game.vEdges[r][c];
      const x1 = pad + c * step;
      const y1 = pad + r * step;
      const isLast = game.lastMove && game.lastMove.type === 'v' && game.lastMove.r === r && game.lastMove.c === c;
      edgesSvg += `<g class="dd-edge-group"><line class="dd-edge-line ${owner === 0 ? 'p1' : owner === 1 ? 'p2' : 'open'} ${isLast ? 'last-edge' : ''}" x1="${x1}" y1="${y1}" x2="${x1}" y2="${y1 + step}"/>${owner === null && canInteract ? `<line class="dd-edge-hit" x1="${x1}" y1="${y1}" x2="${x1}" y2="${y1 + step}" data-dd-type="v" data-dd-r="${r}" data-dd-c="${c}"/>` : ''}</g>`;
    }
  }
  let dotsSvg = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      dotsSvg += `<circle cx="${pad + c * step}" cy="${pad + r * step}" r="6" fill="#f8fafc" stroke="var(--accent-primary)" stroke-width="2"/>`;
    }
  }
  return `<div class="dotdash-wrap"><svg class="dotdash-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet">${boxesSvg}${edgesSvg}${dotsSvg}</svg></div>`;
}

function handleDotDashEdge(type, r, c, bypassLock = false, fromRemote = false, silentReplay = false) {
  const game = appState.activeGame;
  const cfg = appState.matchConfig;
  if (!game || game.winner !== null) return;
  if (appState.online.active && !fromRemote && game.currentPlayer !== appState.online.myPlayerIdx) return;
  if (!bypassLock && appState.activeTimer && !appState.activeTimer.acquireMoveLock()) return;
  const res = game.makeMove(type, r, c);
  if (!res.valid) { if (appState.activeTimer) appState.activeTimer.releaseMoveLock(); return; }
  if (appState.online.active && !fromRemote && onlineService.currentRoomCode) {
    const moveId = `dd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    appState.online.processedMoves.add(moveId);
    submitOnlineMoveReliable({ type: 'dd', edgeType: type, r, c, moveId });
  }
  if (!silentReplay) {
    if (res.captured.length > 0) {
      if (res.captured.length >= 2) soundManager.playCombo();
      else soundManager.playBoxCapture();
      fx.haptic([16, 26, 22]);
      const badgeEl = document.querySelector(`[data-player-badge="${res.player}"]`);
      fx.popText(res.captured.length > 1 ? `+${res.captured.length} CHAIN!` : '+1 BOX!', res.player === 0 ? '#38bdf8' : '#f43f5e', badgeEl);
    } else {
      soundManager.playPlace(res.player);
      if (!fromRemote) fx.haptic(10);
    }
    render();
  }
  if (res.winner !== null && !silentReplay) return finalizeMatch();
  if (appState.activeTimer) appState.activeTimer.resetMoveTimer();
  if (cfg.vsAI && game.currentPlayer === 1) {
    appState.aiTimeoutId = setTimeout(() => {
      const move = chooseDotDashMove(game, cfg.difficulty);
      if (move) handleDotDashEdge(move.type, move.r, move.c, true);
    }, 340);
  }
}

/* ---------- MATH BLITZ & LEXI DUEL ---------- */

function renderMathControlsForPlayer(playerIdx) {
  const game = appState.activeGame;
  const q = game.currentQuestion;
  const locked = game.isPlayerLocked(playerIdx);
  const claimPending = appState.online.active && appState.online.quizClaimInFlightRound === appState.online.quizRoundIdx;
  const disabled = locked || claimPending || game.winner !== null || Boolean(appState.quizAdvanceId);

  if (game.isNumpadMode()) {
    const typed = game.typed[playerIdx] || '';
    const keys = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
      .map((d) => `<button type="button" class="numpad-key" data-math-digit="${d}" data-player="${playerIdx}" ${disabled ? 'disabled' : ''}>${d}</button>`)
      .join('');
    return `
      <div class="numpad-readout-row">
        <div class="numpad-display" data-numpad-display="${playerIdx}">${typed ? escapeHtml(typed) : '<span style="opacity:0.35;font-size:0.82rem;">TAP 0–9</span>'}</div>
        <button type="button" class="btn btn-secondary btn-sm" data-math-back="${playerIdx}" ${disabled ? 'disabled' : ''}>${icon('backspace', 16)}</button>
        <button type="button" class="btn btn-secondary btn-sm" data-math-clear="${playerIdx}" ${disabled ? 'disabled' : ''}>C</button>
      </div>
      <div class="numpad-strip">${keys}</div>
    `;
  }
  return `<div class="mcq-grid">${q.options.map((opt) => `<button type="button" class="mcq-btn" data-math-opt="${opt}" data-player="${playerIdx}" ${disabled ? 'disabled' : ''}>${opt}</button>`).join('')}</div>`;
}

function renderMathRevealHtml() {
  const r = appState.mathReveal;
  if (!r) return '';
  const isOnline = appState.online.active && Boolean(appState.online.room);
  const p1Name = isOnline ? (appState.online.room?.players?.host?.displayName || 'Host') : profileManager.profile.displayName;
  const p2Name = isOnline ? (appState.online.room?.players?.guest?.displayName || 'Guest') : (appState.matchConfig.vsAI ? 'AI' : 'Player 2');
  const who = r.winner === 0 ? p1Name : r.winner === 1 ? p2Name : 'Answer';
  return `
    <div class="meaning-card" style="width:100%;">
      <div class="meaning-head">
        <div>
          <span class="meaning-pos">${escapeHtml(r.category || 'Math Blitz')}</span>
          <span class="meaning-upgrade-pill" style="margin-left:8px;">✓ ${escapeHtml(who)}</span>
        </div>
        ${isOnline ? `<span class="meaning-pos">${appState.pendingWinnerFinalize ? 'Match Over!' : 'Next round…'}</span>` : `<button type="button" class="btn btn-primary btn-sm" data-math-next="true">${escapeHtml(t('next'))}</button>`}
      </div>
      <div style="font-size:clamp(1.35rem,5vw,1.9rem);font-weight:900;text-align:center;padding:12px 6px;letter-spacing:0.02em;">
        ${escapeHtml(r.prompt)} = <span style="color:var(--accent-gold);">${escapeHtml(r.answer)}</span>
      </div>
      <div class="meaning-progress"><div class="meaning-progress-fill math-progress-fill"></div></div>
    </div>
  `;
}

function advanceMathRoundNow() {
  if (appState.quizAdvanceId) {
    clearTimeout(appState.quizAdvanceId);
    appState.quizAdvanceId = null;
  }
  const game = appState.activeGame;
  const shouldFinalize = appState.pendingWinnerFinalize;
  clearQuizLockTimers();
  appState.playerTapLockUntil = { p1: 0, p2: 0 };
  appState.mathReveal = null;
  appState.pendingWinnerFinalize = false;
  if (shouldFinalize) return finalizeMatch();
  if (!game) return;
  if (appState.online.active && appState.online.quizDeck.length > 0) {
    appState.online.quizRoundIdx = nextUnsolvedOnlineRoundIdx();
    game.currentQuestion = appState.online.quizDeck[appState.online.quizRoundIdx];
    game.round = appState.online.quizRoundIdx + 1;
    render();
    return;
  }
  game.nextQuestion();
  if (appState.matchConfig.vsAI) startSoloQuizRoundTimer();
  render();
}

function renderMathBlitzArena() {
  const game = appState.activeGame;
  const cfg = appState.matchConfig;
  const q = game.currentQuestion;
  const p1Name = profileManager.profile.displayName;
  const revealHtml = renderMathRevealHtml();

  const questionCard = `<div class="question-box"><div class="q-category">${escapeHtml(q.category)} · Round ${game.round}</div><div class="q-prompt">${escapeHtml(q.prompt)} = ?</div></div>`;

  if (cfg.vsAI || appState.online.active) {
    const myIdx = appState.online.active ? appState.online.myPlayerIdx : 0;
    const body = revealHtml || `${questionCard}${renderMathControlsForPlayer(myIdx)}`;
    return `<div class="split-arena"><div class="split-half bottom-half ${game.isPlayerLocked(myIdx) && !revealHtml ? 'locked-out' : ''}" data-split-half="${myIdx}">${body}</div></div>`;
  }
  const p2Body = revealHtml || `${questionCard}${renderMathControlsForPlayer(1)}`;
  const p1Body = revealHtml || `${questionCard}${renderMathControlsForPlayer(0)}`;
  return `
    <div class="split-arena">
      <div class="split-half top-half ${game.isPlayerLocked(1) && !revealHtml ? 'locked-out' : ''}" data-split-half="1">
        <div style="display:flex;justify-content:space-between;font-size:0.76rem;font-weight:900;color:var(--p2-color);"><span>Player 2</span><span>Score: ${game.scores[1]} / ${game.targetScore}</span></div>
        ${p2Body}
      </div>
      <div class="split-divider">
        <span style="color:var(--p1-color);">${escapeHtml(p1Name)}: ${game.scores[0]}</span>
        <span style="color:var(--text-secondary);">First to ${game.targetScore}</span>
        <span style="color:var(--p2-color);">P2: ${game.scores[1]}</span>
      </div>
      <div class="split-half bottom-half ${game.isPlayerLocked(0) && !revealHtml ? 'locked-out' : ''}" data-split-half="0">
        <div style="display:flex;justify-content:space-between;font-size:0.76rem;font-weight:900;color:var(--p1-color);"><span>${escapeHtml(p1Name)}</span><span>Score: ${game.scores[0]} / ${game.targetScore}</span></div>
        ${p1Body}
      </div>
    </div>
  `;
}

function processMathResult(res, playerIdxFallback = 0) {
  if (!res || !res.accepted) return;
  const pIdx = typeof res.playerIndex === 'number' ? res.playerIndex : playerIdxFallback;
  if (res.pending) {
    soundManager.playClick();
    if (!syncMathNumpadDisplay(pIdx)) render();
    return;
  }
  if (appState.online.active) {
    if (res.correct) {
      const game = appState.activeGame;
      // Never mutate score locally — Firebase server transaction is the single source of truth
      recomputeOnlineQuizScores(game);
      const roundIdx = appState.online.quizRoundIdx;
      const matchSeq = appState.online.matchSeq || 1;
      if (appState.online.quizRoundWinners.has(roundIdx) || appState.online.quizClaimInFlightRound === roundIdx) {
        return;
      }
      appState.online.quizClaimInFlightRound = roundIdx;
      setOnlineQuizButtonsPending(pIdx, true);
      onlineService.claimQuizRound(onlineService.currentRoomCode, matchSeq, roundIdx, appState.online.myPlayerIdx).then((tx) => {
        if (!appState.online.active || (appState.online.matchSeq || 1) !== matchSeq) return;
        if (appState.online.quizClaimInFlightRound === roundIdx) {
          appState.online.quizClaimInFlightRound = null;
        }
        if (tx?.ok && tx.winner && tx.winner.matchSeq === matchSeq && (tx.winner.playerIndex === 0 || tx.winner.playerIndex === 1)) {
          syncOnlineQuizRoundWinners([[roundIdx, tx.winner]]);
        } else if (!appState.online.quizRoundWinners.has(roundIdx)) {
          setOnlineQuizButtonsPending(pIdx, false);
        }
      }).catch(() => {
        if (appState.online.quizClaimInFlightRound === roundIdx) {
          appState.online.quizClaimInFlightRound = null;
          setOnlineQuizButtonsPending(pIdx, false);
        }
      });
    } else {
      soundManager.playErrorBuzz();
      fx.haptic([24, 30, 24]);
      syncMathNumpadDisplay(pIdx);
      if (!syncSplitHalfLockUI(pIdx, true)) render();
      appState.lockRefreshIds.push(setTimeout(() => {
        if (!syncSplitHalfLockUI(pIdx, appState.activeGame?.isPlayerLocked(pIdx))) render();
      }, MATH_BLITZ_CONFIG.wrongPenaltyMs + 40));
    }
    return;
  }
  if (res.correct) {
    clearQuizLockTimers();
    soundManager.playCorrectChime();
    fx.haptic(16);
    fx.burst(undefined, undefined, '#4ade80', 16);
    fx.popText('+1!', '#4ade80');
    if (appState.activeTimer) appState.activeTimer.pause();
    appState.mathReveal = {
      prompt: res.solvedQuestion.prompt,
      answer: res.solvedQuestion.answer,
      category: res.solvedQuestion.category,
      winner: res.playerIndex,
    };
    appState.pendingWinnerFinalize = res.winner !== null;
    render();
    appState.quizAdvanceId = setTimeout(() => advanceMathRoundNow(), 4000);
  } else {
    soundManager.playErrorBuzz();
    syncMathNumpadDisplay(pIdx);
    if (!syncSplitHalfLockUI(pIdx, true)) render();
    appState.lockRefreshIds.push(setTimeout(() => {
      if (!syncSplitHalfLockUI(pIdx, appState.activeGame?.isPlayerLocked(pIdx))) render();
    }, MATH_BLITZ_CONFIG.wrongPenaltyMs + 40));
  }
}

function renderMeaningBannerHtml() {
  const m = appState.meaningBanner;
  if (!m) return '';
  return `
    <div class="meaning-card">
      <div class="meaning-head">
        <div>
          <span class="meaning-word">✓ ${escapeHtml(m.word)}</span>
          <span class="meaning-pos">${escapeHtml(m.pos)}</span>
          ${m.everyday ? `<span class="meaning-upgrade-pill" style="margin-left:8px;">Instead of "${escapeHtml(m.everyday)}"</span>` : ''}
        </div>
        ${appState.online.active ? `<span class="meaning-pos">${appState.pendingWinnerFinalize ? 'Match Over!' : 'Next round…'}</span>` : `<button type="button" class="btn btn-primary btn-sm" data-lexi-next="true">${escapeHtml(t('next'))}</button>`}
      </div>
      <p class="meaning-def">${escapeHtml(m.meaning)}</p>
      ${m.hindi ? `<div class="meaning-hindi">${escapeHtml(t('hindi_label'))}: ${escapeHtml(m.hindi)}</div>` : ''}
      <div class="meaning-meta">
        <span><strong>${escapeHtml(t('synonym'))}:</strong> ${escapeHtml(m.synonym)}</span>
        <span><strong>${escapeHtml(t('antonym'))}:</strong> ${escapeHtml(m.antonym)}</span>
      </div>
      <div class="meaning-progress-track"><div class="meaning-progress-fill"></div></div>
    </div>
  `;
}

function renderLexiOptionsForPlayer(playerIdx) {
  const game = appState.activeGame;
  const q = game.currentQuestion;
  const claimPending = appState.online.active && appState.online.quizClaimInFlightRound === appState.online.quizRoundIdx;
  const disabled = game.isPlayerLocked(playerIdx) || claimPending || game.winner !== null || Boolean(appState.quizAdvanceId);
  return `<div class="mcq-grid">${q.options.map((opt) => `<button type="button" class="mcq-btn" style="font-size:0.92rem;" data-lexi-opt="${escapeHtml(opt)}" data-player="${playerIdx}" ${disabled ? 'disabled' : ''}>${escapeHtml(opt)}</button>`).join('')}</div>`;
}

function renderLexiDuelArena() {
  const game = appState.activeGame;
  const cfg = appState.matchConfig;
  const q = game.currentQuestion;
  const p1Name = profileManager.profile.displayName;
  const meaningHtml = renderMeaningBannerHtml();

  const questionCard = `
    <div class="question-box">
      <div class="q-category">${escapeHtml(q.badge)} · Round ${game.round}</div>
      <div class="q-prompt" style="${q.type === 'spelling' ? 'font-family:var(--font-mono);letter-spacing:0.1em;font-size:clamp(1.1rem,4vw,1.5rem);' : 'font-size:clamp(1.18rem,4.4vw,1.65rem);'}">${escapeHtml(q.prompt)}</div>
      <div class="q-sub">${escapeHtml(q.subPrompt)}</div>
    </div>
  `;

  if (cfg.vsAI || appState.online.active) {
    const myIdx = appState.online.active ? appState.online.myPlayerIdx : 0;
    const body = meaningHtml || `${questionCard}${renderLexiOptionsForPlayer(myIdx)}`;
    return `<div class="split-arena"><div class="split-half bottom-half ${game.isPlayerLocked(myIdx) && !meaningHtml ? 'locked-out' : ''}" data-split-half="${myIdx}">${body}</div></div>`;
  }
  const p2Body = meaningHtml || `${questionCard}${renderLexiOptionsForPlayer(1)}`;
  const p1Body = meaningHtml || `${questionCard}${renderLexiOptionsForPlayer(0)}`;
  return `
    <div class="split-arena">
      <div class="split-half top-half ${game.isPlayerLocked(1) && !meaningHtml ? 'locked-out' : ''}" data-split-half="1">
        <div style="display:flex;justify-content:space-between;font-size:0.76rem;font-weight:900;color:var(--p2-color);"><span>Player 2</span><span>Score: ${game.scores[1]} / ${game.targetScore}</span></div>
        ${p2Body}
      </div>
      <div class="split-divider">
        <span style="color:var(--p1-color);">${escapeHtml(p1Name)}: ${game.scores[0]}</span>
        <span style="color:var(--text-secondary);">First to ${game.targetScore} · Better English</span>
        <span style="color:var(--p2-color);">P2: ${game.scores[1]}</span>
      </div>
      <div class="split-half bottom-half ${game.isPlayerLocked(0) && !meaningHtml ? 'locked-out' : ''}" data-split-half="0">
        <div style="display:flex;justify-content:space-between;font-size:0.76rem;font-weight:900;color:var(--p1-color);"><span>${escapeHtml(p1Name)}</span><span>Score: ${game.scores[0]} / ${game.targetScore}</span></div>
        ${p1Body}
      </div>
    </div>
  `;
}

function handleLexiChoice(playerIdx, chosenOpt) {
  const game = appState.activeGame;
  if (!game || game.winner !== null || appState.quizAdvanceId) return;
  const res = game.submitAnswer(playerIdx, chosenOpt, Date.now());
  if (!res.accepted) return;

  if (appState.online.active) {
    if (res.correct) {
      recomputeOnlineQuizScores(game);
      const roundIdx = appState.online.quizRoundIdx;
      const matchSeq = appState.online.matchSeq || 1;
      if (appState.online.quizRoundWinners.has(roundIdx) || appState.online.quizClaimInFlightRound === roundIdx) {
        return;
      }
      appState.online.quizClaimInFlightRound = roundIdx;
      setOnlineQuizButtonsPending(playerIdx, true);
      onlineService.claimQuizRound(onlineService.currentRoomCode, matchSeq, roundIdx, appState.online.myPlayerIdx).then((tx) => {
        if (!appState.online.active || (appState.online.matchSeq || 1) !== matchSeq) return;
        if (appState.online.quizClaimInFlightRound === roundIdx) {
          appState.online.quizClaimInFlightRound = null;
        }
        if (tx?.ok && tx.winner && tx.winner.matchSeq === matchSeq && (tx.winner.playerIndex === 0 || tx.winner.playerIndex === 1)) {
          syncOnlineQuizRoundWinners([[roundIdx, tx.winner]]);
        } else if (!appState.online.quizRoundWinners.has(roundIdx)) {
          setOnlineQuizButtonsPending(playerIdx, false);
        }
      }).catch(() => {
        if (appState.online.quizClaimInFlightRound === roundIdx) {
          appState.online.quizClaimInFlightRound = null;
          setOnlineQuizButtonsPending(playerIdx, false);
        }
      });
    } else {
      soundManager.playErrorBuzz();
      fx.haptic([24, 30, 24]);
      if (!syncSplitHalfLockUI(playerIdx, true)) render();
      appState.lockRefreshIds.push(setTimeout(() => {
        if (!syncSplitHalfLockUI(playerIdx, appState.activeGame?.isPlayerLocked(playerIdx))) render();
      }, LEXI_DUEL_CONFIG.wrongPenaltyMs + 40));
    }
    return;
  }

  if (res.correct) {
    clearQuizLockTimers();
    soundManager.playCorrectChime();
    fx.haptic(16);
    fx.burst(undefined, undefined, '#4ade80', 16);
    fx.popText('+1!', '#4ade80');
    if (appState.activeTimer) appState.activeTimer.pause();
    appState.meaningBanner = res.meaningCard;
    appState.pendingWinnerFinalize = res.winner !== null;
    render();
    appState.quizAdvanceId = setTimeout(() => advanceLexiRoundNow(), LEXI_DUEL_CONFIG.meaningReadDurationMs);
  } else {
    soundManager.playErrorBuzz();
    if (!syncSplitHalfLockUI(playerIdx, true)) render();
    appState.lockRefreshIds.push(setTimeout(() => {
      if (!syncSplitHalfLockUI(playerIdx, appState.activeGame?.isPlayerLocked(playerIdx))) render();
    }, LEXI_DUEL_CONFIG.wrongPenaltyMs + 40));
  }
}

/* ============================================================================
 * MATCH RESOLUTION, ONLINE, TROPHIES, PROFILE (56 HEROES) & SETTINGS
 * ============================================================================ */

function renderOnlineHandshakeHtml(room) {
  if (!room || !onlineService.currentRole) return '';
  const myRole = onlineService.currentRole;
  const oppRole = myRole === 'host' ? 'guest' : 'host';
  if (room.players?.[oppRole]?.left) {
    return `<div class="rematch-banner" style="border-color:rgba(248,113,113,0.5);background:rgba(248,113,113,0.12);"><div style="font-weight:900;font-size:0.84rem;color:#fca5a5;">🔴 Opponent left the room.</div></div>`;
  }
  const rem = room.rematchRequest;
  if (rem && rem.status === 'pending') {
    if (rem.fromRole === myRole) {
      return `<div class="rematch-banner"><div style="font-weight:900;font-size:0.84rem;">⏳ Rematch Request Sent</div><div style="font-size:0.74rem;color:var(--text-secondary);margin-top:2px;">Waiting for opponent to accept...</div></div>`;
    }
    return `
      <div class="rematch-banner">
        <div style="font-weight:900;font-size:0.88rem;margin-bottom:8px;">⚔️ Opponent wants a Rematch!</div>
        <div style="display:flex;gap:8px;justify-content:center;">
          <button type="button" class="btn btn-primary btn-sm" data-accept-rematch="true">Accept</button>
          <button type="button" class="btn btn-secondary btn-sm" data-decline-rematch="true">Decline</button>
        </div>
      </div>`;
  }
  if (rem && rem.status === 'declined' && rem.fromRole === myRole) {
    return `<div class="rematch-banner" style="border-color:rgba(248,113,113,0.5);background:rgba(248,113,113,0.12);"><div style="font-weight:900;font-size:0.82rem;color:#fca5a5;">Opponent declined the rematch.</div></div>`;
  }

  const prop = room.nextGameProposal;
  if (prop && prop.status === 'pending') {
    const targetName = GAME_META[prop.gameMode]?.name || 'Another Game';
    if (prop.fromRole === myRole) {
      return `<div class="rematch-banner"><div style="font-weight:900;font-size:0.84rem;">🎮 Proposed: ${escapeHtml(targetName)}</div><div style="font-size:0.74rem;color:var(--text-secondary);margin-top:2px;">Waiting for opponent to accept...</div></div>`;
    }
    return `
      <div class="rematch-banner">
        <div style="font-weight:900;font-size:0.88rem;margin-bottom:8px;">🎮 Switch to ${escapeHtml(targetName)}?</div>
        <div style="display:flex;gap:8px;justify-content:center;">
          <button type="button" class="btn btn-primary btn-sm" data-accept-nextgame="true">Play Together</button>
          <button type="button" class="btn btn-secondary btn-sm" data-decline-nextgame="true">Decline</button>
        </div>
      </div>`;
  }
  return '';
}

function bindHandshakeButtons(container) {
  if (!container) return;
  container.querySelectorAll('[data-accept-rematch]').forEach((b) =>
    b.addEventListener('click', async () => {
      soundManager.playClick();
      if (!onlineService.currentRoomCode) return;
      await onlineService.respondRematch(onlineService.currentRoomCode, true);
    })
  );
  container.querySelectorAll('[data-decline-rematch]').forEach((b) =>
    b.addEventListener('click', async () => {
      soundManager.playClick();
      if (!onlineService.currentRoomCode) return;
      await onlineService.respondRematch(onlineService.currentRoomCode, false);
    })
  );
  container.querySelectorAll('[data-accept-nextgame]').forEach((b) =>
    b.addEventListener('click', async () => {
      soundManager.playClick();
      if (!onlineService.currentRoomCode) return;
      await onlineService.respondNextGame(onlineService.currentRoomCode, true);
    })
  );
  container.querySelectorAll('[data-decline-nextgame]').forEach((b) =>
    b.addEventListener('click', async () => {
      soundManager.playClick();
      if (!onlineService.currentRoomCode) return;
      await onlineService.respondNextGame(onlineService.currentRoomCode, false);
    })
  );
}

function refreshVictoryHandshakeSlot() {
  const slot = $('online-handshake-slot');
  if (!slot || !appState.online.room) return;
  slot.innerHTML = renderOnlineHandshakeHtml(appState.online.room);
  bindHandshakeButtons(slot);
}

async function finalizeMatch(extra = {}) {
  const game = appState.activeGame;
  if (!game) return;
  const mode = appState.selectedGame;
  const cfg = appState.matchConfig;
  const meta = GAME_META[mode];
  const remainingSec = appState.activeTimer ? appState.activeTimer.moveRemaining : null;
  const durationSec = Math.max(1, Math.round((Date.now() - appState.matchStartTime) / 1000));
  cleanupActiveMatch();

  const isOnline = appState.online.active;
  const room = appState.online.room;
  const myIdx = isOnline ? appState.online.myPlayerIdx : 0;
  const outcome = extra.forfeitWin ? 'win' : game.winner === myIdx ? 'win' : game.winner === 'draw' ? 'draw' : 'loss';

  // Fair First-Move Rotation (Draw switches starter; 3 consecutive wins rotates starter)
  if ((mode === GAME_MODES.TIC_TAC_TOE || mode === GAME_MODES.DOT_DASH) && !extra.forfeitWin) {
    const tf = isOnline ? appState.online.turnFairness : appState.turnFairness;
    const tfRes = updateTurnFairness(tf, game.winner);
    if (tfRes.switched) {
      soundManager.playTurnSwitch();
    }
  }
  const matchId = `qa_${mode}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  let scoreSummary = '';
  if (extra.forfeitWin) {
    scoreSummary = 'Opponent Left · Win by Forfeit';
    onlineService.clearSessionRoom();
  }
  else if (mode === GAME_MODES.DOT_DASH) scoreSummary = `${game.scores[0]}–${game.scores[1]} (${cfg.dotDashRows}×${cfg.dotDashCols})`;
  else if (mode === GAME_MODES.MATH_BLITZ || mode === GAME_MODES.LEXI_DUEL) scoreSummary = `${game.scores[0]}–${game.scores[1]}`;
  else if (cfg.tttVariant === 'ultimate') { const sc = game.getBoardScoreSummary(); scoreSummary = `${sc.p1}–${sc.p2} boards`; }
  else scoreSummary = `${cfg.tttVariant === 'infinity' ? 'Infinity' : 'Classic'} · ${game.moveCount} moves`;

  const rec = await profileManager.recordMatch({
    matchId,
    gameMode: mode,
    variant: mode === GAME_MODES.TIC_TAC_TOE ? cfg.tttVariant : null,
    outcome,
    vsAI: cfg.vsAI,
    opponentType: isOnline ? 'Online' : undefined,
    difficulty: cfg.difficulty,
    scoreSummary,
    timeAttackEnabled: cfg.perMoveSec > 0,
    remainingSec,
    durationSec,
  });
  renderChrome();

  if (rec.newlyUnlocked.length > 0) {
    soundManager.playAchievement();
    rec.newlyUnlocked.forEach((ach, i) => setTimeout(() => showToast(`Achievement Unlocked: ${ach.title}`, `${ach.description} (+${ach.points} pts)`), i * 600));
  }
  if (outcome === 'win') {
    soundManager.playWin();
    fx.confetti(95);
    fx.haptic([24, 40, 24, 40, 50]);
  } else if (outcome === 'loss') {
    soundManager.playLose();
    fx.haptic([40, 30, 40]);
  } else {
    soundManager.playDraw();
  }

  const { p1Mascot, p2Mascot } = getMatchPlayerMascots();
  const modalMyIdx = isOnline ? appState.online.myPlayerIdx : 0;
  const isTttModal = mode === GAME_MODES.TIC_TAC_TOE;
  const p1ModalSkin = modalMyIdx === 0 ? profileManager.profile.skinId : 'classic';
  const p2ModalSkin = modalMyIdx === 1 ? profileManager.profile.skinId : 'classic';
  const heading = outcome === 'win' ? 'VICTORY!' : outcome === 'loss' ? (cfg.vsAI || isOnline ? 'DEFEAT' : 'PLAYER 2 WINS') : 'MATCH DRAWN';
  const p1Name = isOnline ? (room?.players?.host?.displayName || 'Host') : profileManager.profile.displayName;
  const p2Name = isOnline ? (room?.players?.guest?.displayName || 'Guest') : (cfg.vsAI ? `${getMascot(p2Mascot).name} AI` : 'Player 2');
  const mins = Math.floor(durationSec / 60);
  const secs = durationSec % 60;
  const durLabel = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
  const starsHtml = outcome === 'win'
    ? `<div class="victory-stars"><span>⭐</span><span>👑</span><span>⭐</span></div>`
    : outcome === 'draw'
      ? `<div class="victory-stars"><span>🤝</span></div>`
      : `<div class="victory-stars"><span>⚔️</span></div>`;

  appState.online.victoryModalOpen = true;
  showModal(`
    ${starsHtml}
    <div style="font-size:0.74rem;font-weight:900;letter-spacing:0.12em;color:var(--accent-secondary);text-transform:uppercase;">${escapeHtml(meta.name)} · ${escapeHtml(durLabel)}</div>
    <h2 style="margin:4px 0 8px;font-size:1.65rem;font-weight:900;color:${outcome === 'win' ? 'var(--accent-gold)' : 'var(--text-primary)'};">${heading}</h2>
    <div class="victory-duel-row">
      <div style="display:flex;flex-direction:column;align-items:center;gap:4px;">
        ${isTttModal ? renderTttAvatarWithBadge(p1Mascot, 0, modalMyIdx, { size: 46, skinId: p1ModalSkin }) : renderMascotHTML(p1Mascot, { size: 46, skinId: p1ModalSkin })}
        <div style="font-size:0.75rem;font-weight:900;max-width:95px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(p1Name)}</div>
      </div>
      <div style="font-size:0.86rem;font-weight:900;color:var(--accent-gold);">${escapeHtml(scoreSummary)}</div>
      <div style="display:flex;flex-direction:column;align-items:center;gap:4px;">
        ${isTttModal ? renderTttAvatarWithBadge(p2Mascot, 1, modalMyIdx, { size: 46, skinId: p2ModalSkin }) : renderMascotHTML(p2Mascot, { size: 46, skinId: p2ModalSkin })}
        <div style="font-size:0.75rem;font-weight:900;max-width:95px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(p2Name)}</div>
      </div>
    </div>
    ${isOnline ? `<div id="online-handshake-slot">${renderOnlineHandshakeHtml(room)}</div>` : ''}
    ${
      isOnline
        ? `<div id="switch-game-picker" style="display:none;margin-bottom:12px;padding:10px;border-radius:12px;background:rgba(15,23,42,0.65);border:1px solid rgba(148,163,184,0.2);">
            <div style="font-size:0.74rem;font-weight:800;color:var(--text-secondary);margin-bottom:8px;">Pick Next Game Together</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
              ${Object.values(GAME_META).map((g) => `<button type="button" class="btn btn-secondary btn-sm" data-propose-game="${g.id}">${escapeHtml(g.name)}</button>`).join('')}
            </div>
          </div>`
        : ''
    }
    <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
      <button class="btn btn-primary btn-sm" id="modal-rematch-btn" type="button">${icon('reset', 14)} Rematch</button>
      <button class="btn btn-secondary btn-sm" id="modal-switch-btn" type="button">🎮 Switch Game</button>
      <button class="btn btn-secondary btn-sm" id="modal-share-btn" type="button">${icon('share', 14)} Share</button>
      <button class="btn btn-secondary btn-sm" id="modal-home-btn" type="button">Arena</button>
    </div>
  `);

  if (isOnline) bindHandshakeButtons($('online-handshake-slot'));

  $('modal-share-btn')?.addEventListener('click', () => {
    copyTextSafe(`QUADRA ARENA · ${meta.name}: ${heading} (${scoreSummary})`);
    showToast('Result Copied', 'Ready to share.');
  });
  $('modal-home-btn')?.addEventListener('click', () => {
    appState.online.victoryModalOpen = false;
  appState.online.startingMatchSeq = 0;
  stopPresenceWatcher();
    closeModal();
    if (isOnline) exitOnlineRoom(false);
    navigate('home');
  });
  $('modal-switch-btn')?.addEventListener('click', () => {
    soundManager.playClick();
    if (isOnline) {
      const picker = $('switch-game-picker');
      if (picker) picker.style.display = picker.style.display === 'none' ? 'block' : 'none';
    } else {
      appState.online.victoryModalOpen = false;
      closeModal();
      navigate('home');
    }
  });
  document.querySelectorAll('[data-propose-game]').forEach((b) =>
    b.addEventListener('click', async () => {
      soundManager.playClick();
      const targetMode = b.dataset.proposeGame;
      if (!onlineService.currentRoomCode) return;
      const nextCfg = { tttVariant: 'classic', dotDashRows: 5, dotDashCols: 4, difficulty: 'medium' };
      await onlineService.proposeNextGame(onlineService.currentRoomCode, targetMode, nextCfg);
      const picker = $('switch-game-picker');
      if (picker) picker.style.display = 'none';
      showToast('Game Proposed!', `Waiting for opponent to accept ${GAME_META[targetMode]?.name}.`);
    })
  );
  $('modal-rematch-btn')?.addEventListener('click', async () => {
    soundManager.playClick();
    if (isOnline) {
      if (!onlineService.currentRoomCode) return;
      const rem = appState.online.room?.rematchRequest;
      if (rem && rem.status === 'pending' && rem.fromRole !== appState.online.role) {
        await onlineService.respondRematch(onlineService.currentRoomCode, true);
      } else if (rem && rem.status === 'accepted' && appState.online.role === 'host') {
        hostStartOnlineMatch();
      } else {
        await onlineService.requestRematch(onlineService.currentRoomCode);
        showToast('Rematch Requested!', 'Waiting for opponent to accept.');
      }
    } else {
      appState.online.victoryModalOpen = false;
      closeModal();
      startMatch(mode);
    }
  });
}

async function shareQuadraArenaApp() {
  soundManager.playClick();
  const webUrl = 'https://eternity-009.github.io/Quadra-Arena/';
  const apkUrl = 'https://github.com/Eternity-009/Quadra-Arena/releases/latest/download/Quadra.Arena.apk';
  const shareText = [
    '🎮 Play Quadra Arena with me — Tic-Tac-Toe, Dot Dash, Math Blitz & Lexi Duel!',
    '',
    `🌐 Play in Browser: ${webUrl}`,
    `📲 Download Android APK: ${apkUrl}`,
  ].join('\n');
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Quadra Arena', text: shareText });
      return;
    }
  } catch {
    // Fall back to clipboard
  }
  copyTextSafe(shareText);
  showToast('Invite Copied!', 'Play in Browser + APK download links copied.');
}

function copyTextSafe(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  else fallbackCopy(text);
}
function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); } catch {}
  ta.remove();
}

/* ============================================================================
 * REAL-TIME ONLINE MULTIPLAYER ENGINE & LIVE LOBBY
 * ============================================================================ */

function resetOnlineMatchTracking() {
  appState.online.processedMoves = new Set();
  appState.online.quizDeck = [];
  appState.online.quizRoundIdx = 0;
  appState.online.quizRoundSolved = new Set();
  appState.online.quizRoundWinners = new Map();
  appState.online.quizRevealedRounds = new Set();
  appState.online.quizClaimInFlightRound = null;
}

function exitOnlineRoom(forfeitActiveMatch = false) {
  onlineService.leaveRoom({ forfeitActiveMatch });
  appState.online.active = false;
  appState.online.room = null;
  appState.online.role = null;
  appState.online.matchSeq = 0;
  appState.online.startingMatchSeq = 0;
  appState.online.startInFlight = false;
  appState.online.processedEmotes = new Set();
  appState.online.emotesInitialized = false;
  appState.online.prevOpponentConnected = null;
  appState.online.prevOpponentLeft = false;
  appState.online.forfeitHandledSeq = -1;
  appState.online.victoryModalOpen = false;
  appState.online.turnFairness = { starter: 0, lastWinner: null, winStreak: 0 };
  resetOnlineMatchTracking();
}

function generateSyncedQuizDeck(mode, difficulty, count = 30) {
  const g = mode === GAME_MODES.MATH_BLITZ
    ? new MathBlitzGame({ category: ['all'], difficulty, vsAI: false })
    : new LexiDuelGame({ category: ['all'], difficulty, vsAI: false });
  const deck = [];
  for (let i = 0; i < count; i++) {
    deck.push(JSON.parse(JSON.stringify(g.currentQuestion)));
    g.nextQuestion();
  }
  return deck;
}

function setOnlineQuizButtonsPending(playerIdx, pending) {
  const half = document.querySelector(`[data-split-half="${playerIdx}"]`);
  if (!half) return;
  half.querySelectorAll('button[data-math-opt], button[data-lexi-opt], button[data-math-digit], button[data-math-back], button[data-math-clear]').forEach((btn) => {
    btn.disabled = Boolean(pending || appState.activeGame?.isPlayerLocked(playerIdx) || appState.activeGame?.winner !== null || Boolean(appState.quizAdvanceId));
  });
}

function recomputeOnlineQuizScores(game) {
  if (!game) return;
  const scores = [0, 0];
  let winner = null;
  const sorted = [...appState.online.quizRoundWinners.entries()].sort(([a], [b]) => a - b);
  for (const [, wIdx] of sorted) {
    if (winner !== null) break;
    if (wIdx !== 0 && wIdx !== 1) continue;
    scores[wIdx] += 1;
    if (scores[wIdx] >= game.targetScore) {
      winner = wIdx;
    }
  }
  game.scores[0] = scores[0];
  game.scores[1] = scores[1];
  game.winner = winner;
}

function syncOnlineQuizRoundWinners(entries, { silentReplay = false } = {}) {
  const game = appState.activeGame;
  if (!game || !Array.isArray(entries) || entries.length === 0) return false;

  let changed = false;
  let latestChangedRound = null;
  let latestChangedWinner = null;

  const sorted = [...entries]
    .filter(([idx, v]) => Number.isFinite(idx) && v && (v.playerIndex === 0 || v.playerIndex === 1))
    .sort(([a], [b]) => a - b);

  for (const [roundIdx, winObj] of sorted) {
    const prevWinner = appState.online.quizRoundWinners.get(roundIdx);
    if (prevWinner !== winObj.playerIndex) {
      appState.online.quizRoundWinners.set(roundIdx, winObj.playerIndex);
      appState.online.quizRoundSolved.add(roundIdx);
      changed = true;
      latestChangedRound = roundIdx;
      latestChangedWinner = winObj.playerIndex;
    }
  }

  if (!changed) return false;

  if (appState.online.quizClaimInFlightRound !== null && appState.online.quizRoundWinners.has(appState.online.quizClaimInFlightRound)) {
    appState.online.quizClaimInFlightRound = null;
  }

  recomputeOnlineQuizScores(game);

  if (silentReplay) {
    appState.online.quizRoundIdx = nextUnsolvedOnlineRoundIdx();
    const nextQ = appState.online.quizDeck[appState.online.quizRoundIdx];
    if (nextQ) {
      game.currentQuestion = nextQ;
      game.round = appState.online.quizRoundIdx + 1;
    }
    return true;
  }

  if (latestChangedRound === null || latestChangedWinner === null) return true;

  if (appState.quizAdvanceId) {
    clearTimeout(appState.quizAdvanceId);
    appState.quizAdvanceId = null;
  }
  appState.online.quizRoundIdx = latestChangedRound;

  const isMe = latestChangedWinner === appState.online.myPlayerIdx;
  if (!appState.online.quizRevealedRounds.has(latestChangedRound)) {
    appState.online.quizRevealedRounds.add(latestChangedRound);
    if (isMe) {
      soundManager.playBoxCapture();
      fx.haptic(18);
      fx.burst(undefined, undefined, '#4ade80', 18);
      fx.popText('+1 POINT!', '#4ade80');
    } else {
      soundManager.playLose();
      fx.popText('OPPONENT +1', '#fb7185');
    }
  }

  const q = appState.online.quizDeck[latestChangedRound] || game.currentQuestion;
  const room = appState.online.room;
  const winnerName = latestChangedWinner === 0
    ? (room?.players?.host?.displayName || 'Host')
    : (room?.players?.guest?.displayName || 'Guest');

  if (appState.selectedGame === GAME_MODES.MATH_BLITZ) {
    appState.mathReveal = {
      prompt: q.prompt,
      answer: q.answer,
      category: `${winnerName} +1`,
      winner: latestChangedWinner,
    };
    appState.pendingWinnerFinalize = game.winner !== null;
    render();
    appState.quizAdvanceId = setTimeout(() => advanceMathRoundNow(), 2400);
  } else if (appState.selectedGame === GAME_MODES.LEXI_DUEL) {
    appState.meaningBanner = q.entry || null;
    appState.pendingWinnerFinalize = game.winner !== null;
    render();
    appState.quizAdvanceId = setTimeout(() => advanceLexiRoundNow(), 5200);
  }
  return true;
}

function applyOnlineQuizWin(roundIdx, winnerIdx, silentReplay = false) {
  return syncOnlineQuizRoundWinners(
    [[roundIdx, { matchSeq: appState.online.matchSeq || 1, roundIdx, playerIndex: winnerIdx }]],
    { silentReplay }
  );
}

function startOnlineMatchLocal(room, { silentReconnect = false } = {}) {
  appState.online.victoryModalOpen = false;
  closeModal();
  appState.online.active = true;
  appState.online.room = room;
  appState.online.role = onlineService.currentRole;
  appState.online.myPlayerIdx = onlineService.currentRole === 'host' ? 0 : 1;
  appState.online.matchSeq = room.matchSeq || 1;
  appState.online.forfeitHandledSeq = -1;
  resetOnlineMatchTracking();
  if (Array.isArray(room.questions)) {
    appState.online.quizDeck = room.questions;
  }

  const rc = room.config || {};
  appState.matchConfig.vsAI = false;
  appState.matchConfig.perMoveSec = 0;
  appState.matchConfig.tttVariant = rc.tttVariant || 'classic';
  appState.matchConfig.dotDashRows = rc.dotDashRows || 5;
  appState.matchConfig.dotDashCols = rc.dotDashCols || 4;
  appState.matchConfig.difficulty = rc.difficulty || 'medium';
  appState.matchConfig.p1Mascot = room.players?.host?.mascotId || 'sakura_chan';
  appState.matchConfig.p2Mascot = room.players?.guest?.mascotId || 'shiba_kun';

  const fpIdx = room.firstPlayerIdx === 1 ? 1 : 0;
  appState.online.turnFairness.starter = fpIdx;
  if (fpIdx === 1 && !silentReconnect) soundManager.playTurnSwitch();
  startMatch(room.gameMode, true, { skipSplash: silentReconnect, firstPlayerIdx: fpIdx });

  if ((room.gameMode === GAME_MODES.MATH_BLITZ || room.gameMode === GAME_MODES.LEXI_DUEL) && appState.online.quizDeck.length > 0 && appState.activeGame) {
    appState.activeGame.currentQuestion = appState.online.quizDeck[0];
    appState.activeGame.round = 1;
    render();
  }
}

async function hostStartOnlineMatch(override = {}) {
  const room = appState.online.room;
  const code = onlineService.currentRoomCode;
  if (!room || !code || appState.online.startInFlight) return;
  const mode = override.gameMode || room.gameMode;
  const cfg = override.config || room.config || {};
  const nextSeq = (room.matchSeq || 0) + 1;
  if (appState.online.startingMatchSeq >= nextSeq) return;
  appState.online.startingMatchSeq = nextSeq;
  appState.online.startInFlight = true;
  if (appState.view === 'online') render();
  let questions = null;
  if (mode === GAME_MODES.MATH_BLITZ || mode === GAME_MODES.LEXI_DUEL) {
    questions = generateSyncedQuizDeck(mode, cfg.difficulty || 'medium', 30);
  }
  const firstPlayerIdx = appState.online.turnFairness?.starter === 1 ? 1 : 0;
  const res = await onlineService.startOnlineMatch(code, { gameMode: mode, config: cfg, questions, matchSeq: nextSeq, firstPlayerIdx });
  appState.online.startInFlight = false;
  if (!res.ok) {
    appState.online.startingMatchSeq = room.matchSeq || 0;
    const reason = res.busy || res.error === 'ROOMS_BUSY'
      ? 'Server busy — tap Start again in a moment.'
      : 'Connection hiccup — tap Start again.';
    showToast('Could Not Start Match', reason);
    if (appState.view === 'online') render();
    return;
  }
  // Server confirmed! Sync & launch cleanly in lockstep with Guest
  const latestRoom = (await onlineService.syncRoomNow()) || appState.online.room;
  if (latestRoom && latestRoom.status === 'playing' && (latestRoom.matchSeq || 1) > appState.online.matchSeq) {
    startOnlineMatchLocal(latestRoom, { silentReconnect: false });
  }
}

function handleOnlineRoomSnapshot(room) {
  if (!room) {
    if (appState.online.room) {
      exitOnlineRoom(false);
      showToast('Room Closed', 'This online room is no longer active.');
      if (appState.view === 'play') navigate('online');
      else render();
    }
    return;
  }
  const prevRoom = appState.online.room;
  const prevGuest = prevRoom?.players?.guest;
  appState.online.room = room;
  if (room.players?.host?.mascotId) appState.matchConfig.p1Mascot = room.players.host.mascotId;
  if (room.players?.guest?.mascotId) appState.matchConfig.p2Mascot = room.players.guest.mascotId;

  if ((!prevGuest || prevGuest.left) && room.players?.guest && !room.players.guest.left && onlineService.currentRole === 'host') {
    soundManager.playOnlinePing();
    showToast('Opponent Joined!', `${room.players.guest.displayName || 'Friend'} is ready in the lobby.`);
  }

  // Track opponent live presence transitions (Online <-> Reconnecting <-> Left)
  const oppRole = onlineService.currentRole === 'host' ? 'guest' : 'host';
  const opp = room.players?.[oppRole];
  if (opp) {
    const oppName = opp.displayName || 'Opponent';
    if (opp.left && !appState.online.prevOpponentLeft) {
      appState.online.prevOpponentLeft = true;
      soundManager.playLose();
      showToast(`${oppName} Left Room`, 'Your opponent exited the match.');
    } else if (!opp.left) {
      appState.online.prevOpponentLeft = false;
      if (appState.online.prevOpponentConnected === true && opp.connected === false) {
        showToast(`${oppName} Reconnecting...`, 'Waiting for their network to recover.');
      } else if (appState.online.prevOpponentConnected === false && opp.connected === true) {
        soundManager.playOnlinePing();
        showToast(`${oppName} Reconnected!`, 'Back in the arena.');
      }
      appState.online.prevOpponentConnected = opp.connected !== false;
    }
  }

  // Handle opponent voluntary forfeit during active match (works with or without forfeitedBy RTDB field)
  const opponentForfeited =
    (room.forfeitedBy && room.forfeitedBy !== onlineService.currentRole) ||
    (room.status === 'ended' && opp?.left === true);
  if (
    opponentForfeited &&
    appState.online.active &&
    appState.activeGame &&
    appState.activeGame.winner === null &&
    appState.online.forfeitHandledSeq !== (room.matchSeq || 1)
  ) {
    appState.online.forfeitHandledSeq = room.matchSeq || 1;
    appState.activeGame.winner = appState.online.myPlayerIdx;
    finalizeMatch({ forfeitWin: true });
    return;
  }

  // Handle 2-way Rematch & Switch Game acceptance (Host launches next match automatically)
  if (onlineService.currentRole === 'host') {
    if (room.rematchRequest?.status === 'accepted' && prevRoom?.rematchRequest?.status !== 'accepted') {
      hostStartOnlineMatch();
    } else if (room.nextGameProposal?.status === 'accepted' && prevRoom?.nextGameProposal?.status !== 'accepted') {
      hostStartOnlineMatch({ gameMode: room.nextGameProposal.gameMode, config: room.nextGameProposal.config });
    }
  }
  if (room.rematchRequest?.status === 'pending' && room.rematchRequest.fromRole !== onlineService.currentRole && prevRoom?.rematchRequest?.status !== 'pending') {
    soundManager.playOnlinePing();
    showToast('⚔️ Rematch Request!', 'Opponent wants another round.');
  }
  if (room.nextGameProposal?.status === 'pending' && room.nextGameProposal.fromRole !== onlineService.currentRole && prevRoom?.nextGameProposal?.status !== 'pending') {
    soundManager.playOnlinePing();
    const gName = GAME_META[room.nextGameProposal.gameMode]?.name || 'another game';
    showToast('🎮 Switch Game?', `Opponent invited you to play ${gName}.`);
  }

  // Handle live emotes
  if (room.emotes) {
    const emoteEntries = Object.entries(room.emotes);
    if (!appState.online.emotesInitialized) {
      emoteEntries.forEach(([k]) => appState.online.processedEmotes.add(k));
      appState.online.emotesInitialized = true;
    } else {
      emoteEntries.forEach(([k, ev]) => {
        if (appState.online.processedEmotes.has(k)) return;
        appState.online.processedEmotes.add(k);
        if (ev && ev.uid !== onlineService.user?.uid) {
          const em = FRIENDLY_EMOTES.find((x) => x.id === ev.emoteId);
          const sender = ev.role === 'host'
            ? (room.players?.host?.displayName || 'Host')
            : (room.players?.guest?.displayName || 'Guest');
          if (em) {
            soundManager.playClick();
            showToast(`${em.icon} ${sender}`, em.label, 2400);
          }
        }
      });
    }
  } else {
    appState.online.emotesInitialized = true;
  }

  // Launch match when host starts or triggers rematch / switch game (never from unconfirmed optimistic local cache)
  let justReconnected = false;
  const waitHostConfirm = onlineService.currentRole === 'host' && appState.online.startInFlight;
  const targetSeq = room.matchSeq || 1;
  if (!waitHostConfirm && room.status === 'playing' && targetSeq > appState.online.matchSeq) {
    const seqMoves = room.moves ? Object.values(room.moves).filter((mv) => !mv?.matchSeq || mv.matchSeq === targetSeq) : [];
    const seqRounds = room.roundWinners ? Object.values(room.roundWinners).filter((v) => v && v.matchSeq === targetSeq) : [];
    const hasExistingProgress = Boolean(seqMoves.length > 0 || seqRounds.length > 0);
    justReconnected = hasExistingProgress;
    startOnlineMatchLocal(room, { silentReconnect: hasExistingProgress });
  }

  // Apply incoming remote moves chronologically (also replays exact board state on reconnect!)
  if (appState.online.active && room.status === 'playing' && (room.matchSeq || 1) === appState.online.matchSeq) {
    if (room.moves) {
      const sortedMoves = Object.entries(room.moves).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
      for (const [mKey, mv] of sortedMoves) {
        if (mv?.matchSeq && mv.matchSeq !== appState.online.matchSeq) continue;
        if (appState.online.processedMoves.has(mKey)) continue;
        appState.online.processedMoves.add(mKey);
        const p = mv?.payload;
        if (!p) continue;
        if (p.moveId && appState.online.processedMoves.has(p.moveId)) continue;
        if (p.moveId) appState.online.processedMoves.add(p.moveId);

        if (p.type === 'bt' || p.type === 'ut' || p.type === 'dd') {
          const expectedIdx = mv?.role === 'host' ? 0 : mv?.role === 'guest' ? 1 : null;
          const expectedUid = mv?.role ? room.players?.[mv.role]?.uid : null;
          if (expectedUid && mv?.uid && mv.uid !== expectedUid) continue;
          if (expectedIdx !== null && appState.activeGame && appState.activeGame.currentPlayer !== expectedIdx) continue;
        }
        if (p.type === 'bt') handleBeastTacCell(p.index, true, true, justReconnected);
        else if (p.type === 'ut') handleUltimateCell(p.boardIdx, p.cellIdx, true, true, justReconnected);
        else if (p.type === 'dd') handleDotDashEdge(p.edgeType, p.r, p.c, true, true, justReconnected);
        else if (p.type === 'quiz_win') applyOnlineQuizWin(p.roundIdx, p.playerIndex, justReconnected);
      }
      if (justReconnected) {
        render();
        if (appState.activeGame && appState.activeGame.winner !== null) finalizeMatch();
      }
    }

    // Apply authoritative atomic quiz roundWinners (server-reconciled, zero score drift)
    let quizStateChanged = false;
    if (room.roundWinners) {
      const entries = Object.entries(room.roundWinners)
        .map(([k, v]) => [typeof v?.roundIdx === 'number' ? v.roundIdx : Number(k), v])
        .filter(([idx, v]) => Number.isFinite(idx) && v && v.matchSeq === appState.online.matchSeq)
        .sort(([a], [b]) => a - b);
      quizStateChanged = syncOnlineQuizRoundWinners(entries, { silentReplay: justReconnected });
      if (justReconnected) {
        render();
        if (appState.activeGame && appState.activeGame.winner !== null) finalizeMatch();
      }
    }

    if (appState.online.victoryModalOpen) refreshVictoryHandshakeSlot();
    const prevOpp = prevRoom?.players?.[oppRole];
    const oppPresenceChanged = Boolean(
      opp && (
        Boolean(opp.left) !== Boolean(prevOpp?.left) ||
        (opp.connected !== false) !== (prevOpp?.connected !== false)
      )
    );
    const mascotChanged = Boolean(
      (room.players?.host?.mascotId && room.players.host.mascotId !== prevRoom?.players?.host?.mascotId) ||
      (room.players?.guest?.mascotId && room.players.guest.mascotId !== prevRoom?.players?.guest?.mascotId)
    );
    if (appState.view === 'play' && appState.online.active && !appState.online.victoryModalOpen) {
      if (oppPresenceChanged) updateLivePresencePill();
      // Active match views already update directly on moves/quiz events/reconnect — never destroy DOM on heartbeats or move echoes!
      if (!justReconnected && !mascotChanged && prevRoom?.status === room.status) {
        return;
      }
    }
  } else {
    if (appState.online.victoryModalOpen) refreshVictoryHandshakeSlot();
  }

  if (appState.view === 'online' || (appState.view === 'play' && appState.online.active && !appState.online.victoryModalOpen)) render();
}

function subscribeToActiveRoom(code) {
  appState.online.emotesInitialized = false;
  appState.online.processedEmotes = new Set();
  appState.online.prevOpponentConnected = null;
  appState.online.prevOpponentLeft = false;
  onlineService.subscribeRoom(code, handleOnlineRoomSnapshot);
  startPresenceWatcher();
}

function renderOnlineLobbyCard() {
  const code = onlineService.currentRoomCode;
  const room = appState.online.room || {};
  const role = onlineService.currentRole;
  const host = room.players?.host;
  const guest = room.players?.guest;
  const meta = GAME_META[room.gameMode] || GAME_META[GAME_MODES.TIC_TAC_TOE];
  const rc = room.config || {};
  const subLabel =
    room.gameMode === GAME_MODES.TIC_TAC_TOE
      ? (TTT_VARIANTS.find((v) => v.id === rc.tttVariant)?.label || 'Classic')
      : room.gameMode === GAME_MODES.DOT_DASH
        ? `${rc.dotDashRows || 5}×${rc.dotDashCols || 4} Grid`
        : `${String(rc.difficulty || 'medium').toUpperCase()} Race`;
  const hostStatus = host?.left ? 'left' : host?.connected === false ? 'reconnecting' : 'online';
  const guestStatus = guest?.left ? 'left' : guest?.connected === false ? 'reconnecting' : 'online';

  return `
    <div class="glass-card" style="padding:16px;border-color:var(--accent-primary);">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
        <div>
          <div style="font-size:0.72rem;font-weight:800;color:var(--text-secondary);text-transform:uppercase;letter-spacing:0.08em;">Live Room · ${escapeHtml(meta.name)} (${escapeHtml(subLabel)})</div>
          <div style="font-size:1.55rem;font-weight:900;letter-spacing:0.18em;color:var(--accent-gold);margin-top:2px;">${escapeHtml(code)}</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary btn-sm" id="share-room-invite-btn">${icon('share', 13)} Invite</button>
          <button type="button" class="btn btn-secondary btn-sm" id="copy-room-code-btn">Copy</button>
          <button type="button" class="btn btn-secondary btn-sm" id="leave-room-btn" style="color:#f87171;">Leave</button>
        </div>
      </div>

      ${renderOnlineHandshakeHtml(room)}

      <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;margin-bottom:14px;">
        <div class="glass-card" style="padding:10px;text-align:center;border-color:var(--p1-color);min-width:0;overflow:hidden;">
          <div style="display:flex;justify-content:center;margin-bottom:6px;">${renderMascotHTML(host?.mascotId || 'sakura_chan', { size: 44 })}</div>
          <div style="font-weight:900;font-size:0.86rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(host?.displayName || 'Host')}</div>
          <div style="margin-top:4px;"><span class="presence-pill"><span class="presence-dot ${hostStatus}"></span>HOST</span></div>
        </div>
        <div class="glass-card" style="padding:10px;text-align:center;border-color:${guest && !guest.left ? 'var(--p2-color)' : 'rgba(148,163,184,0.22)'};min-width:0;overflow:hidden;">
          ${
            guest && !guest.left
              ? `<div style="display:flex;justify-content:center;margin-bottom:6px;">${renderMascotHTML(guest.mascotId || 'shiba_kun', { size: 44 })}</div>
                 <div style="font-weight:900;font-size:0.86rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(guest.displayName || 'Guest')}</div>
                 <div style="margin-top:4px;"><span class="presence-pill"><span class="presence-dot ${guestStatus}"></span>${guestStatus === 'reconnecting' ? 'SYNCING' : 'ONLINE'}</span></div>`
              : `<div style="height:44px;display:flex;align-items:center;justify-content:center;font-size:1.5rem;opacity:0.5;margin-bottom:6px;">⏳</div>
                 <div style="font-weight:800;font-size:0.82rem;color:var(--text-secondary);">Waiting for Friend</div>
                 <div style="font-size:0.68rem;color:var(--text-secondary);margin-top:2px;">Share code ${escapeHtml(code)}</div>`
          }
        </div>
      </div>

      ${
        role === 'host'
          ? `<button type="button" class="btn btn-primary" id="start-online-match-btn" style="width:100%;margin-bottom:10px;" ${guest && !guest.left && !appState.online.startInFlight ? '' : 'disabled'}>
              ${appState.online.startInFlight ? '⚡ Syncing & Starting...' : guest && !guest.left ? '⚔️ Start Live Match' : 'Waiting for Friend to Join...'}
            </button>`
          : host?.left
            ? `<div style="text-align:center;padding:10px;border-radius:12px;background:rgba(248,113,113,0.14);border:1px solid rgba(248,113,113,0.4);font-size:0.82rem;font-weight:800;color:#fca5a5;margin-bottom:10px;">
                🔴 Host left the room. Tap Leave to start or join another room.
              </div>`
            : `<div style="text-align:center;padding:10px;border-radius:12px;background:rgba(139,92,246,0.12);font-size:0.82rem;font-weight:800;color:var(--accent-secondary);margin-bottom:10px;">
                Connected! Waiting for Host to start the match...
              </div>`
      }

      <div style="display:flex;justify-content:center;gap:6px;flex-wrap:wrap;">
        ${FRIENDLY_EMOTES.map((em) => `<button type="button" class="btn btn-secondary btn-sm" data-send-emote="${em.id}">${em.icon} ${escapeHtml(em.label)}</button>`).join('')}
      </div>
    </div>
  `;
}

function renderOnlineView() {
  const p = profileManager.profile;
  const inRoom = Boolean(onlineService.currentRoomCode && appState.online.room);
  const savedSession = !inRoom ? onlineService.getSavedSessionRoom() : null;
  const cg = appState.online.createGame;

  let subConfigHtml = '';
  if (cg === GAME_MODES.TIC_TAC_TOE) {
    subConfigHtml = `<select id="online-ttt-variant" class="field-input" style="margin-bottom:10px;">
      ${TTT_VARIANTS.map((v) => `<option value="${v.id}" ${appState.online.createTttVariant === v.id ? 'selected' : ''}>${escapeHtml(v.label)}</option>`).join('')}
    </select>`;
  } else if (cg === GAME_MODES.DOT_DASH) {
    subConfigHtml = `<select id="online-dd-grid" class="field-input" style="margin-bottom:10px;">
      <option value="4x4" ${appState.online.createDotDash === '4x4' ? 'selected' : ''}>4×4 Quick Grid</option>
      <option value="5x4" ${appState.online.createDotDash === '5x4' ? 'selected' : ''}>5×4 Classic Grid</option>
      <option value="6x4" ${appState.online.createDotDash === '6x4' ? 'selected' : ''}>6×4 Arena Grid</option>
    </select>`;
  } else {
    subConfigHtml = `<select id="online-quiz-diff" class="field-input" style="margin-bottom:10px;">
      ${AI_DIFFICULTIES.map((d) => `<option value="${d.id}" ${appState.online.createDifficulty === d.id ? 'selected' : ''}>${escapeHtml(d.label)}</option>`).join('')}
    </select>`;
  }

  return `
    <section class="glass-card">
      <div class="section-head" style="margin-bottom:14px;">
        <div><h2 style="margin:0;font-size:1.2rem;font-weight:900;">Online Arena & Leaderboards</h2></div>
        <div class="seg-group">
          <button type="button" class="seg-btn ${appState.onlineTab === 'rooms' ? 'active' : ''}" data-online-tab="rooms">Rooms</button>
          <button type="button" class="seg-btn ${appState.onlineTab === 'leaderboard' ? 'active' : ''}" data-online-tab="leaderboard">Leaderboard</button>
        </div>
      </div>
      ${
        savedSession
          ? `<div class="reconnect-banner">
              <div>
                <div style="font-weight:900;font-size:0.86rem;color:#4ade80;">⚡ Active Session Found · ${escapeHtml(savedSession.code)}</div>
                <div style="font-size:0.74rem;color:var(--text-secondary);">Tap to jump right back to your exact match position.</div>
              </div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn btn-primary btn-sm" id="reconnect-session-btn" data-code="${escapeHtml(savedSession.code)}">Reconnect</button>
                <button type="button" class="btn btn-secondary btn-sm" id="dismiss-session-btn">Dismiss</button>
              </div>
            </div>`
          : ''
      }
      ${
        appState.onlineBusy
          ? `<div class="glass-card" style="background:rgba(245,158,11,0.12);border-color:var(--accent-gold);margin-bottom:14px;padding:12px 14px;">
              <div style="font-weight:900;color:var(--accent-gold);margin-bottom:3px;">Online Rooms Currently Busy</div>
              <p style="margin:0;font-size:0.8rem;color:var(--text-secondary);">High player traffic right now — please try again in a moment, or enjoy Offline &amp; Local 2P modes!</p>
            </div>`
          : ''
      }
      ${
        appState.onlineTab === 'rooms'
          ? inRoom
            ? renderOnlineLobbyCard()
            : `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px;">
                <div class="glass-card" style="padding:16px;">
                  <h3 style="margin:0 0 8px;font-size:1rem;">Create Private Room</h3>
                  <select id="online-game-select" class="field-input" style="margin-bottom:10px;">${Object.values(GAME_META).map((g) => `<option value="${g.id}" ${cg === g.id ? 'selected' : ''}>${escapeHtml(g.name)}</option>`).join('')}</select>
                  ${subConfigHtml}
                  <button type="button" class="btn btn-primary" id="create-room-btn" style="width:100%;">Create Room</button>
                </div>
                <div class="glass-card" style="padding:16px;">
                  <h3 style="margin:0 0 8px;font-size:1rem;">Join by Code</h3>
                  <input id="join-room-input" class="field-input" maxlength="6" placeholder="Q7K9M2" value="${escapeHtml(appState.online.pendingJoinCode || '')}" style="text-transform:uppercase;letter-spacing:0.15em;font-weight:900;margin-bottom:10px;" />
                  <button type="button" class="btn btn-secondary" id="join-room-btn" style="width:100%;">Join Room</button>
                </div>
              </div>`
          : `<div style="display:flex;flex-direction:column;gap:8px;">
              <div class="history-row" style="border-color:var(--accent-gold);">
                <div style="display:flex;align-items:center;gap:10px;">${renderMascotHTML(p.mascotId, { size: 36, skinId: p.skinId })}<div><div style="font-weight:900;">${escapeHtml(p.displayName)} <span style="font-size:0.68rem;color:var(--accent-gold);">(YOU)</span></div><div style="font-size:0.72rem;color:var(--text-secondary);">${escapeHtml(p.playerId)}</div></div></div>
                <div style="text-align:right;"><div style="font-weight:900;color:var(--accent-gold);">${p.stats.wins} Wins</div><div style="font-size:0.72rem;color:var(--text-secondary);">Best Streak: ${p.stats.bestStreak}</div></div>
              </div>
              ${
                appState.leaderboardLoading
                  ? `<div style="text-align:center;padding:14px;font-size:0.82rem;color:var(--text-secondary);">Loading live global rankings…</div>`
                  : Array.isArray(appState.leaderboardEntries) && appState.leaderboardEntries.length > 0
                    ? appState.leaderboardEntries.map((entry, idx) => `
                        <div class="history-row">
                          <div style="display:flex;align-items:center;gap:10px;">
                            <span style="font-weight:900;width:24px;color:${idx < 3 ? 'var(--accent-gold)' : 'var(--text-secondary)'};">#${idx + 1}</span>
                            ${renderMascotHTML(entry.mascotId || 'sakura_chan', { size: 32 })}
                            <div style="font-weight:800;">${escapeHtml(entry.displayName || 'Challenger')}</div>
                          </div>
                          <div style="font-weight:900;color:var(--accent-secondary);">${entry.score ?? entry.wins ?? 0} pts</div>
                        </div>`).join('')
                    : `<div style="text-align:center;padding:12px;font-size:0.78rem;color:var(--text-secondary);">Play online matches to rank on the verified global leaderboard.</div>`
              }
            </div>`
      }
    </section>
  `;
}

function renderTrophiesView() {
  const p = profileManager.profile;
  const s = p.stats;
  const unlocked = p.unlockedAchievements || {};
  const count = Object.keys(unlocked).length;
  const favId = profileManager.getFavoriteGame();
  const favName = favId && GAME_META[favId] ? GAME_META[favId].name : 'None yet';
  const winRate = s.totalMatches > 0 ? Math.round((s.wins / s.totalMatches) * 100) : 0;
  const history = profileManager.history.slice(0, 12);

  return `
    <section class="glass-card" style="padding:14px;">
      <div class="section-head" style="margin-bottom:8px;">
        <h2 class="section-title">Career Stats</h2>
        <span style="font-size:0.72rem;color:var(--accent-secondary);font-weight:800;">ID: ${escapeHtml(p.playerId)}</span>
      </div>
      <div class="hero-stats-strip" style="margin-top:0;">
        <div class="stat-pill"><div class="stat-val">${s.wins}</div><div class="stat-lbl">Wins</div></div>
        <div class="stat-pill"><div class="stat-val">${winRate}%</div><div class="stat-lbl">Win Rate</div></div>
        <div class="stat-pill"><div class="stat-val">${icon('flame', 15)} ${s.bestStreak}</div><div class="stat-lbl">Streak</div></div>
        <div class="stat-pill"><div class="stat-val" style="font-size:0.82rem;">${escapeHtml(favName)}</div><div class="stat-lbl">Top Mode</div></div>
      </div>
    </section>

    <section class="glass-card">
      <div class="section-head" style="margin-bottom:12px;">
        <div>
          <h2 style="margin:0;font-size:1.1rem;font-weight:900;">Trophies</h2>
          <div style="font-size:0.76rem;color:var(--text-secondary);">${count} / ${ACHIEVEMENTS.length} Unlocked · ${getAchievementPoints(p)} pts</div>
        </div>
        <span class="game-badge">${Math.round((count / ACHIEVEMENTS.length) * 100)}%</span>
      </div>
      <div class="trophy-grid">
        ${ACHIEVEMENTS.map((ach) => {
          const rec = unlocked[ach.id];
          return `<div class="trophy-card ${rec ? 'unlocked' : 'locked'}">
            <div class="trophy-icon">${icon(ach.icon, 20)}</div>
            <div><div style="font-weight:900;font-size:0.84rem;">${escapeHtml(ach.title)} <span style="color:var(--accent-gold);">+${ach.points}</span></div>
            <div style="font-size:0.75rem;color:var(--text-secondary);margin-top:2px;">${escapeHtml(ach.description)}</div></div>
          </div>`;
        }).join('')}
      </div>
    </section>

    <section class="glass-card">
      <div class="section-head"><h3 class="section-title">Recent Matches</h3></div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${
          history.length === 0
            ? '<div style="font-size:0.82rem;color:var(--text-secondary);text-align:center;padding:12px;">No matches recorded yet. Jump into a game!</div>'
            : history.map((h) => `<div class="history-row"><div><div style="font-weight:800;">${escapeHtml(GAME_META[h.gameMode]?.name || h.gameMode)}</div><div style="font-size:0.72rem;color:var(--text-secondary);">${escapeHtml(h.opponentType)} · ${escapeHtml(h.scoreSummary)}</div></div><span class="outcome-tag ${h.outcome}">${h.outcome}</span></div>`).join('')
        }
      </div>
    </section>
  `;
}

function openProfileModal() {
  const p = profileManager.profile;
  const s = p.stats;
  const packChars = getMascotsByPack(appState.activePackTab).length ? getMascotsByPack(appState.activePackTab) : getMascotsByPack(MASCOT_PACKS[0].id);

  const bodyHtml = `
    <div style="display:flex;align-items:center;gap:12px;">
      <div class="avatar-ring" style="width:58px;height:58px;border-radius:18px;">${renderMascotHTML(p.mascotId, { size: 46, skinId: p.skinId })}</div>
      <div style="flex:1;min-width:0;">
        <div style="font-size:0.7rem;color:var(--accent-secondary);font-weight:800;letter-spacing:0.06em;">PLAYER ID: ${escapeHtml(p.playerId)}</div>
        <div style="display:flex;gap:8px;margin-top:6px;">
          <input id="profile-name-input" class="field-input" value="${escapeHtml(p.displayName)}" maxlength="22" />
          <button type="button" class="btn btn-primary btn-sm" id="save-profile-name-btn">Save</button>
        </div>
      </div>
    </div>

    <div>
      <div class="sheet-section-title">Select Hero & Emote (${MASCOT_LIST.length} Collectible)</div>
      ${renderPackTabsHtml()}
      <div class="mascot-grid">
        ${packChars
          .map(
            (m) => `<button type="button" class="mascot-card ${p.mascotId === m.id ? 'active' : ''}" data-profile-mascot="${m.id}">
              ${renderMascotHTML(m.id, { size: 44, skinId: p.skinId })}
              <span>${escapeHtml(m.name)}</span>
            </button>`
          )
          .join('')}
      </div>
    </div>

    <div>
      <div class="sheet-section-title">Aura & Skin Frame</div>
      <div class="mascot-grid">
        ${MASCOT_SKINS.map((sk) => {
          const unlocked = s.wins >= sk.requiredWins;
          return `<button type="button" class="mascot-card ${p.skinId === sk.id ? 'active' : ''}" data-select-skin="${sk.id}" ${unlocked ? '' : 'disabled'} style="${unlocked ? '' : 'opacity:0.45;cursor:not-allowed;'}">
            ${renderMascotHTML(p.mascotId, { size: 40, skinId: sk.id })}
            <span>${escapeHtml(sk.name)}</span>
            <span style="font-size:0.62rem;color:var(--text-secondary);">${unlocked ? 'Unlocked' : sk.unlockHint}</span>
          </button>`;
        }).join('')}
      </div>
    </div>
  `;

  showSheetModal('Player Profile & Heroes', `${p.displayName} · ${s.wins} Wins`, bodyHtml);

  const sheetBody = $('sheet-body');
  if (!sheetBody) return;

  $('save-profile-name-btn')?.addEventListener('click', async () => {
    await profileManager.updateProfile({ displayName: $('profile-name-input')?.value || '' });
    soundManager.playClick();
    renderChrome();
    showToast('Profile Updated', profileManager.profile.displayName);
    openProfileModal();
  });

  sheetBody.querySelectorAll('[data-pack-tab]').forEach((b) =>
    b.addEventListener('click', () => {
      soundManager.playClick();
      appState.activePackTab = b.dataset.packTab;
      openProfileModal();
    })
  );

  sheetBody.querySelectorAll('[data-profile-mascot]').forEach((b) =>
    b.addEventListener('click', async () => {
      soundManager.playClick();
      await profileManager.updateProfile({ mascotId: b.dataset.profileMascot });
      appState.matchConfig.p1Mascot = b.dataset.profileMascot;
      renderChrome();
      openProfileModal();
    })
  );

  sheetBody.querySelectorAll('[data-select-skin]').forEach((b) =>
    b.addEventListener('click', async () => {
      soundManager.playClick();
      await profileManager.updateProfile({ skinId: b.dataset.selectSkin });
      renderChrome();
      openProfileModal();
    })
  );
}

function openRuleBookModal() {
  const rules = [
    { name: 'Tic-Tac-Toe', accent: '#8b5cf6', ic: 'grid', text: t('rules_ttt') },
    { name: 'Dot Dash', accent: '#14b8a6', ic: 'dots', text: t('rules_dd') },
    { name: 'Math Blitz', accent: '#06b6d4', ic: 'math', text: t('rules_mb') },
    { name: 'Lexi Duel', accent: '#f59e0b', ic: 'book', text: t('rules_ld') },
  ];
  const bodyHtml = `
    ${rules
      .map(
        (r) => `
      <div class="rule-card">
        <div class="rule-card-title" style="color:${r.accent};">${icon(r.ic, 17)} <span>${escapeHtml(r.name)}</span></div>
        <p class="rule-card-body">${escapeHtml(r.text)}</p>
      </div>`
      )
      .join('')}
  `;
  showSheetModal(t('rule_book'), t('rule_book_sub'), bodyHtml);
}

function openSettingsModal() {
  const st = profileManager.settings;
  const activeLang = getLanguage();
  const vStats = getVocabStats();
  const musicOn = !st.masterMuted && (st.musicVolume ?? 0.3) > 0;
  const sfxOn = !st.masterMuted && (st.sfxVolume ?? 0.8) > 0;
  const hapticsOn = st.hapticsEnabled !== false;
  const motionOn = Boolean(st.reducedMotion);
  const activeTheme = themeEngine.getThemes().find((th) => th.id === st.themeId) || themeEngine.getThemes()[0];

  const bodyHtml = `
    <div class="pro-quick-stack">
      <button type="button" class="pro-quick-card" id="open-rulebook-btn">
        <span class="pro-quick-left">${icon('book', 18)} <span>${escapeHtml(t('open_rules'))}</span></span>
        <span class="pro-quick-tag">GUIDE</span>
      </button>
      <button type="button" class="pro-quick-card" id="open-stats-shortcut-btn">
        <span class="pro-quick-left">${icon('stats', 18)} <span>Trophies &amp; Stats</span></span>
        <span class="pro-quick-tag">${profileManager.profile?.stats?.wins || 0}W</span>
      </button>
    </div>

    <div class="pro-setting-stack">
      <button type="button" class="pro-setting-row" id="pro-music-row">
        <span class="pro-setting-left">${icon('music', 19)} <span>Music</span></span>
        <span class="pro-status-pill ${musicOn ? 'on' : ''}">${musicOn ? 'On' : 'Off'}</span>
      </button>
      <button type="button" class="pro-setting-row" id="pro-sfx-row">
        <span class="pro-setting-left">${icon('volumeOn', 19)} <span>Sound Effects</span></span>
        <span class="pro-status-pill ${sfxOn ? 'on' : ''}">${sfxOn ? 'On' : 'Off'}</span>
      </button>
      <button type="button" class="pro-setting-row" id="set-haptics-toggle">
        <span class="pro-setting-left">${icon('haptics', 19)} <span>Haptics</span></span>
        <span class="pro-status-pill ${hapticsOn ? 'on' : ''}">${hapticsOn ? 'On' : 'Off'}</span>
      </button>
      <button type="button" class="pro-setting-row" id="set-motion-toggle">
        <span class="pro-setting-left">${icon('bolt', 19)} <span>Reduced Motion</span></span>
        <span class="pro-status-pill ${motionOn ? 'on' : ''}">${motionOn ? 'On' : 'Off'}</span>
      </button>
    </div>

    <div>
      <div class="sheet-section-title">Soundtrack &amp; Mixer</div>
      <div class="seg-group" style="margin-bottom:10px;">
        ${BGM_TRACKS.map((tr) => `<button type="button" class="seg-btn ${(st.musicTrack || 'royal_groove') === tr.id ? 'active' : ''}" data-select-track="${tr.id}">${escapeHtml(tr.name)}</button>`).join('')}
      </div>
      <div class="setting-row"><div><div style="font-weight:800;font-size:0.84rem;">SFX Volume (${Math.round(st.sfxVolume * 100)}%)</div></div><input type="range" id="set-sfx-range" min="0" max="100" value="${Math.round(st.sfxVolume * 100)}" style="width:130px;" /></div>
      <div class="setting-row"><div><div style="font-weight:800;font-size:0.84rem;">Music Volume (${Math.round(st.musicVolume * 100)}%)</div></div><input type="range" id="set-music-range" min="0" max="100" value="${Math.round(st.musicVolume * 100)}" style="width:130px;" /></div>
    </div>

    <div>
      <div class="sheet-section-title" style="display:flex;align-items:center;gap:6px;">${icon('sun', 15)} ${escapeHtml(t('themes_sec'))} · ${escapeHtml(activeTheme?.name || '')}</div>
      <div class="theme-grid">
        ${themeEngine
          .getThemes()
          .map(
            (th) => `<button type="button" class="theme-card ${st.themeId === th.id ? 'active' : ''}" data-select-theme="${th.id}">
              <div class="swatch-row">${th.swatches.map((hex) => `<span class="swatch-dot" style="background:${hex};"></span>`).join('')}</div>
              <div style="font-weight:900;font-size:0.84rem;">${escapeHtml(th.name)}</div>
              <div style="font-size:0.7rem;color:var(--text-secondary);margin-top:2px;">${escapeHtml(th.tagline)}</div>
            </button>`
          )
          .join('')}
      </div>
    </div>

    <div>
      <div class="sheet-section-title" style="display:flex;align-items:center;gap:6px;">${icon('globe', 15)} ${escapeHtml(t('language_sec'))}</div>
      <div class="lang-grid">
        ${LANGUAGES.map(
          (lg) => `<button type="button" class="lang-card ${activeLang.id === lg.id ? 'active' : ''}" data-select-lang="${lg.id}">
            <div>
              <div style="font-weight:900;font-size:0.84rem;">${escapeHtml(lg.native)}</div>
              <div style="font-size:0.68rem;color:var(--text-secondary);">${escapeHtml(lg.name)}</div>
            </div>
            <span class="lang-code-badge">${escapeHtml(lg.code)}</span>
          </button>`
        ).join('')}
      </div>
    </div>

    <div>
      <div class="sheet-section-title">${escapeHtml(t('packs_sec'))}</div>
      <div class="pack-box">
        <div style="font-size:0.78rem;color:var(--text-secondary);font-weight:700;">
          ${vStats.expansionEnabled ? 'Expanded Math & Vocab active · Adaptive review enabled' : 'Adaptive learning active · Tap below to mix in fresh packs'}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:2px;">
          <button type="button" class="btn btn-primary btn-sm" id="update-packs-btn">
            ${icon('download', 14)} ${escapeHtml(vStats.expansionEnabled ? t('packs_updated') : t('update_packs'))}
          </button>
        </div>
      </div>
    </div>

    <div class="pro-setting-stack">
      <button type="button" class="pro-action-row" id="pro-share-app-btn">
        <span class="pro-setting-left">${icon('share', 18)} <span>Share Quadra Arena</span></span>
      </button>
    </div>

    <div>
      <div class="sheet-section-title">Data &amp; Privacy</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <button type="button" class="btn btn-secondary btn-sm" id="export-data-btn">${icon('download', 14)} Export JSON</button>
        <button type="button" class="btn btn-danger btn-sm" id="delete-data-btn">${icon('trash', 14)} Reset Data</button>
      </div>
      <div style="margin-top:12px;font-size:0.72rem;color:var(--text-muted);">Quadra Arena v${APP_VERSION} · Offline-First Mobile PWA</div>
    </div>
  `;

  showSheetModal(t('settings_title'), t('settings_sub'), bodyHtml);

  const sheetBody = $('sheet-body');
  if (!sheetBody) return;

  $('open-rulebook-btn')?.addEventListener('click', () => {
    soundManager.playClick();
    openRuleBookModal();
  });

  $('open-stats-shortcut-btn')?.addEventListener('click', () => {
    soundManager.playClick();
    closeModal();
    navigate('trophies');
  });

  $('pro-music-row')?.addEventListener('click', async () => {
    const cur = profileManager.settings;
    const isCurrentlyOn = !cur.masterMuted && (cur.musicVolume ?? 0.3) > 0;
    if (isCurrentlyOn) {
      await profileManager.updateSettings({ musicVolume: 0 });
    } else {
      soundManager.unlock();
      await profileManager.updateSettings({ masterMuted: false, musicVolume: cur.musicVolume > 0 ? cur.musicVolume : 0.32 });
    }
    soundManager.configure(profileManager.settings);
    if (!isCurrentlyOn) soundManager.playClick();
    renderChrome();
    openSettingsModal();
  });

  $('pro-sfx-row')?.addEventListener('click', async () => {
    const cur = profileManager.settings;
    const isCurrentlyOn = !cur.masterMuted && (cur.sfxVolume ?? 0.8) > 0;
    if (isCurrentlyOn) {
      await profileManager.updateSettings({ sfxVolume: 0 });
    } else {
      soundManager.unlock();
      await profileManager.updateSettings({ masterMuted: false, sfxVolume: cur.sfxVolume > 0 ? cur.sfxVolume : 0.8 });
    }
    soundManager.configure(profileManager.settings);
    if (!isCurrentlyOn) soundManager.playClick();
    renderChrome();
    openSettingsModal();
  });

  $('set-haptics-toggle')?.addEventListener('click', async () => {
    const next = profileManager.settings.hapticsEnabled === false;
    await profileManager.updateSettings({ hapticsEnabled: next });
    fx.hapticsEnabled = next;
    if (next) fx.haptic(18);
    openSettingsModal();
  });

  $('set-motion-toggle')?.addEventListener('click', async () => {
    const next = !profileManager.settings.reducedMotion;
    await profileManager.updateSettings({ reducedMotion: next });
    document.body.classList.toggle('reduced-motion', next);
    openSettingsModal();
  });

  sheetBody.querySelectorAll('[data-select-track]').forEach((b) =>
    b.addEventListener('click', async () => {
      soundManager.unlock();
      soundManager.playClick();
      const mv = profileManager.settings.musicVolume > 0 ? profileManager.settings.musicVolume : 0.32;
      await profileManager.updateSettings({ musicTrack: b.dataset.selectTrack, masterMuted: false, musicVolume: mv });
      soundManager.configure(profileManager.settings);
      renderChrome();
      openSettingsModal();
    })
  );

  $('set-sfx-range')?.addEventListener('input', async (e) => {
    await profileManager.updateSettings({ sfxVolume: Number(e.target.value) / 100, masterMuted: false });
    soundManager.configure(profileManager.settings);
    renderChrome();
  });

  $('set-music-range')?.addEventListener('input', async (e) => {
    await profileManager.updateSettings({ musicVolume: Number(e.target.value) / 100, masterMuted: false });
    soundManager.configure(profileManager.settings);
    renderChrome();
  });

  sheetBody.querySelectorAll('[data-select-theme]').forEach((b) =>
    b.addEventListener('click', async () => {
      soundManager.playClick();
      themeEngine.applyTheme(b.dataset.selectTheme);
      await profileManager.updateSettings({ themeId: b.dataset.selectTheme });
      openSettingsModal();
    })
  );

  sheetBody.querySelectorAll('[data-select-lang]').forEach((b) =>
    b.addEventListener('click', async () => {
      soundManager.playClick();
      const lg = setLanguage(b.dataset.selectLang);
      await profileManager.updateSettings({ language: lg.id });
      renderChrome();
      render();
      openSettingsModal();
      showToast(lg.native, lg.name);
    })
  );

  $('update-packs-btn')?.addEventListener('click', async () => {
    soundManager.playClick();
    let remoteWords = [];
    try {
      if (typeof fetch === 'function' && location.protocol.startsWith('http')) {
        const res = await fetch('./packs.json', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data?.vocab)) remoteWords = data.vocab;
        }
      }
    } catch {
      // Offline or no remote packs.json yet — built-in expansion still activates
    }
    await profileManager.updateSettings({ expansionUnlocked: true });
    setVocabExpansion(true, remoteWords);
    setMathExpansion(true);
    openSettingsModal();
    showToast('Math & Vocabs Updated!', 'Fresh vocabulary & Math Boosters are now mixed into the arena.');
  });

  $('pro-share-app-btn')?.addEventListener('click', () => shareQuadraArenaApp());

  $('export-data-btn')?.addEventListener('click', () => {
    copyTextSafe(profileManager.exportDataJSON());
    showToast('Exported', 'JSON copied to clipboard.');
  });

  $('delete-data-btn')?.addEventListener('click', async () => {
    await profileManager.resetAllData();
    themeEngine.applyTheme(profileManager.settings.themeId);
    renderChrome();
    render();
    closeModal();
    showToast('Data Reset', 'Fresh Guest Pass created.');
  });
}

function openFirebaseConfigModal() {
  const existing = onlineService.config || {};
  showModal(`
    <h2 style="margin:0 0 8px;font-size:1.2rem;">Firebase Configuration</h2>
    <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px;">
      <input id="fb-api-key" class="field-input" placeholder="apiKey" value="${escapeHtml(existing.apiKey || '')}" />
      <input id="fb-project-id" class="field-input" placeholder="projectId" value="${escapeHtml(existing.projectId || '')}" />
      <input id="fb-db-url" class="field-input" placeholder="databaseURL" value="${escapeHtml(existing.databaseURL || '')}" />
    </div>
    <div style="display:flex;gap:8px;justify-content:center;">
      <button type="button" class="btn btn-secondary btn-sm" id="fb-cancel-btn">Cancel</button>
      <button type="button" class="btn btn-primary btn-sm" id="fb-save-btn">Save</button>
    </div>
  `);
  $('fb-cancel-btn')?.addEventListener('click', closeModal);
  $('fb-save-btn')?.addEventListener('click', () => {
    try {
      onlineService.saveConfig({ apiKey: $('fb-api-key').value.trim(), projectId: $('fb-project-id').value.trim(), databaseURL: $('fb-db-url').value.trim() });
      closeModal(); showToast('Firebase Configured', 'Ready.'); render();
    } catch (err) { showToast('Invalid Config', err.message); }
  });
}

/* ============================================================================
 * RENDER & EVENT BINDING
 * ============================================================================ */

let _lastArenaBgKey = '';

function updateArenaBackdrop() {
  const el = document.querySelector('.arena-backdrop');
  if (!el) return;
  const key = (appState.view === 'setup' || appState.view === 'play')
    ? appState.selectedGame
    : appState.view;
  if (_lastArenaBgKey === key) return;
  _lastArenaBgKey = key;
  document.body.dataset.arenaMode = key;

  let svg = '';
  if (key === GAME_MODES.TIC_TAC_TOE) {
    // Cohesive Royal Indigo + Electric Sapphire & Soft Violet Blueprint
    svg = `<svg class="royal-bg-svg" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="bg-ttt-g1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#818cf8" stop-opacity="0.34"/>
          <stop offset="100%" stop-color="#c084fc" stop-opacity="0.24"/>
        </linearGradient>
      </defs>
      <g transform="rotate(-10 200 400)" stroke="url(#bg-ttt-g1)" stroke-width="1.5" fill="none">
        <line x1="142" y1="100" x2="142" y2="700"/>
        <line x1="258" y1="100" x2="258" y2="700"/>
        <line x1="30" y1="305" x2="370" y2="305"/>
        <line x1="30" y1="495" x2="370" y2="495"/>
      </g>
      <g stroke="#38bdf8" stroke-opacity="0.26" stroke-width="2.6" stroke-linecap="round" fill="none">
        <path d="M44 138 L72 166 M72 138 L44 166"/>
        <path d="M312 612 L346 646 M346 612 L312 646"/>
      </g>
      <g stroke="#a78bfa" stroke-opacity="0.26" stroke-width="2.6" fill="none">
        <circle cx="332" cy="176" r="18"/>
        <circle cx="68" cy="638" r="22"/>
      </g>
      <circle cx="200" cy="400" r="165" stroke="#818cf8" stroke-opacity="0.12" stroke-width="1" stroke-dasharray="4 10" fill="none"/>
    </svg>`;
  } else if (key === GAME_MODES.DOT_DASH) {
    // Cohesive Deep Navy + Ice-Cyan & Royal Violet Constellation Matrix
    svg = `<svg class="royal-bg-svg" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g stroke="#38bdf8" stroke-opacity="0.22" stroke-width="1.5" fill="none">
        <polyline points="24,120 96,120 96,192"/>
        <polyline points="376,160 304,160 304,232 232,232"/>
        <polyline points="24,650 96,650 96,578 168,578"/>
        <polyline points="376,690 304,690 304,618"/>
      </g>
      <g stroke="#a78bfa" stroke-opacity="0.24" stroke-width="1.6" fill="none">
        <polyline points="304,160 376,88"/>
        <polyline points="96,650 24,722"/>
      </g>
      <g fill="#38bdf8" fill-opacity="0.34">
        <circle cx="96" cy="120" r="3.5"/><circle cx="96" cy="192" r="3.5"/><circle cx="168" cy="120" r="2.2"/>
        <circle cx="304" cy="160" r="3.5"/><circle cx="304" cy="232" r="3.5"/><circle cx="232" cy="232" r="3.5"/>
        <circle cx="96" cy="650" r="3.5"/><circle cx="96" cy="578" r="3.5"/><circle cx="168" cy="578" r="3.5"/>
        <circle cx="304" cy="690" r="3.5"/><circle cx="304" cy="618" r="3.5"/><circle cx="232" cy="690" r="2.2"/>
      </g>
    </svg>`;
  } else if (key === GAME_MODES.MATH_BLITZ) {
    // Cohesive Royal Sapphire + Crisp Ice-Cyan & Silver-Violet Scholar Blueprint
    svg = `<svg class="royal-bg-svg" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <pattern id="bg-math-grid" width="36" height="36" patternUnits="userSpaceOnUse">
          <path d="M 36 0 L 0 0 0 36" fill="none" stroke="#38bdf8" stroke-opacity="0.09" stroke-width="1"/>
        </pattern>
      </defs>
      <rect width="400" height="800" fill="url(#bg-math-grid)"/>
      <g fill="#7dd3fc" fill-opacity="0.22" font-family="Georgia, serif" font-weight="700">
        <text x="34" y="155" font-size="38">π</text>
        <text x="322" y="185" font-size="34">∑</text>
        <text x="38" y="645" font-size="32">√x</text>
        <text x="310" y="670" font-size="38">∞</text>
        <text x="266" y="128" font-size="16" fill="#c4b5fd" fill-opacity="0.24">a² + b² = c²</text>
      </g>
      <polygon points="200,88 228,136 172,136" fill="none" stroke="#818cf8" stroke-opacity="0.18" stroke-width="1.2"/>
      <circle cx="200" cy="690" r="56" fill="none" stroke="#38bdf8" stroke-opacity="0.14" stroke-width="1.2" stroke-dasharray="3 7"/>
    </svg>`;
  } else if (key === GAME_MODES.LEXI_DUEL) {
    // Cohesive Royal Plum-Indigo + Champagne-Gold & Lavender Library Filigree
    svg = `<svg class="royal-bg-svg" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path d="M36 760 L36 160 Q200 40 364 160 L364 760" fill="none" stroke="#c084fc" stroke-opacity="0.18" stroke-width="1.5"/>
      <path d="M52 760 L52 172 Q200 66 348 172 L348 760" fill="none" stroke="#fbbf24" stroke-opacity="0.14" stroke-width="1"/>
      <g fill="#fde68a" fill-opacity="0.22" font-family="Georgia, serif" font-weight="700">
        <text x="46" y="160" font-size="36" transform="rotate(-12 46 160)">A</text>
        <text x="322" y="180" font-size="34" transform="rotate(10 322 180)">Ω</text>
        <text x="54" y="660" font-size="32" transform="rotate(8 54 660)">Q</text>
        <text x="318" y="655" font-size="36" transform="rotate(-10 318 655)">Z</text>
      </g>
      <circle cx="200" cy="700" r="110" fill="none" stroke="#a78bfa" stroke-opacity="0.14" stroke-width="1" stroke-dasharray="5 9"/>
    </svg>`;
  } else {
    // Cohesive Royal Midnight-Indigo + Soft Amethyst & Champagne Gold Cathedral
    svg = `<svg class="royal-bg-svg" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g stroke="#fbbf24" stroke-opacity="0.18" stroke-width="1.4" fill="none">
        <path d="M168 96 L180 70 L200 86 L220 70 L232 96 Z"/>
        <line x1="166" y1="103" x2="234" y2="103"/>
        <path d="M128 112 Q200 132 272 112" stroke-opacity="0.12"/>
      </g>
      <g stroke="#818cf8" stroke-opacity="0.14" stroke-width="1" fill="none">
        <polygon points="200,190 360,400 200,610 40,400"/>
        <circle cx="200" cy="400" r="185" stroke-dasharray="3 9"/>
      </g>
      <g fill="#fbbf24" fill-opacity="0.25">
        <circle cx="62" cy="140" r="2"/><circle cx="338" cy="155" r="2.2"/>
        <circle cx="48" cy="520" r="1.8"/><circle cx="352" cy="560" r="2"/>
        <circle cx="200" cy="720" r="2.4"/>
      </g>
    </svg>`;
  }
  el.innerHTML = svg;
}

function render() {
  document.body.classList.toggle('in-match', appState.view === 'play');
  updateArenaBackdrop();
  const main = $('main-content');
  if (!main) return;
  if (appState.view === 'home') main.innerHTML = renderHome();
  else if (appState.view === 'setup') main.innerHTML = renderSetup();
  else if (appState.view === 'play') main.innerHTML = renderPlayView();
  else if (appState.view === 'online') main.innerHTML = renderOnlineView();
  else if (appState.view === 'trophies') main.innerHTML = renderTrophiesView();
  bindViewEvents();
}

function bindViewEvents() {
  const main = $('main-content');
  if (!main) return;

  main.querySelectorAll('[data-launch-game]').forEach((el) =>
    el.addEventListener('click', () => {
      soundManager.playGameSelect();
      appState.selectedGame = el.dataset.launchGame;
      appState.matchConfig.p1Mascot = profileManager.profile.mascotId;
      appState.view = 'setup';
      renderChrome(); render();
    })
  );
  $('home-share-app-btn')?.addEventListener('click', () => shareQuadraArenaApp());
  $('quick-play-btn')?.addEventListener('click', () => {
    soundManager.playClick();
    appState.matchConfig.vsAI = false;
    appState.matchConfig.difficulty = 'medium';
    startMatch(GAME_MODES.MATH_BLITZ);
  });


  $('back-home-btn')?.addEventListener('click', () => navigate('home'));
  main.querySelectorAll('[data-pack-tab]').forEach((b) =>
    b.addEventListener('click', () => { soundManager.playClick(); appState.activePackTab = b.dataset.packTab; render(); })
  );
  main.querySelectorAll('[data-set-ttt]').forEach((b) => b.addEventListener('click', () => { soundManager.playClick(); appState.matchConfig.tttVariant = b.dataset.setTtt; render(); }));
  main.querySelectorAll('[data-set-vsai]').forEach((b) => b.addEventListener('click', () => { soundManager.playClick(); appState.matchConfig.vsAI = b.dataset.setVsai === 'true'; render(); }));
  main.querySelectorAll('[data-set-diff]').forEach((b) => b.addEventListener('click', () => { soundManager.playClick(); appState.matchConfig.difficulty = b.dataset.setDiff; render(); }));
  main.querySelectorAll('[data-set-time]').forEach((b) => b.addEventListener('click', () => { soundManager.playClick(); appState.matchConfig.perMoveSec = Number(b.dataset.setTime); render(); }));
  main.querySelectorAll('[data-dd-preset]').forEach((b) =>
    b.addEventListener('click', () => {
      soundManager.playClick();
      const [r, c] = b.dataset.ddPreset.split('x').map(Number);
      appState.matchConfig.dotDashRows = r; appState.matchConfig.dotDashCols = c; render();
    })
  );
  $('dd-rows-slider')?.addEventListener('input', (e) => { appState.matchConfig.dotDashRows = Number(e.target.value); render(); });
  $('dd-cols-slider')?.addEventListener('input', (e) => { appState.matchConfig.dotDashCols = Number(e.target.value); render(); });
  main.querySelectorAll('[data-math-cat]').forEach((b) => b.addEventListener('click', () => { soundManager.playClick(); appState.matchConfig.mathCategory = toggleMultiCat(appState.matchConfig.mathCategory, b.dataset.mathCat); render(); }));
  main.querySelectorAll('[data-lexi-cat]').forEach((b) => b.addEventListener('click', () => { soundManager.playClick(); appState.matchConfig.lexiCategory = toggleMultiCat(appState.matchConfig.lexiCategory, b.dataset.lexiCat); render(); }));
  $('start-match-btn')?.addEventListener('click', () => { soundManager.playClick(); startMatch(appState.selectedGame); });

  $('exit-match-btn')?.addEventListener('click', () => {
    if (appState.online.active) {
      if (appState.activeGame && appState.activeGame.winner === null) {
        openLeaveOnlineMatchConfirm();
      } else {
        appState.online.active = false;
        navigate('online');
      }
    } else {
      navigate('home');
    }
  });
  $('match-rules-btn')?.addEventListener('click', () => {
    soundManager.playClick();
    openRuleBookModal();
  });
  $('match-audio-btn')?.addEventListener('click', async () => {
    await profileManager.updateSettings({ masterMuted: !profileManager.settings.masterMuted });
    soundManager.configure(profileManager.settings);
    if (!profileManager.settings.masterMuted) soundManager.unlock();
    render();
  });
  $('restart-match-btn')?.addEventListener('click', () => { if (appState.online.active) return; soundManager.playClick(); startMatch(appState.selectedGame); });
  main.querySelectorAll('[data-bt-cell]').forEach((c) => c.addEventListener('click', () => handleBeastTacCell(Number(c.dataset.btCell))));
  main.querySelectorAll('[data-ut-b]').forEach((c) => c.addEventListener('click', () => handleUltimateCell(Number(c.dataset.utB), Number(c.dataset.utC))));
  main.querySelectorAll('[data-dd-type]').forEach((l) => l.addEventListener('click', () => handleDotDashEdge(l.dataset.ddType, Number(l.dataset.ddR), Number(l.dataset.ddC))));
  const splitArenaEl = main.querySelector('.split-arena');
  if (splitArenaEl) {
    splitArenaEl.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  }
  const bindSplitPointer = (el, playerIdx, handler, cooldownMs = SPLIT_TAP_COOLDOWN_MS) => {
    let activePid = null;
    const clearPress = (e) => {
      if (e && activePid !== null && e.pointerId !== activePid) return;
      activePid = null;
      el.classList.remove('is-pressed');
    };
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      if (el.disabled) return;
      if (!acquireSplitPlayerLock(playerIdx, cooldownMs)) return;
      activePid = e.pointerId;
      el.classList.add('is-pressed');
      setTimeout(() => {
        if (activePid === e.pointerId) {
          activePid = null;
          el.classList.remove('is-pressed');
        }
      }, 95);
      handler(e);
    }, { passive: false });
    el.addEventListener('pointerup', clearPress, { passive: true });
    el.addEventListener('pointercancel', clearPress, { passive: true });
    el.addEventListener('pointerleave', clearPress, { passive: true });
  };
  main.querySelectorAll('[data-math-opt]').forEach((b) => {
    const pIdx = Number(b.dataset.player);
    bindSplitPointer(b, pIdx, () => {
      if (!appState.quizAdvanceId) processMathResult(appState.activeGame.submitAnswer(pIdx, Number(b.dataset.mathOpt), Date.now()), pIdx);
    }, SPLIT_TAP_COOLDOWN_MS);
  });
  main.querySelectorAll('[data-math-digit]').forEach((b) => {
    const pIdx = Number(b.dataset.player);
    bindSplitPointer(b, pIdx, () => {
      if (!appState.quizAdvanceId) processMathResult(appState.activeGame.appendDigit(pIdx, Number(b.dataset.mathDigit), Date.now()), pIdx);
    }, SPLIT_NUMPAD_COOLDOWN_MS);
  });
  main.querySelectorAll('[data-math-back]').forEach((b) => {
    const pIdx = Number(b.dataset.mathBack);
    bindSplitPointer(b, pIdx, () => {
      soundManager.playClick();
      appState.activeGame.backspaceDigit(pIdx);
      if (!syncMathNumpadDisplay(pIdx)) render();
    }, SPLIT_NUMPAD_COOLDOWN_MS);
  });
  main.querySelectorAll('[data-math-clear]').forEach((b) => {
    const pIdx = Number(b.dataset.mathClear);
    bindSplitPointer(b, pIdx, () => {
      soundManager.playClick();
      appState.activeGame.clearDigits(pIdx);
      if (!syncMathNumpadDisplay(pIdx)) render();
    }, SPLIT_NUMPAD_COOLDOWN_MS);
  });
  main.querySelectorAll('[data-lexi-opt]').forEach((b) => {
    const pIdx = Number(b.dataset.player);
    bindSplitPointer(b, pIdx, () => handleLexiChoice(pIdx, b.dataset.lexiOpt));
  });
  main.querySelectorAll('[data-math-next]').forEach((b) => b.addEventListener('click', () => { if (appState.online.active) return; soundManager.playClick(); advanceMathRoundNow(); }));
  main.querySelectorAll('[data-lexi-next]').forEach((b) => b.addEventListener('click', () => { if (appState.online.active) return; soundManager.playClick(); advanceLexiRoundNow(); }));

  main.querySelectorAll('[data-online-tab]').forEach((b) => b.addEventListener('click', async () => {
    soundManager.playClick();
    appState.onlineTab = b.dataset.onlineTab;
    if (appState.onlineTab === 'leaderboard' && !appState.leaderboardLoading) {
      appState.leaderboardLoading = true;
      render();
      try {
        const res = await onlineService.fetchVerifiedLeaderboard('global');
        appState.leaderboardEntries = res?.ok && Array.isArray(res.entries) ? res.entries : [];
      } catch {
        appState.leaderboardEntries = [];
      } finally {
        appState.leaderboardLoading = false;
        render();
      }
      return;
    }
    render();
  }));
  $('open-firebase-config-btn')?.addEventListener('click', openFirebaseConfigModal);
  $('copy-room-code-btn')?.addEventListener('click', () => {
    if (onlineService.currentRoomCode) {
      copyTextSafe(onlineService.currentRoomCode);
      showToast('Room Code Copied', `Share ${onlineService.currentRoomCode} with your friend!`);
    }
  });
  $('share-room-invite-btn')?.addEventListener('click', async () => {
    const code = onlineService.currentRoomCode;
    if (!code) return;
    soundManager.playClick();
    const shareUrl = `https://eternity-009.github.io/Quadra-Arena/?room=${code}`;
    const shareText = `Join my Quadra Arena live match! Room Code: ${code}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Quadra Arena Match Invite', text: shareText, url: shareUrl });
        onlineService.recoverConnection('share_return').catch(() => {});
        return;
      } catch {
        onlineService.recoverConnection('share_return').catch(() => {});
      }
    }
    copyTextSafe(`${shareText}\n${shareUrl}`);
    showToast('Invite Link Copied!', 'Paste in WhatsApp or chat to invite your friend.');
  });
  $('claim-timeout-win-btn')?.addEventListener('click', async () => {
    const code = onlineService.currentRoomCode;
    const pres = getOpponentPresence(appState.online.room);
    if (!code || !pres?.canClaimTimeout) return;
    soundManager.playClick();
    await onlineService.claimDisconnectForfeit(code, pres.oppRole);
    if (appState.activeGame && appState.activeGame.winner === null) {
      appState.activeGame.winner = appState.online.myPlayerIdx;
      finalizeMatch({ forfeitWin: true });
    }
  });
  $('online-game-select')?.addEventListener('change', (e) => {
    appState.online.createGame = e.target.value;
    render();
  });
  $('online-ttt-variant')?.addEventListener('change', (e) => { appState.online.createTttVariant = e.target.value; });
  $('online-dd-grid')?.addEventListener('change', (e) => { appState.online.createDotDash = e.target.value; });
  $('online-quiz-diff')?.addEventListener('change', (e) => { appState.online.createDifficulty = e.target.value; });

  bindHandshakeButtons(main);
  $('reconnect-session-btn')?.addEventListener('click', async (e) => {
    soundManager.playClick();
    const code = e.currentTarget.dataset.code;
    const res = await onlineService.joinRoom({ code, guestProfile: profileManager.profile });
    if (res.ok) {
      appState.online.room = res.room;
      appState.online.role = res.role;
      appState.online.myPlayerIdx = res.role === 'host' ? 0 : 1;
      appState.online.matchSeq = 0;
      appState.online.startingMatchSeq = 0;
      appState.online.startInFlight = false;
      subscribeToActiveRoom(res.code);
      showToast('Reconnected!', `Back inside room ${res.code}`);
    } else {
      onlineService.clearSessionRoom();
      showToast('Session Ended', 'That room has expired — start a fresh room!');
    }
    render();
  });
  $('dismiss-session-btn')?.addEventListener('click', () => {
    soundManager.playClick();
    onlineService.clearSessionRoom();
    render();
  });
  $('leave-room-btn')?.addEventListener('click', () => {
    soundManager.playClick();
    exitOnlineRoom(false);
    showToast('Left Room', 'Back to Online Arena.');
    render();
  });
  $('start-online-match-btn')?.addEventListener('click', () => {
    soundManager.playClick();
    hostStartOnlineMatch();
  });
  main.querySelectorAll('[data-send-emote]').forEach((b) =>
    b.addEventListener('click', () => {
      soundManager.playClick();
      if (onlineService.currentRoomCode) {
        onlineService.sendEmote(onlineService.currentRoomCode, b.dataset.sendEmote).catch(() => {});
        const em = FRIENDLY_EMOTES.find((x) => x.id === b.dataset.sendEmote);
        if (em) showToast(`Sent ${em.icon}`, em.label, 1400);
      }
    })
  );

  $('create-room-btn')?.addEventListener('click', async () => {
    soundManager.playClick();
    appState.onlineBusy = false;
    const gameMode = $('online-game-select')?.value || appState.online.createGame || GAME_MODES.TIC_TAC_TOE;
    const [ddR, ddC] = String(appState.online.createDotDash || '5x4').split('x').map(Number);
    const config = {
      tttVariant: appState.online.createTttVariant || 'classic',
      dotDashRows: ddR || 5,
      dotDashCols: ddC || 4,
      difficulty: appState.online.createDifficulty || 'medium',
    };
    const res = await onlineService.createRoom({ gameMode, hostProfile: profileManager.profile, config });
    if (res.ok) {
      appState.online.room = res.room;
      appState.online.role = 'host';
      appState.online.myPlayerIdx = 0;
      appState.online.matchSeq = 0;
      appState.online.startingMatchSeq = 0;
      appState.online.startInFlight = false;
      subscribeToActiveRoom(res.code);
      copyTextSafe(res.code);
      showToast('Room Created!', `Code ${res.code} copied — share with your friend.`);
    } else if (res.busy || res.error === 'ROOMS_BUSY') {
      appState.onlineBusy = true;
      showToast('Rooms Busy', 'High traffic right now — try again shortly or play Offline / Local 2P!');
    } else if (res.error === 'OFFLINE') {
      showToast('You Are Offline', 'Connect to the internet for Online Rooms, or play Offline / Local 2P.');
    } else {
      showToast('Could Not Create Room', 'Please try again in a moment.');
    }
    render();
  });
  $('join-room-btn')?.addEventListener('click', async () => {
    soundManager.playClick();
    appState.onlineBusy = false;
    const res = await onlineService.joinRoom({ code: $('join-room-input')?.value || '', guestProfile: profileManager.profile });
    if (res.ok) {
      appState.online.room = res.room;
      appState.online.role = res.role;
      appState.online.myPlayerIdx = res.role === 'host' ? 0 : 1;
      appState.online.matchSeq = 0;
      appState.online.startingMatchSeq = 0;
      appState.online.startInFlight = false;
      subscribeToActiveRoom(res.code);
      showToast('Joined Room!', `Connected to ${res.code}`);
    } else if (res.busy || res.error === 'ROOMS_BUSY') {
      appState.onlineBusy = true;
      showToast('Rooms Busy', 'High traffic right now — try again shortly or play Offline / Local 2P!');
    } else if (res.error === 'INVALID_ROOM_CODE') {
      showToast('Invalid Code', 'Enter a valid 6-character room code.');
    } else if (res.error === 'ROOM_NOT_FOUND' || res.error === 'ROOM_EXPIRED') {
      showToast('Room Not Found', 'Check the code or ask your friend to create a fresh room.');
    } else if (res.error === 'ROOM_FULL') {
      showToast('Room Full', 'This room already has 2 players.');
    } else if (res.error === 'OFFLINE') {
      showToast('You Are Offline', 'Connect to the internet to join an Online Room.');
    } else {
      showToast('Unable to Join', 'Please try again in a moment.');
    }
    render();
  });

  $('save-profile-name-btn')?.addEventListener('click', async () => {
    await profileManager.updateProfile({ displayName: $('profile-name-input')?.value || '' });
    soundManager.playClick(); showToast('Profile Updated', profileManager.profile.displayName); render();
  });
  main.querySelectorAll('[data-profile-mascot]').forEach((b) => b.addEventListener('click', async () => {
    soundManager.playClick(); await profileManager.updateProfile({ mascotId: b.dataset.profileMascot }); appState.matchConfig.p1Mascot = b.dataset.profileMascot; render();
  }));
  main.querySelectorAll('[data-select-skin]').forEach((b) => b.addEventListener('click', async () => {
    soundManager.playClick(); await profileManager.updateProfile({ skinId: b.dataset.selectSkin }); render();
  }));
  main.querySelectorAll('[data-select-theme]').forEach((b) => b.addEventListener('click', async () => {
    soundManager.playClick(); themeEngine.applyTheme(b.dataset.selectTheme); await profileManager.updateSettings({ themeId: b.dataset.selectTheme }); render();
  }));
  $('set-mute-toggle')?.addEventListener('click', async () => { await profileManager.updateSettings({ masterMuted: !profileManager.settings.masterMuted }); soundManager.configure(profileManager.settings); renderChrome(); render(); });
  $('set-sfx-range')?.addEventListener('input', async (e) => { await profileManager.updateSettings({ sfxVolume: Number(e.target.value) / 100 }); soundManager.configure(profileManager.settings); });
  $('set-music-range')?.addEventListener('input', async (e) => { await profileManager.updateSettings({ musicVolume: Number(e.target.value) / 100 }); soundManager.configure(profileManager.settings); });
  $('set-motion-toggle')?.addEventListener('click', async () => { const next = !profileManager.settings.reducedMotion; await profileManager.updateSettings({ reducedMotion: next }); document.body.classList.toggle('reduced-motion', next); render(); });
  $('export-data-btn')?.addEventListener('click', () => { copyTextSafe(profileManager.exportDataJSON()); showToast('Exported', 'JSON copied.'); });
  $('delete-data-btn')?.addEventListener('click', async () => { await profileManager.resetAllData(); themeEngine.applyTheme(profileManager.settings.themeId); renderChrome(); showToast('Data Reset', 'Fresh Guest Pass created.'); render(); });
}

async function initApp() {
  await profileManager.load();
  const st = profileManager.settings;
  setLanguage(st.language || 'en');
  setVocabExpansion(Boolean(st.expansionUnlocked));
  setMathExpansion(Boolean(st.expansionUnlocked));
  themeEngine.applyTheme(st.themeId);
  soundManager.configure(st);
  fx.hapticsEnabled = st.hapticsEnabled !== false;
  document.body.classList.toggle('reduced-motion', Boolean(st.reducedMotion));

  // Ensure saved mascot exists in 56-character registry
  if (!getMascot(profileManager.profile.mascotId)) {
    await profileManager.updateProfile({ mascotId: 'sakura_chan' });
  }
  appState.matchConfig.p1Mascot = profileManager.profile.mascotId;
  appState.matchConfig.dotDashRows = st.dotDashRows || 6;
  appState.matchConfig.dotDashCols = st.dotDashCols || 4;

  $('top-profile-btn')?.addEventListener('click', () => { soundManager.playPop(); openProfileModal(); });
  $('top-lang-btn')?.addEventListener('click', async () => {
    soundManager.playClick();
    const lg = cycleLanguage();
    await profileManager.updateSettings({ language: lg.id });
    renderChrome();
    render();
    showToast(lg.native, lg.name, 1800);
  });
  $('top-streak-chip')?.addEventListener('click', () => navigate('trophies'));
  $('top-audio-btn')?.addEventListener('click', async () => {
    const nextMuted = !profileManager.settings.masterMuted;
    await profileManager.updateSettings({ masterMuted: nextMuted });
    soundManager.configure(profileManager.settings);
    if (!nextMuted) {
      soundManager.unlock();
      soundManager.playClick();
    }
    renderChrome();
    if (appState.view === 'play') render();
    showToast(nextMuted ? 'Sound Off' : 'Sound On', nextMuted ? 'All music & SFX muted.' : 'Arena audio active.', 1400);
  });
  $('top-settings-btn')?.addEventListener('click', () => { soundManager.playPop(); openSettingsModal(); });

  if (typeof window !== 'undefined') {
    window.addEventListener('offline', () => {
      appState.networkOffline = true;
      if (appState.online.active || onlineService.currentRoomCode) {
        showToast('No Internet', 'Connection lost — waiting to reconnect...', 3200);
        render();
      }
    });
    window.addEventListener('online', () => {
      appState.networkOffline = false;
      if (appState.online.active || onlineService.currentRoomCode) {
        soundManager.playOnlinePing();
        onlineService.recoverConnection('online').catch(() => {});
        showToast('Back Online!', 'Connection restored.', 2200);
        render();
      }
    });

    // 1-tap WhatsApp/Invite link auto-join (?room=XXXXXX) + clean URL immediately
    try {
      const params = new URLSearchParams(window.location.search);
      const qRoom = params.get('room');
      if (qRoom && /^[A-Za-z0-9]{6}$/.test(qRoom.trim())) {
        const cleanCode = qRoom.trim().toUpperCase();
        appState.online.pendingJoinCode = cleanCode;
        appState.view = 'online';
        try {
          window.history.replaceState({}, '', window.location.pathname + (window.location.hash || ''));
        } catch {}
        renderChrome();
        render();
        showToast('Joining Room...', `Connecting to ${cleanCode}`, 2200);
        onlineService.joinRoom({ code: cleanCode, guestProfile: profileManager.profile }).then((res) => {
          if (res.ok) {
            appState.online.room = res.room;
            appState.online.role = res.role;
            appState.online.myPlayerIdx = res.role === 'host' ? 0 : 1;
            appState.online.matchSeq = 0;
            appState.online.startingMatchSeq = 0;
            appState.online.startInFlight = false;
            subscribeToActiveRoom(res.code);
            showToast('Joined Room!', `Connected to ${res.code}`);
          } else {
            showToast('Room Not Ready', 'Tap Join Room to retry or check the code.');
          }
          render();
        }).catch(() => {});
        if ('serviceWorker' in navigator) {
          window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
        }
        return;
      }
    } catch {}
  }

  renderChrome();
  render();

  // Auto-restore active online room if Android/HyperOS reloaded the app while switching to WhatsApp (< 15 min)
  try {
    const saved = onlineService.getSavedSessionRoom();
    if (saved?.code && Date.now() - (saved.ts || 0) < 15 * 60 * 1000 && navigator.onLine !== false) {
      onlineService.joinRoom({ code: saved.code, guestProfile: profileManager.profile }).then((res) => {
        if (res.ok) {
          appState.view = 'online';
          appState.online.room = res.room;
          appState.online.role = res.role;
          appState.online.myPlayerIdx = res.role === 'host' ? 0 : 1;
          appState.online.matchSeq = 0;
          appState.online.startingMatchSeq = 0;
          appState.online.startInFlight = false;
          subscribeToActiveRoom(res.code);
          showToast('Session Restored!', `Back in room ${res.code}`);
          renderChrome();
          render();
        } else if (res.error === 'ROOM_NOT_FOUND' || res.error === 'ROOM_EXPIRED') {
          onlineService.clearSessionRoom();
        }
      }).catch(() => {});
    }
  } catch {}

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }
}

initApp();
