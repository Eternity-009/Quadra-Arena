/**
 * QUADRA ARENA v3.0.0 — Central Configuration
 */

export const APP_VERSION = '3.0.0';

export const GAME_MODES = {
  TIC_TAC_TOE: 'tic_tac_toe',
  DOT_DASH: 'dot_dash',
  MATH_BLITZ: 'math_blitz',
  LEXI_DUEL: 'lexi_duel',
};

export const TTT_VARIANTS = [
  { id: 'classic', label: 'Classic 3×3', desc: 'Pen & paper rules — draws possible' },
  { id: 'infinity', label: 'Infinity (No Draw)', desc: 'Max 3 marks per player; oldest vanishes' },
  { id: 'ultimate', label: 'Ultimate 9×9', desc: '9 interconnected routed boards' },
];

export const GAME_META = {
  [GAME_MODES.TIC_TAC_TOE]: {
    id: GAME_MODES.TIC_TAC_TOE,
    name: 'Tic-Tac-Toe',
    subtitle: 'Classic · Infinity · Ultimate',
    badge: '3 EVOLUTIONS',
    icon: 'grid',
    cardAccent: '#8b5cf6',
    supportsTimeAttack: true,
    description: 'Classic pen-and-paper 3×3, Infinity no-draw mode, or full 9×9 Ultimate Tic-Tac-Toe.',
  },
  [GAME_MODES.DOT_DASH]: {
    id: GAME_MODES.DOT_DASH,
    name: 'Dot Dash',
    subtitle: 'Custom Rectangular Grid',
    badge: 'CUSTOM GRID',
    icon: 'dots',
    cardAccent: '#14b8a6',
    supportsTimeAttack: true,
    description: 'Connect adjacent dots on square or tall phone grids (up to 16×8) and chain bonus turns.',
  },
  [GAME_MODES.MATH_BLITZ]: {
    id: GAME_MODES.MATH_BLITZ,
    name: 'Math Blitz',
    subtitle: 'Mental Speed & Tables',
    badge: 'SPLIT-SCREEN',
    icon: 'math',
    cardAccent: '#06b6d4',
    supportsTimeAttack: false,
    description: '1–10 (Easy) & 11–19 tables, squares, cubes, roots & adaptive review. 4 options or direct 0–9 Hard numpad.',
  },
  [GAME_MODES.LEXI_DUEL]: {
    id: GAME_MODES.LEXI_DUEL,
    name: 'Lexi Duel',
    subtitle: 'Better English & EN+HI Dictionary',
    badge: 'VOCAB & DICT',
    icon: 'book',
    cardAccent: '#f59e0b',
    supportsTimeAttack: false,
    description: 'Better English, English+Hindi Dictionary mode, 3-letter spelling, adaptive review & instant meanings.',
  },
};

export const TIME_ATTACK_CONFIG = {
  perMoveOptions: [
    { label: 'Off', seconds: 0 },
    { label: '10s', seconds: 10 },
    { label: '15s', seconds: 15 },
    { label: '20s', seconds: 20 },
  ],
  timeoutRuleOptions: [
    { id: 'forfeit', label: 'Forfeit Match' },
    { id: 'skip_random', label: 'Auto-Move' },
  ],
  warningThresholdSec: 3,
  lastSecondHeroThresholdSec: 2.5,
};

export const DOT_DASH_CONFIG = {
  presets: [
    { label: '3×3', rows: 3, cols: 3 },
    { label: '4×4', rows: 4, cols: 4 },
    { label: '6×4 Phone', rows: 6, cols: 4 },
    { label: '8×5 Tall', rows: 8, cols: 5 },
    { label: '10×6 Pro', rows: 10, cols: 6 },
    { label: '12×6 Long', rows: 12, cols: 6 },
  ],
  minRows: 3,
  maxRows: 16,
  minCols: 3,
  maxCols: 8,
  defaultRows: 6,
  defaultCols: 4,
};

export const MATH_BLITZ_CONFIG = {
  categories: [
    { id: 'all', label: 'All Mix' },
    { id: 'tables', label: 'Tables' },
    { id: 'squares', label: 'Squares & √' },
    { id: 'cubes', label: 'Cubes & ∛' },
    { id: 'arithmetic', label: 'Critical + − × ÷' },
  ],
  singlePlayerTimers: { easy: 10, medium: 7, hard: 5 },
  targetScore: 10,
  wrongPenaltyMs: 1200,
};

export const LEXI_DUEL_CONFIG = {
  categories: [
    { id: 'all', label: 'All Mix' },
    { id: 'dictionary', label: 'Dictionary (EN+HI)' },
    { id: 'upgrade', label: 'Better English' },
    { id: 'spelling', label: '3-Letter Spelling' },
    { id: 'synonym', label: 'Synonyms' },
    { id: 'antonym', label: 'Antonyms' },
  ],
  singlePlayerTimers: { easy: 12, medium: 9, hard: 7 },
  targetScore: 8,
  wrongPenaltyMs: 1200,
  meaningReadDurationMs: 9000,
};

export const AI_DIFFICULTIES = [
  { id: 'easy', label: 'Easy', tagline: 'Relaxed sparring' },
  { id: 'medium', label: 'Medium', tagline: 'Tactical rival' },
  { id: 'hard', label: 'Hard', tagline: 'Grandmaster' },
];

export const DEFAULT_SETTINGS = {
  themeId: 'midnight_royale',
  language: 'en',
  expansionUnlocked: false,
  masterMuted: false,
  sfxVolume: 0.75,
  musicVolume: 0.22,
  reducedMotion: false,
  defaultTimeAttackSec: 0,
  timeoutRule: 'forfeit',
  dotDashRows: 6,
  dotDashCols: 4,
};
