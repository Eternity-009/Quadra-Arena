/**
 * QUADRA ARENA v2.1 — Main Application Controller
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

const appState = {
  view: 'home',
  selectedGame: GAME_MODES.TIC_TAC_TOE,
  activePackTab: 'vigilantes',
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
  meaningBanner: null,
  mathReveal: null,
  pendingWinnerFinalize: false,
  matchStartTime: 0,
  onlineTab: 'rooms',
  onlineBusy: false,
  leaderboardFilter: 'global',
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
    createGame: GAME_MODES.TIC_TAC_TOE,
    createTttVariant: 'classic',
    createDotDash: '5x4',
    createDifficulty: 'medium',
  },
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

function closeModal() {
  const root = $('modal-root');
  if (root) root.innerHTML = '';
}

function showModal(html) {
  const root = $('modal-root');
  if (!root) return;
  root.innerHTML = `<div class="modal-backdrop" id="modal-backdrop"><div class="modal-card">${html}</div></div>`;
  const bd = $('modal-backdrop');
  if (bd) bd.addEventListener('click', (e) => { if (e.target === bd) closeModal(); });
}

function showSheetModal(title, subtitle, bodyHtml) {
  const root = $('modal-root');
  if (!root) return;
  root.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop">
      <div class="modal-card sheet-modal">
        <div class="sheet-header">
          <div>
            <h2 class="sheet-title">${escapeHtml(title)}</h2>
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
}

function cleanupActiveMatch() {
  if (appState.activeTimer) { appState.activeTimer.stop(); appState.activeTimer = null; }
  if (appState.aiTimeoutId) { clearTimeout(appState.aiTimeoutId); appState.aiTimeoutId = null; }
  if (appState.quizAdvanceId) { clearTimeout(appState.quizAdvanceId); appState.quizAdvanceId = null; }
  appState.lockRefreshIds.forEach((id) => clearTimeout(id));
  appState.lockRefreshIds = [];
  appState.meaningBanner = null;
  appState.mathReveal = null;
  appState.pendingWinnerFinalize = false;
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
        return `<button class="nav-item ${active ? 'active' : ''}" data-nav="${it.id}" type="button">${icon(it.ic, 19)}<span>${it.label}</span></button>`;
      })
      .join('');
    navRoot.querySelectorAll('[data-nav]').forEach((btn) => btn.addEventListener('click', () => navigate(btn.dataset.nav)));
  }
}

function navigate(view) {
  soundManager.playClick();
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


  return `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
      <button class="btn btn-secondary btn-sm" id="back-home-btn" type="button">${icon('back', 15)} ${escapeHtml(t('arena'))}</button>
      <span class="game-badge">${escapeHtml(g.badge)}</span>
    </div>

    <section class="glass-card">
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">
        <div class="game-icon-box" style="--card-accent:${g.cardAccent};">${icon(g.icon, 24)}</div>
        <div>
          <h2 style="margin:0;font-size:1.25rem;font-weight:900;">${escapeHtml(g.name)} ${escapeHtml(t('setup'))}</h2>
          <p style="margin:2px 0 0;color:var(--text-secondary);font-size:0.82rem;">${escapeHtml(g.subtitle)}</p>
        </div>
      </div>

      ${
        g.id === GAME_MODES.TIC_TAC_TOE
          ? `<div class="setting-row">
              <div>
                <div style="font-weight:800;font-size:0.9rem;">Tic-Tac-Toe Evolution</div>
                <div style="font-size:0.75rem;color:var(--text-secondary);">${escapeHtml(TTT_VARIANTS.find((v) => v.id === cfg.tttVariant)?.desc || '')}</div>
              </div>
              <div class="seg-group">
                ${TTT_VARIANTS.map((v) => `<button type="button" class="seg-btn ${cfg.tttVariant === v.id ? 'active' : ''}" data-set-ttt="${v.id}">${escapeHtml(v.label)}</button>`).join('')}
              </div>
            </div>`
          : ''
      }

      <div class="setting-row">
        <div>
          <div style="font-weight:800;font-size:0.9rem;">${escapeHtml(t('match_mode'))}</div>
          <div style="font-size:0.75rem;color:var(--text-secondary);">
            ${g.id === GAME_MODES.MATH_BLITZ || g.id === GAME_MODES.LEXI_DUEL ? 'Solo Timed vs AI or Face-to-Face Split-Screen 2P' : 'Solo vs AI or Local Pass-and-Play 2P'}
          </div>
        </div>
        <div class="seg-group">
          <button type="button" class="seg-btn ${cfg.vsAI ? 'active' : ''}" data-set-vsai="true">${icon('cpu', 14)} ${escapeHtml(t('solo_ai'))}</button>
          <button type="button" class="seg-btn ${!cfg.vsAI ? 'active' : ''}" data-set-vsai="false">${icon('users', 14)} ${escapeHtml(t('local_2p'))}</button>
        </div>
      </div>

      ${
        cfg.vsAI || g.id === GAME_MODES.MATH_BLITZ || g.id === GAME_MODES.LEXI_DUEL
          ? `<div class="setting-row">
              <div>
                <div style="font-weight:800;font-size:0.9rem;">${escapeHtml(t('difficulty'))}</div>
                <div style="font-size:0.75rem;color:var(--text-secondary);">
                  ${g.id === GAME_MODES.MATH_BLITZ ? 'Easy/Medium: 4 Options · Hard: Direct 0–9 Numpad' : 'Sets AI strength and timer pace'}
                </div>
              </div>
              <div class="seg-group">
                ${AI_DIFFICULTIES.map((d) => `<button type="button" class="seg-btn ${cfg.difficulty === d.id ? 'active' : ''}" data-set-diff="${d.id}">${escapeHtml(t(d.id))}</button>`).join('')}
              </div>
            </div>`
          : ''
      }

      ${
        g.id === GAME_MODES.DOT_DASH
          ? `<div class="setting-row">
              <div><div style="font-weight:800;font-size:0.9rem;">Grid Presets</div></div>
              <div class="seg-group">
                ${DOT_DASH_CONFIG.presets.map((pr) => `<button type="button" class="seg-btn ${cfg.dotDashRows === pr.rows && cfg.dotDashCols === pr.cols ? 'active' : ''}" data-dd-preset="${pr.rows}x${pr.cols}">${pr.label}</button>`).join('')}
              </div>
            </div>
            <div class="setting-row">
              <div>
                <div style="font-weight:800;font-size:0.9rem;">Custom Grid (${cfg.dotDashRows} × ${cfg.dotDashCols})</div>
                <div style="font-size:0.75rem;color:var(--text-secondary);">${(cfg.dotDashRows - 1) * (cfg.dotDashCols - 1)} boxes</div>
              </div>
              <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
                <label style="font-size:0.76rem;color:var(--text-secondary);">Rows: <input type="range" id="dd-rows-slider" min="${DOT_DASH_CONFIG.minRows}" max="${DOT_DASH_CONFIG.maxRows}" value="${cfg.dotDashRows}" style="width:92px;vertical-align:middle;" /></label>
                <label style="font-size:0.76rem;color:var(--text-secondary);">Cols: <input type="range" id="dd-cols-slider" min="${DOT_DASH_CONFIG.minCols}" max="${DOT_DASH_CONFIG.maxCols}" value="${cfg.dotDashCols}" style="width:80px;vertical-align:middle;" /></label>
              </div>
            </div>`
          : ''
      }

      ${
        g.id === GAME_MODES.MATH_BLITZ
          ? `<div class="setting-row">
              <div>
                <div style="font-weight:800;font-size:0.9rem;">Math Focus</div>
                <div style="font-size:0.73rem;color:var(--text-secondary);">Tap to select or deselect multiple modes</div>
              </div>
              <div class="seg-group">
                ${MATH_BLITZ_CONFIG.categories.map((c) => `<button type="button" class="seg-btn ${isCatActive(cfg.mathCategory, c.id) ? 'active' : ''}" data-math-cat="${c.id}">${c.label}</button>`).join('')}
              </div>
            </div>`
          : ''
      }

      ${
        g.id === GAME_MODES.LEXI_DUEL
          ? `<div class="setting-row">
              <div>
                <div style="font-weight:800;font-size:0.9rem;">Vocabulary Mode</div>
                <div style="font-size:0.73rem;color:var(--text-secondary);">Tap to select or deselect multiple modes</div>
              </div>
              <div class="seg-group">
                ${LEXI_DUEL_CONFIG.categories.map((c) => `<button type="button" class="seg-btn ${isCatActive(cfg.lexiCategory, c.id) ? 'active' : ''}" data-lexi-cat="${c.id}">${c.label}</button>`).join('')}
              </div>
            </div>`
          : ''
      }

      ${
        g.supportsTimeAttack
          ? `<div class="setting-row">
              <div><div style="font-weight:800;font-size:0.9rem;">${escapeHtml(t('time_attack'))}</div></div>
              <div class="seg-group">
                ${TIME_ATTACK_CONFIG.perMoveOptions.map((o) => `<button type="button" class="seg-btn ${cfg.perMoveSec === o.seconds ? 'active' : ''}" data-set-time="${o.seconds}">${o.label}</button>`).join('')}
              </div>
            </div>`
          : ''
      }

      <div class="setup-vs-bar">
        <div class="setup-vs-side">
          ${renderMascotHTML(p.mascotId, { size: 38, skinId: p.skinId })}
          <div style="min-width:0;">
            <div class="setup-vs-name">${escapeHtml(p.displayName)}</div>
            <div class="setup-vs-role">${escapeHtml(getMascot(p.mascotId).name)}</div>
          </div>
        </div>
        <span style="font-size:0.75rem;font-weight:900;color:var(--accent-gold);">VS</span>
        <div class="setup-vs-side right">
          ${renderMascotHTML(cfg.p2Mascot === p.mascotId ? 'shiba_kun' : cfg.p2Mascot, { size: 38 })}
          <div style="min-width:0;">
            <div class="setup-vs-name">${cfg.vsAI ? 'Arena AI' : 'Player 2'}</div>
            <div class="setup-vs-role">${cfg.vsAI ? cfg.difficulty.toUpperCase() : 'Local Rival'}</div>
          </div>
        </div>
      </div>

      <div style="margin-top:20px;">
        <button class="btn btn-primary" id="start-match-btn" type="button" style="width:100%;">${icon('play', 16)} Start Match</button>
      </div>
    </section>
  `;
}

/* ============================================================================
 * VIEW 3: ACTIVE GAMEPLAY ARENA
 * ============================================================================ */

function startMatch(mode, isOnline = false) {
  cleanupActiveMatch();
  if (!isOnline) {
    appState.online.active = false;
    appState.matchConfig.p1Mascot = profileManager.profile.mascotId;
    if (appState.matchConfig.p2Mascot === appState.matchConfig.p1Mascot) {
      const rivalPool = MASCOT_LIST.filter((m) => m.id !== appState.matchConfig.p1Mascot);
      appState.matchConfig.p2Mascot = rivalPool[Math.floor(Math.random() * rivalPool.length)].id;
    }
  }
  appState.selectedGame = mode;
  appState.view = 'play';
  appState.matchStartTime = Date.now();

  const cfg = appState.matchConfig;
  if (cfg.p1Mascot === cfg.p2Mascot) cfg.p2Mascot = getMascot(cfg.p1Mascot).rival;

  if (mode === GAME_MODES.TIC_TAC_TOE) {
    appState.activeGame = cfg.tttVariant === 'ultimate' ? new UltimateTacGame() : new BeastTacGame(cfg.tttVariant);
  } else if (mode === GAME_MODES.DOT_DASH) {
    appState.activeGame = new DotDashGame(cfg.dotDashRows, cfg.dotDashCols);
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

function advanceLexiRoundNow() {
  if (appState.quizAdvanceId) {
    clearTimeout(appState.quizAdvanceId);
    appState.quizAdvanceId = null;
  }
  const game = appState.activeGame;
  appState.meaningBanner = null;
  if (appState.pendingWinnerFinalize || (game && game.winner !== null)) {
    appState.pendingWinnerFinalize = false;
    finalizeMatch();
    return;
  }
  if (!game) return;
  if (appState.online.active && appState.online.quizDeck.length > 0) {
    appState.online.quizRoundIdx = (appState.online.quizRoundIdx + 1) % appState.online.quizDeck.length;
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
    appState.quizAdvanceId = setTimeout(() => advanceMathRoundNow(), 1600);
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
  const p1Label = isOnline
    ? `${onlineRoom?.players?.host?.displayName || 'Host'}${appState.online.myPlayerIdx === 0 ? ' (You)' : ''}`
    : p.displayName;
  const p2Label = isOnline
    ? `${onlineRoom?.players?.guest?.displayName || 'Guest'}${appState.online.myPlayerIdx === 1 ? ' (You)' : ''}`
    : cfg.vsAI
      ? `${getMascot(cfg.p2Mascot).name} AI`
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

  let p1Sub = getMascot(cfg.p1Mascot).name;
  let p2Sub = cfg.vsAI ? `${cfg.difficulty.toUpperCase()} AI` : 'Local Rival';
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
        <button class="icon-btn" style="width:34px;height:34px;border-radius:10px;" id="match-audio-btn" type="button" aria-label="Toggle Audio">${icon(profileManager.settings.masterMuted ? 'volumeOff' : 'volumeOn', 16)}</button>
        <button class="btn btn-secondary btn-sm" id="restart-match-btn" type="button">${icon('reset', 14)}</button>
      </div>
    </div>

    <div class="match-hud">
      <div class="player-badge ${isP1Turn ? 'active-p1' : ''}">
        ${renderMascotHTML(cfg.p1Mascot, { size: 30, skinId: isOnline ? 'classic' : p.skinId })}
        <div style="min-width:0;"><div class="player-name">${escapeHtml(p1Label)}</div><div class="player-sub">${escapeHtml(p1Sub)}</div></div>
      </div>
      ${timerHtml}
      <div class="player-badge right ${isP2Turn ? 'active-p2' : ''}">
        ${renderMascotHTML(cfg.p2Mascot, { size: 30 })}
        <div style="min-width:0;"><div class="player-name">${escapeHtml(p2Label)}</div><div class="player-sub">${escapeHtml(p2Sub)}</div></div>
      </div>
    </div>

    ${
      isOnline
        ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
            <span style="font-size:0.76rem;font-weight:900;padding:4px 10px;border-radius:999px;background:${isSplitQuiz || game.currentPlayer === appState.online.myPlayerIdx ? 'rgba(34,197,94,0.18)' : 'rgba(148,163,184,0.14)'};color:${isSplitQuiz || game.currentPlayer === appState.online.myPlayerIdx ? '#4ade80' : 'var(--text-secondary)'};">
              ${isSplitQuiz ? '⚡ Live Race · First to ' + game.targetScore : game.currentPlayer === appState.online.myPlayerIdx ? '✨ Your Turn!' : "⏳ Opponent's Turn..."}
            </span>
            <div style="display:flex;gap:4px;">
              ${FRIENDLY_EMOTES.slice(0, 4).map((em) => `<button type="button" class="btn btn-secondary btn-sm" style="padding:4px 8px;font-size:0.78rem;" data-send-emote="${em.id}" title="${escapeHtml(em.label)}">${em.icon}</button>`).join('')}
            </div>
          </div>`
        : ''
    }

    <div class="board-stage ${isP1Turn ? 'turn-p1' : isP2Turn ? 'turn-p2' : ''}">${stageHtml}</div>
  `;
}

/* ---------- BOARDS (TIC-TAC-TOE, ULTIMATE, DOT DASH) ---------- */

function renderBeastTacBoard() {
  const game = appState.activeGame;
  const cfg = appState.matchConfig;
  const p = profileManager.profile;
  const winSet = new Set(game.winLine || []);
  const vanishIdx = game.getNextVanishingIndex(game.currentPlayer);

  const cells = game.board
    .map((val, idx) => {
      const cls = val === 0 ? 'p1' : val === 1 ? 'p2' : '';
      const isWin = winSet.has(idx) ? 'win-cell' : '';
      const isVanish = vanishIdx === idx ? 'vanishing' : '';
      const isNew = game.lastMove === idx ? 'pop-in' : '';
      const content =
        val === 0 ? renderMascotHTML(cfg.p1Mascot, { size: 64, skinId: p.skinId, className: isNew })
        : val === 1 ? renderMascotHTML(cfg.p2Mascot, { size: 64, className: isNew })
        : '';
      const disabled = val !== null || game.winner !== null || (cfg.vsAI && game.currentPlayer === 1) || (appState.online.active && game.currentPlayer !== appState.online.myPlayerIdx);
      return `<button type="button" class="beast-cell ${cls} ${isWin} ${isVanish}" data-bt-cell="${idx}" ${disabled ? 'disabled' : ''}>${isVanish ? '<span class="vanish-badge">Next</span>' : ''}${content}</button>`;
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

function handleBeastTacCell(index, bypassLock = false, fromRemote = false) {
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
    onlineService.submitMove(onlineService.currentRoomCode, { type: 'bt', index, moveId }).catch(() => {});
  }
  soundManager.playPlace(res.player);
  render();
  if (res.winner !== null) return finalizeMatch();
  if (appState.activeTimer) appState.activeTimer.resetMoveTimer();
  if (cfg.vsAI && game.currentPlayer === 1) {
    appState.aiTimeoutId = setTimeout(() => {
      const aiMove = chooseBeastTacMove(game.board, 1, cfg.difficulty);
      if (aiMove !== -1) handleBeastTacCell(aiMove, true);
    }, 340);
  }
}

function renderUltimateTacBoard() {
  const game = appState.activeGame;
  const cfg = appState.matchConfig;
  const p = profileManager.profile;
  const outerWinSet = new Set(game.outerWinLine || []);

  const miniBoardsHtml = game.boards
    .map((cells, bIdx) => {
      const bWin = game.boardWinners[bIdx];
      const playable = game.isBoardPlayable(bIdx);
      const isTarget = game.winner === null && playable && (game.activeBoard === null || game.activeBoard === bIdx);
      const boardCls = ['mini-board', isTarget ? 'target-active' : '', bWin === 0 ? 'won-p1' : bWin === 1 ? 'won-p2' : bWin === 'draw' ? 'won-draw' : '', outerWinSet.has(bIdx) ? 'outer-win' : ''].join(' ');
      const cellsHtml = cells
        .map((val, cIdx) => {
          const isLast = game.lastMove && game.lastMove.boardIdx === bIdx && game.lastMove.cellIdx === cIdx;
          const canClick = isTarget && val === null && !(cfg.vsAI && game.currentPlayer === 1) && (!appState.online.active || game.currentPlayer === appState.online.myPlayerIdx);
          const content = val === 0 ? renderMascotHTML(cfg.p1Mascot, { size: 24, skinId: p.skinId }) : val === 1 ? renderMascotHTML(cfg.p2Mascot, { size: 24 }) : '';
          return `<button type="button" class="mini-cell ${isLast ? 'last-move' : ''}" data-ut-b="${bIdx}" data-ut-c="${cIdx}" ${canClick ? '' : 'disabled'}>${content}</button>`;
        })
        .join('');
      let overlay = '';
      if (bWin === 0) overlay = `<div class="mini-overlay">${renderMascotHTML(cfg.p1Mascot, { size: 52, skinId: p.skinId })}</div>`;
      else if (bWin === 1) overlay = `<div class="mini-overlay">${renderMascotHTML(cfg.p2Mascot, { size: 52 })}</div>`;
      else if (bWin === 'draw') overlay = `<div class="mini-overlay"><span class="draw-tag">DRAW</span></div>`;
      return `<div class="${boardCls}">${cellsHtml}${overlay}</div>`;
    })
    .join('');

  return `<div class="ultimate-board">${miniBoardsHtml}</div>`;
}

function handleUltimateCell(boardIdx, cellIdx, bypassLock = false, fromRemote = false) {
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
    onlineService.submitMove(onlineService.currentRoomCode, { type: 'ut', boardIdx, cellIdx, moveId }).catch(() => {});
  }
  if (res.miniBoardJustClosed && res.miniBoardWinner !== 'draw') soundManager.playBoxCapture();
  else soundManager.playPlace(res.player);
  render();
  if (res.winner !== null) return finalizeMatch();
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
        const iconPad = Math.max(4, Math.round(w * 0.14));
        const iconSz = Math.max(16, w - iconPad * 2);
        const uid = `dd_${r}_${c}_${owner}`;
        boxesSvg += `<rect x="${x}" y="${y}" width="${w}" height="${w}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>
          <svg x="${x + iconPad}" y="${y + iconPad}" width="${iconSz}" height="${iconSz}" viewBox="0 0 64 64">${mObj.renderSvg(uid)}</svg>`;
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

function handleDotDashEdge(type, r, c, bypassLock = false, fromRemote = false) {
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
    onlineService.submitMove(onlineService.currentRoomCode, { type: 'dd', edgeType: type, r, c, moveId }).catch(() => {});
  }
  if (res.captured.length > 0) soundManager.playBoxCapture();
  else soundManager.playPlace(res.player);
  render();
  if (res.winner !== null) return finalizeMatch();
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
  const disabled = locked || game.winner !== null || Boolean(appState.quizAdvanceId);

  if (game.isNumpadMode()) {
    const typed = game.typed[playerIdx] || '';
    const keys = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
      .map((d) => `<button type="button" class="numpad-key" data-math-digit="${d}" data-player="${playerIdx}" ${disabled ? 'disabled' : ''}>${d}</button>`)
      .join('');
    return `
      <div class="numpad-readout-row">
        <div class="numpad-display">${typed ? escapeHtml(typed) : '<span style="opacity:0.35;font-size:0.82rem;">TAP 0–9</span>'}</div>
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
  const p1Name = profileManager.profile.displayName;
  const who = r.winner === 0 ? p1Name : r.winner === 1 ? (appState.matchConfig.vsAI ? 'AI' : 'Player 2') : 'Answer';
  return `
    <div class="meaning-card" style="width:100%;">
      <div class="meaning-head">
        <div>
          <span class="meaning-pos">${escapeHtml(r.category || 'Math Blitz')}</span>
          <span class="meaning-upgrade-pill" style="margin-left:8px;">✓ ${escapeHtml(who)}</span>
        </div>
        <button type="button" class="btn btn-primary btn-sm" data-math-next="true">${escapeHtml(t('next'))}</button>
      </div>
      <div style="font-size:clamp(1.35rem,5vw,1.9rem);font-weight:900;text-align:center;padding:12px 6px;letter-spacing:0.02em;">
        ${escapeHtml(r.prompt)} = <span style="color:var(--accent-gold);">${escapeHtml(r.answer)}</span>
      </div>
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
  appState.mathReveal = null;
  appState.pendingWinnerFinalize = false;
  if (shouldFinalize) return finalizeMatch();
  if (!game) return;
  if (appState.online.active && appState.online.quizDeck.length > 0) {
    appState.online.quizRoundIdx = (appState.online.quizRoundIdx + 1) % appState.online.quizDeck.length;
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
    return `<div class="split-arena"><div class="split-half bottom-half ${game.isPlayerLocked(myIdx) && !revealHtml ? 'locked-out' : ''}">${body}</div></div>`;
  }
  const p2Body = revealHtml || `${questionCard}${renderMathControlsForPlayer(1)}`;
  const p1Body = revealHtml || `${questionCard}${renderMathControlsForPlayer(0)}`;
  return `
    <div class="split-arena">
      <div class="split-half top-half ${game.isPlayerLocked(1) && !revealHtml ? 'locked-out' : ''}">
        <div style="display:flex;justify-content:space-between;font-size:0.76rem;font-weight:900;color:var(--p2-color);"><span>Player 2</span><span>Score: ${game.scores[1]} / ${game.targetScore}</span></div>
        ${p2Body}
      </div>
      <div class="split-divider">
        <span style="color:var(--p1-color);">${escapeHtml(p1Name)}: ${game.scores[0]}</span>
        <span style="color:var(--text-secondary);">First to ${game.targetScore}</span>
        <span style="color:var(--p2-color);">P2: ${game.scores[1]}</span>
      </div>
      <div class="split-half bottom-half ${game.isPlayerLocked(0) && !revealHtml ? 'locked-out' : ''}">
        <div style="display:flex;justify-content:space-between;font-size:0.76rem;font-weight:900;color:var(--p1-color);"><span>${escapeHtml(p1Name)}</span><span>Score: ${game.scores[0]} / ${game.targetScore}</span></div>
        ${p1Body}
      </div>
    </div>
  `;
}

function processMathResult(res) {
  if (!res || !res.accepted) return;
  if (res.pending) { soundManager.playClick(); render(); return; }
  if (appState.online.active) {
    if (res.correct) {
      const game = appState.activeGame;
      // Undo local score increment so applyOnlineQuizWin handles both phones uniformly
      game.scores[res.playerIndex] = Math.max(0, game.scores[res.playerIndex] - 1);
      game.winner = null;
      const roundIdx = appState.online.quizRoundIdx;
      onlineService.submitMove(onlineService.currentRoomCode, { type: 'quiz_win', roundIdx, playerIndex: appState.online.myPlayerIdx }).catch(() => {});
      applyOnlineQuizWin(roundIdx, appState.online.myPlayerIdx);
    } else {
      soundManager.playLose();
      render();
      appState.lockRefreshIds.push(setTimeout(() => render(), MATH_BLITZ_CONFIG.wrongPenaltyMs + 40));
    }
    return;
  }
  if (res.correct) {
    soundManager.playBoxCapture();
    if (appState.activeTimer) appState.activeTimer.pause();
    appState.mathReveal = {
      prompt: res.solvedQuestion.prompt,
      answer: res.solvedQuestion.answer,
      category: res.solvedQuestion.category,
      winner: res.playerIndex,
    };
    appState.pendingWinnerFinalize = res.winner !== null;
    render();
    appState.quizAdvanceId = setTimeout(() => advanceMathRoundNow(), 1100);
  } else {
    soundManager.playLose();
    render();
    appState.lockRefreshIds.push(setTimeout(() => render(), MATH_BLITZ_CONFIG.wrongPenaltyMs + 40));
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
        <button type="button" class="btn btn-primary btn-sm" data-lexi-next="true">${escapeHtml(t('next'))}</button>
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
  const disabled = game.isPlayerLocked(playerIdx) || game.winner !== null || Boolean(appState.quizAdvanceId);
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
    return `<div class="split-arena"><div class="split-half bottom-half ${game.isPlayerLocked(myIdx) && !meaningHtml ? 'locked-out' : ''}">${body}</div></div>`;
  }
  const p2Body = meaningHtml || `${questionCard}${renderLexiOptionsForPlayer(1)}`;
  const p1Body = meaningHtml || `${questionCard}${renderLexiOptionsForPlayer(0)}`;
  return `
    <div class="split-arena">
      <div class="split-half top-half ${game.isPlayerLocked(1) && !meaningHtml ? 'locked-out' : ''}">
        <div style="display:flex;justify-content:space-between;font-size:0.76rem;font-weight:900;color:var(--p2-color);"><span>Player 2</span><span>Score: ${game.scores[1]} / ${game.targetScore}</span></div>
        ${p2Body}
      </div>
      <div class="split-divider">
        <span style="color:var(--p1-color);">${escapeHtml(p1Name)}: ${game.scores[0]}</span>
        <span style="color:var(--text-secondary);">First to ${game.targetScore} · Better English</span>
        <span style="color:var(--p2-color);">P2: ${game.scores[1]}</span>
      </div>
      <div class="split-half bottom-half ${game.isPlayerLocked(0) && !meaningHtml ? 'locked-out' : ''}">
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
      game.scores[playerIdx] = Math.max(0, game.scores[playerIdx] - 1);
      game.winner = null;
      const roundIdx = appState.online.quizRoundIdx;
      onlineService.submitMove(onlineService.currentRoomCode, { type: 'quiz_win', roundIdx, playerIndex: appState.online.myPlayerIdx }).catch(() => {});
      applyOnlineQuizWin(roundIdx, appState.online.myPlayerIdx);
    } else {
      soundManager.playLose();
      render();
      appState.lockRefreshIds.push(setTimeout(() => render(), LEXI_DUEL_CONFIG.wrongPenaltyMs + 40));
    }
    return;
  }

  if (res.correct) {
    soundManager.playBoxCapture();
    if (appState.activeTimer) appState.activeTimer.pause();
    appState.meaningBanner = res.meaningCard;
    appState.pendingWinnerFinalize = res.winner !== null;
    render();
    appState.quizAdvanceId = setTimeout(() => advanceLexiRoundNow(), LEXI_DUEL_CONFIG.meaningReadDurationMs);
  } else {
    soundManager.playLose();
    render();
    appState.lockRefreshIds.push(setTimeout(() => render(), LEXI_DUEL_CONFIG.wrongPenaltyMs + 40));
  }
}

/* ============================================================================
 * MATCH RESOLUTION, ONLINE, TROPHIES, PROFILE (56 HEROES) & SETTINGS
 * ============================================================================ */

async function finalizeMatch(extra = {}) {
  const game = appState.activeGame;
  const mode = appState.selectedGame;
  const cfg = appState.matchConfig;
  const meta = GAME_META[mode];
  const remainingSec = appState.activeTimer ? appState.activeTimer.moveRemaining : null;
  const durationSec = Math.max(1, Math.round((Date.now() - appState.matchStartTime) / 1000));
  cleanupActiveMatch();

  const isOnline = appState.online.active;
  const myIdx = isOnline ? appState.online.myPlayerIdx : 0;
  const outcome = game.winner === myIdx ? 'win' : game.winner === 'draw' ? 'draw' : 'loss';
  const matchId = `qa_${mode}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  let scoreSummary = '';
  if (mode === GAME_MODES.DOT_DASH) scoreSummary = `${game.scores[0]}–${game.scores[1]} (${cfg.dotDashRows}×${cfg.dotDashCols})`;
  else if (mode === GAME_MODES.MATH_BLITZ || mode === GAME_MODES.LEXI_DUEL) scoreSummary = `${game.scores[0]}–${game.scores[1]}`;
  else if (cfg.tttVariant === 'ultimate') { const sc = game.getBoardScoreSummary(); scoreSummary = `${sc.p1}–${sc.p2} boards`; }
  else scoreSummary = `${cfg.tttVariant === 'infinity' ? 'Infinity' : 'Classic'} · ${game.moveCount} moves`;

  const rec = await profileManager.recordMatch({
    matchId, gameMode: mode, variant: mode === GAME_MODES.TIC_TAC_TOE ? cfg.tttVariant : null,
    outcome, vsAI: cfg.vsAI, difficulty: cfg.difficulty, scoreSummary,
    timeAttackEnabled: cfg.perMoveSec > 0, remainingSec, durationSec,
  });
  renderChrome();

  if (rec.newlyUnlocked.length > 0) {
    soundManager.playAchievement();
    rec.newlyUnlocked.forEach((ach, i) => setTimeout(() => showToast(`Achievement Unlocked: ${ach.title}`, `${ach.description} (+${ach.points} pts)`), i * 600));
  }
  if (outcome === 'win') soundManager.playWin();
  else if (outcome === 'loss') soundManager.playLose();
  else soundManager.playDraw();

  const heading = outcome === 'win' ? 'VICTORY' : outcome === 'loss' ? (cfg.vsAI || isOnline ? 'DEFEAT' : 'PLAYER 2 WINS') : 'MATCH DRAWN';

  showModal(`
    <div style="margin-bottom:10px;">${renderMascotHTML(outcome === 'loss' ? cfg.p2Mascot : cfg.p1Mascot, { size: 78, skinId: outcome === 'win' ? profileManager.profile.skinId : 'classic' })}</div>
    <div style="font-size:0.75rem;font-weight:900;letter-spacing:0.12em;color:var(--accent-secondary);text-transform:uppercase;">${escapeHtml(meta.name)} · ${escapeHtml(scoreSummary)}</div>
    <h2 style="margin:6px 0 16px;font-size:1.55rem;font-weight:900;">${heading}</h2>
    <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
      <button class="btn btn-secondary btn-sm" id="modal-share-btn" type="button">${icon('share', 14)} Share</button>
      <button class="btn btn-secondary btn-sm" id="modal-home-btn" type="button">Arena</button>
      <button class="btn btn-primary btn-sm" id="modal-rematch-btn" type="button">${icon('reset', 14)} Rematch</button>
    </div>
  `);
  $('modal-share-btn')?.addEventListener('click', () => { copyTextSafe(`QUADRA ARENA · ${meta.name}: ${heading} (${scoreSummary})`); showToast('Result Copied', 'Ready to share.'); });
  $('modal-home-btn')?.addEventListener('click', () => {
    closeModal();
    if (isOnline) exitOnlineRoom();
    navigate('home');
  });
  $('modal-rematch-btn')?.addEventListener('click', () => {
    closeModal();
    if (isOnline) {
      if (appState.online.role === 'host') {
        hostStartOnlineMatch();
      } else {
        if (onlineService.currentRoomCode) onlineService.sendEmote(onlineService.currentRoomCode, 'rematch').catch(() => {});
        showToast('Rematch Requested!', 'Waiting for Host to start the next round.');
        navigate('online');
      }
    } else {
      startMatch(mode);
    }
  });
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
}

function exitOnlineRoom() {
  onlineService.leaveRoom();
  appState.online.active = false;
  appState.online.room = null;
  appState.online.role = null;
  appState.online.matchSeq = 0;
  appState.online.processedEmotes = new Set();
  appState.online.emotesInitialized = false;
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

function applyOnlineQuizWin(roundIdx, winnerIdx) {
  const game = appState.activeGame;
  if (!game || game.winner !== null) return;
  if (appState.online.quizRoundSolved.has(roundIdx)) return;
  appState.online.quizRoundSolved.add(roundIdx);

  game.scores[winnerIdx] = (game.scores[winnerIdx] || 0) + 1;
  if (game.scores[winnerIdx] >= game.targetScore) {
    game.winner = winnerIdx;
  }

  const isMe = winnerIdx === appState.online.myPlayerIdx;
  if (isMe) soundManager.playBoxCapture();
  else soundManager.playLose();

  const q = appState.online.quizDeck[roundIdx] || game.currentQuestion;
  const room = appState.online.room;
  const winnerName = winnerIdx === 0
    ? (room?.players?.host?.displayName || 'Host')
    : (room?.players?.guest?.displayName || 'Guest');

  if (appState.selectedGame === GAME_MODES.MATH_BLITZ) {
    appState.mathReveal = {
      prompt: q.prompt,
      answer: q.answer,
      category: `${winnerName} +1`,
      winner: winnerIdx,
    };
    appState.pendingWinnerFinalize = game.winner !== null;
    render();
    appState.quizAdvanceId = setTimeout(() => advanceMathRoundNow(), 1300);
  } else if (appState.selectedGame === GAME_MODES.LEXI_DUEL) {
    appState.meaningBanner = q.entry || null;
    appState.pendingWinnerFinalize = game.winner !== null;
    render();
    appState.quizAdvanceId = setTimeout(() => advanceLexiRoundNow(), 2600);
  }
}

function startOnlineMatchLocal(room) {
  closeModal();
  appState.online.active = true;
  appState.online.room = room;
  appState.online.role = onlineService.currentRole;
  appState.online.myPlayerIdx = onlineService.currentRole === 'host' ? 0 : 1;
  appState.online.matchSeq = room.matchSeq || 1;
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
  if (appState.matchConfig.p2Mascot === appState.matchConfig.p1Mascot) {
    appState.matchConfig.p2Mascot = getMascot(appState.matchConfig.p1Mascot).rival;
  }

  startMatch(room.gameMode, true);

  if ((room.gameMode === GAME_MODES.MATH_BLITZ || room.gameMode === GAME_MODES.LEXI_DUEL) && appState.online.quizDeck.length > 0 && appState.activeGame) {
    appState.activeGame.currentQuestion = appState.online.quizDeck[0];
    appState.activeGame.round = 1;
    render();
  }
}

async function hostStartOnlineMatch() {
  const room = appState.online.room;
  const code = onlineService.currentRoomCode;
  if (!room || !code) return;
  const mode = room.gameMode;
  const cfg = room.config || {};
  const nextSeq = (room.matchSeq || 0) + 1;
  let questions = null;
  if (mode === GAME_MODES.MATH_BLITZ || mode === GAME_MODES.LEXI_DUEL) {
    questions = generateSyncedQuizDeck(mode, cfg.difficulty || 'medium', 30);
  }
  const res = await onlineService.startOnlineMatch(code, { gameMode: mode, config: cfg, questions, matchSeq: nextSeq });
  if (!res.ok) {
    showToast('Could Not Start Match', 'Check your connection and try again.');
  }
}

function handleOnlineRoomSnapshot(room) {
  if (!room) return;
  const prevGuest = appState.online.room?.players?.guest;
  appState.online.room = room;

  if (!prevGuest && room.players?.guest && onlineService.currentRole === 'host') {
    soundManager.playBoxCapture();
    showToast('Opponent Joined!', `${room.players.guest.displayName || 'Friend'} is ready in the lobby.`);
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

  // Launch match when host starts or triggers rematch
  if (room.status === 'playing' && (room.matchSeq || 1) > appState.online.matchSeq) {
    startOnlineMatchLocal(room);
  }

  // Apply incoming remote moves chronologically
  if (appState.online.active && room.status === 'playing' && (room.matchSeq || 1) === appState.online.matchSeq && room.moves) {
    const sortedMoves = Object.entries(room.moves).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    for (const [mKey, mv] of sortedMoves) {
      if (appState.online.processedMoves.has(mKey)) continue;
      appState.online.processedMoves.add(mKey);
      const p = mv?.payload;
      if (!p) continue;
      if (p.moveId && appState.online.processedMoves.has(p.moveId)) continue;
      if (p.moveId) appState.online.processedMoves.add(p.moveId);

      if (p.type === 'bt') handleBeastTacCell(p.index, true, true);
      else if (p.type === 'ut') handleUltimateCell(p.boardIdx, p.cellIdx, true, true);
      else if (p.type === 'dd') handleDotDashEdge(p.edgeType, p.r, p.c, true, true);
      else if (p.type === 'quiz_win') applyOnlineQuizWin(p.roundIdx, p.playerIndex);
    }
  }

  if (appState.view === 'online') render();
}

function subscribeToActiveRoom(code) {
  appState.online.emotesInitialized = false;
  appState.online.processedEmotes = new Set();
  onlineService.subscribeRoom(code, handleOnlineRoomSnapshot);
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

  return `
    <div class="glass-card" style="padding:16px;border-color:var(--accent-primary);">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
        <div>
          <div style="font-size:0.72rem;font-weight:800;color:var(--text-secondary);text-transform:uppercase;letter-spacing:0.08em;">Live Room · ${escapeHtml(meta.name)} (${escapeHtml(subLabel)})</div>
          <div style="font-size:1.55rem;font-weight:900;letter-spacing:0.18em;color:var(--accent-gold);margin-top:2px;">${escapeHtml(code)}</div>
        </div>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn btn-secondary btn-sm" id="copy-room-code-btn">Copy Code</button>
          <button type="button" class="btn btn-secondary btn-sm" id="leave-room-btn" style="color:#f87171;">Leave</button>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">
        <div class="glass-card" style="padding:12px;text-align:center;border-color:var(--p1-color);">
          <div style="display:flex;justify-content:center;margin-bottom:6px;">${renderMascotHTML(host?.mascotId || 'sakura_chan', { size: 44 })}</div>
          <div style="font-weight:900;font-size:0.86rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(host?.displayName || 'Host')}</div>
          <div style="font-size:0.7rem;font-weight:800;color:#4ade80;margin-top:2px;">HOST · READY</div>
        </div>
        <div class="glass-card" style="padding:12px;text-align:center;border-color:${guest ? 'var(--p2-color)' : 'rgba(148,163,184,0.22)'};">
          ${
            guest
              ? `<div style="display:flex;justify-content:center;margin-bottom:6px;">${renderMascotHTML(guest.mascotId || 'shiba_kun', { size: 44 })}</div>
                 <div style="font-weight:900;font-size:0.86rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(guest.displayName || 'Guest')}</div>
                 <div style="font-size:0.7rem;font-weight:800;color:#4ade80;margin-top:2px;">JOINED · READY</div>`
              : `<div style="height:44px;display:flex;align-items:center;justify-content:center;font-size:1.5rem;opacity:0.5;margin-bottom:6px;">⏳</div>
                 <div style="font-weight:800;font-size:0.82rem;color:var(--text-secondary);">Waiting for Friend</div>
                 <div style="font-size:0.68rem;color:var(--text-secondary);margin-top:2px;">Share code ${escapeHtml(code)}</div>`
          }
        </div>
      </div>

      ${
        role === 'host'
          ? `<button type="button" class="btn btn-primary" id="start-online-match-btn" style="width:100%;margin-bottom:10px;" ${guest ? '' : 'disabled'}>
              ${guest ? '⚔️ Start Live Match' : 'Waiting for Friend to Join...'}
            </button>`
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
                  <input id="join-room-input" class="field-input" maxlength="6" placeholder="Q7K9M2" style="text-transform:uppercase;letter-spacing:0.15em;font-weight:900;margin-bottom:10px;" />
                  <button type="button" class="btn btn-secondary" id="join-room-btn" style="width:100%;">Join Room</button>
                </div>
              </div>`
          : `<div class="history-row">
              <div style="display:flex;align-items:center;gap:10px;">${renderMascotHTML(p.mascotId, { size: 36, skinId: p.skinId })}<div><div style="font-weight:900;">${escapeHtml(p.displayName)}</div><div style="font-size:0.72rem;color:var(--text-secondary);">${escapeHtml(p.playerId)}</div></div></div>
              <div style="text-align:right;"><div style="font-weight:900;color:var(--accent-gold);">${p.stats.wins} Wins</div><div style="font-size:0.72rem;color:var(--text-secondary);">Best Streak: ${p.stats.bestStreak}</div></div>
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
  const packChars = getMascotsByPack(appState.activePackTab);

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
  const mStats = getMathStats();
  const bodyHtml = `
    <div>
      <div class="sheet-section-title">${escapeHtml(t('language_sec'))}</div>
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
          <button type="button" class="btn btn-secondary btn-sm" id="open-rulebook-btn">
            ${icon('book', 14)} ${escapeHtml(t('open_rules'))}
          </button>
        </div>
      </div>
    </div>

    <div>
      <div class="sheet-section-title">${escapeHtml(t('themes_sec'))}</div>
      <div class="theme-grid">
        ${themeEngine
          .getThemes()
          .map(
            (t) => `<button type="button" class="theme-card ${st.themeId === t.id ? 'active' : ''}" data-select-theme="${t.id}">
              <div class="swatch-row">${t.swatches.map((hex) => `<span class="swatch-dot" style="background:${hex};"></span>`).join('')}</div>
              <div style="font-weight:900;font-size:0.84rem;">${escapeHtml(t.name)}</div>
              <div style="font-size:0.7rem;color:var(--text-secondary);margin-top:2px;">${escapeHtml(t.tagline)}</div>
            </button>`
          )
          .join('')}
      </div>
    </div>

    <div>
      <div class="sheet-section-title">Arena Music & Audio</div>
      <div style="margin-bottom:10px;">
        <div style="font-weight:800;font-size:0.82rem;margin-bottom:6px;color:var(--text-secondary);">Background Track</div>
        <div class="seg-group">
          ${BGM_TRACKS.map((tr) => `<button type="button" class="seg-btn ${(st.musicTrack || 'royal_groove') === tr.id ? 'active' : ''}" data-select-track="${tr.id}">${escapeHtml(tr.name)}</button>`).join('')}
        </div>
      </div>
      <div class="setting-row"><div><div style="font-weight:800;font-size:0.86rem;">Master Mute</div></div><button type="button" class="toggle-switch ${st.masterMuted ? 'on' : ''}" id="set-mute-toggle"></button></div>
      <div class="setting-row"><div><div style="font-weight:800;font-size:0.86rem;">SFX Volume (${Math.round(st.sfxVolume * 100)}%)</div></div><input type="range" id="set-sfx-range" min="0" max="100" value="${Math.round(st.sfxVolume * 100)}" style="width:130px;" /></div>
      <div class="setting-row"><div><div style="font-weight:800;font-size:0.86rem;">Ambient Music (${Math.round(st.musicVolume * 100)}%)</div></div><input type="range" id="set-music-range" min="0" max="100" value="${Math.round(st.musicVolume * 100)}" style="width:130px;" /></div>
      <div class="setting-row"><div><div style="font-weight:800;font-size:0.86rem;">Reduced Motion</div></div><button type="button" class="toggle-switch ${st.reducedMotion ? 'on' : ''}" id="set-motion-toggle"></button></div>
    </div>

    <div>
      <div class="sheet-section-title">Data & Privacy</div>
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

  $('open-rulebook-btn')?.addEventListener('click', () => {
    soundManager.playClick();
    openRuleBookModal();
  });

  sheetBody.querySelectorAll('[data-select-theme]').forEach((b) =>
    b.addEventListener('click', async () => {
      soundManager.playClick();
      themeEngine.applyTheme(b.dataset.selectTheme);
      await profileManager.updateSettings({ themeId: b.dataset.selectTheme });
      openSettingsModal();
    })
  );

  sheetBody.querySelectorAll('[data-select-track]').forEach((b) =>
    b.addEventListener('click', async () => {
      soundManager.unlock();
      soundManager.playClick();
      await profileManager.updateSettings({ musicTrack: b.dataset.selectTrack, masterMuted: false });
      soundManager.configure(profileManager.settings);
      openSettingsModal();
    })
  );

  $('set-mute-toggle')?.addEventListener('click', async () => {
    await profileManager.updateSettings({ masterMuted: !profileManager.settings.masterMuted });
    soundManager.configure(profileManager.settings);
    openSettingsModal();
  });

  $('set-sfx-range')?.addEventListener('input', async (e) => {
    await profileManager.updateSettings({ sfxVolume: Number(e.target.value) / 100 });
    soundManager.configure(profileManager.settings);
  });

  $('set-music-range')?.addEventListener('input', async (e) => {
    await profileManager.updateSettings({ musicVolume: Number(e.target.value) / 100 });
    soundManager.configure(profileManager.settings);
  });

  $('set-motion-toggle')?.addEventListener('click', async () => {
    const next = !profileManager.settings.reducedMotion;
    await profileManager.updateSettings({ reducedMotion: next });
    document.body.classList.toggle('reduced-motion', next);
    openSettingsModal();
  });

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

function render() {
  document.body.classList.toggle('in-match', appState.view === 'play');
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
      soundManager.playClick();
      appState.selectedGame = el.dataset.launchGame;
      appState.matchConfig.p1Mascot = profileManager.profile.mascotId;
      appState.view = 'setup';
      renderChrome(); render();
    })
  );
  main.querySelectorAll('[data-quick-hero]').forEach((b) =>
    b.addEventListener('click', async () => {
      soundManager.playClick();
      await profileManager.updateProfile({ mascotId: b.dataset.quickHero });
      appState.matchConfig.p1Mascot = b.dataset.quickHero;
      render();
    })
  );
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
  main.querySelectorAll('[data-p1-mascot]').forEach((b) => b.addEventListener('click', () => { soundManager.playClick(); appState.matchConfig.p1Mascot = b.dataset.p1Mascot; render(); }));
  main.querySelectorAll('[data-p2-mascot]').forEach((b) => b.addEventListener('click', () => { soundManager.playClick(); appState.matchConfig.p2Mascot = b.dataset.p2Mascot; render(); }));
  $('start-match-btn')?.addEventListener('click', () => { soundManager.playClick(); startMatch(appState.selectedGame); });

  $('exit-match-btn')?.addEventListener('click', () => {
    if (appState.online.active) {
      appState.online.active = false;
      navigate('online');
    } else {
      navigate('home');
    }
  });
  $('match-audio-btn')?.addEventListener('click', async () => {
    await profileManager.updateSettings({ masterMuted: !profileManager.settings.masterMuted });
    soundManager.configure(profileManager.settings);
    if (!profileManager.settings.masterMuted) soundManager.unlock();
    render();
  });
  $('restart-match-btn')?.addEventListener('click', () => { soundManager.playClick(); startMatch(appState.selectedGame); });
  main.querySelectorAll('[data-bt-cell]').forEach((c) => c.addEventListener('click', () => handleBeastTacCell(Number(c.dataset.btCell))));
  main.querySelectorAll('[data-ut-b]').forEach((c) => c.addEventListener('click', () => handleUltimateCell(Number(c.dataset.utB), Number(c.dataset.utC))));
  main.querySelectorAll('[data-dd-type]').forEach((l) => l.addEventListener('click', () => handleDotDashEdge(l.dataset.ddType, Number(l.dataset.ddR), Number(l.dataset.ddC))));
  main.querySelectorAll('[data-math-opt]').forEach((b) => b.addEventListener('click', () => { if (!appState.quizAdvanceId) processMathResult(appState.activeGame.submitAnswer(Number(b.dataset.player), Number(b.dataset.mathOpt), Date.now())); }));
  main.querySelectorAll('[data-math-digit]').forEach((b) => b.addEventListener('click', () => { if (!appState.quizAdvanceId) processMathResult(appState.activeGame.appendDigit(Number(b.dataset.player), Number(b.dataset.mathDigit), Date.now())); }));
  main.querySelectorAll('[data-math-back]').forEach((b) => b.addEventListener('click', () => { soundManager.playClick(); appState.activeGame.backspaceDigit(Number(b.dataset.mathBack)); render(); }));
  main.querySelectorAll('[data-math-clear]').forEach((b) => b.addEventListener('click', () => { soundManager.playClick(); appState.activeGame.clearDigits(Number(b.dataset.mathClear)); render(); }));
  main.querySelectorAll('[data-lexi-opt]').forEach((b) => b.addEventListener('click', () => handleLexiChoice(Number(b.dataset.player), b.dataset.lexiOpt)));
  main.querySelectorAll('[data-math-next]').forEach((b) => b.addEventListener('click', () => { soundManager.playClick(); advanceMathRoundNow(); }));
  main.querySelectorAll('[data-lexi-next]').forEach((b) => b.addEventListener('click', () => { soundManager.playClick(); advanceLexiRoundNow(); }));

  main.querySelectorAll('[data-online-tab]').forEach((b) => b.addEventListener('click', () => { soundManager.playClick(); appState.onlineTab = b.dataset.onlineTab; render(); }));
  $('open-firebase-config-btn')?.addEventListener('click', openFirebaseConfigModal);
  $('copy-room-code-btn')?.addEventListener('click', () => {
    if (onlineService.currentRoomCode) {
      copyTextSafe(onlineService.currentRoomCode);
      showToast('Room Code Copied', `Share ${onlineService.currentRoomCode} with your friend!`);
    }
  });
  $('online-game-select')?.addEventListener('change', (e) => {
    appState.online.createGame = e.target.value;
    render();
  });
  $('online-ttt-variant')?.addEventListener('change', (e) => { appState.online.createTttVariant = e.target.value; });
  $('online-dd-grid')?.addEventListener('change', (e) => { appState.online.createDotDash = e.target.value; });
  $('online-quiz-diff')?.addEventListener('change', (e) => { appState.online.createDifficulty = e.target.value; });

  $('leave-room-btn')?.addEventListener('click', () => {
    soundManager.playClick();
    exitOnlineRoom();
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
  document.body.classList.toggle('reduced-motion', Boolean(st.reducedMotion));

  // Ensure saved mascot exists in 56-character registry
  if (!getMascot(profileManager.profile.mascotId)) {
    await profileManager.updateProfile({ mascotId: 'sakura_chan' });
  }
  appState.matchConfig.p1Mascot = profileManager.profile.mascotId;
  appState.matchConfig.dotDashRows = st.dotDashRows || 6;
  appState.matchConfig.dotDashCols = st.dotDashCols || 4;

  $('top-profile-btn')?.addEventListener('click', () => { soundManager.playClick(); openProfileModal(); });
  $('top-lang-btn')?.addEventListener('click', async () => {
    soundManager.playClick();
    const lg = cycleLanguage();
    await profileManager.updateSettings({ language: lg.id });
    renderChrome();
    render();
    showToast(lg.native, lg.name, 1800);
  });
  $('top-streak-chip')?.addEventListener('click', () => navigate('trophies'));
  $('top-settings-btn')?.addEventListener('click', () => { soundManager.playClick(); openSettingsModal(); });

  renderChrome();
  render();
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }
}

initApp();
