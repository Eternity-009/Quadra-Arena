/**
 * QUADRA ARENA — Dynamic Context-Aware Commentary System
 * Friendly, humorous, non-repeating reactions adapting to streak, match type,
 * difficulty, close finishes, mental math speed, and vocabulary mastery.
 */

const POOLS = {
  victory_general: [
    "That wasn't a move. That was a masterclass.",
    'The arena has officially recognised its new champion.',
    'Your opponent needs a strategy update.',
    'Absolutely legendary. The board never stood a chance.',
    'Clean execution. Frame that match and hang it in the hall of fame.',
  ],
  victory_streak: [
    'Unstoppable momentum! Streak counter is overheating.',
    'Back-to-back dominance. Somebody check the scoreboard thermostat.',
    'Another rival swept aside — the streak marches on!',
  ],
  victory_hard_ai: [
    'You just outsmarted Hard mode. The silicon is sweating.',
    'Human intuition 1, ruthless algorithm 0. Respect.',
  ],
  victory_math: [
    'Human calculator status officially unlocked!',
    'Lightning arithmetic — the numbers surrendered immediately.',
    '11–19 tables and roots? You made that look effortless.',
  ],
  victory_lexi: [
    'Dictionary royalty! Your vocabulary is operating on another level.',
    'Eloquent, meticulous, and victorious — pure wordcraft.',
    'Spelling, synonyms, antonyms — clean sweep across the lexicon!',
  ],
  victory_close: [
    'Razor-thin margin! Every single point mattered down to the wire.',
    'A photo-finish victory — nerves of steel!',
  ],
  victory_last_second: [
    'Buzzer-beater brilliance! Won with mere seconds left on the clock.',
    'Beat the rival AND beat the ticking clock. Ice in your veins.',
  ],
  defeat_general: [
    'A brave attempt. The rematch arc begins now.',
    'Your opponent brought their A-game today.',
    'The arena has chosen another champion this round.',
    'Your revenge story starts in the next match.',
  ],
  draw_general: [
    'Deadlock! Classic pen-and-paper stalemate.',
    'Evenly matched from the opening move to the final square.',
    'Honours even — nobody gave an inch.',
  ],
};

class CommentaryEngine {
  constructor() {
    this.lastPicked = new Map();
  }

  _pick(poolKey) {
    const list = POOLS[poolKey] || POOLS.victory_general;
    const prev = this.lastPicked.get(poolKey);
    const candidates = list.length > 1 && prev ? list.filter((l) => l !== prev) : list;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    this.lastPicked.set(poolKey, chosen);
    return chosen;
  }

  getReaction({
    outcome = 'win',
    gameMode = 'tic_tac_toe',
    streak = 0,
    difficulty = 'medium',
    vsAI = true,
    isClose = false,
    isLastSecond = false,
  } = {}) {
    if (outcome === 'draw') return this._pick('draw_general');
    if (outcome === 'loss') return this._pick('defeat_general');
    if (isLastSecond) return this._pick('victory_last_second');
    if (gameMode === 'math_blitz' && Math.random() < 0.72) return this._pick('victory_math');
    if (gameMode === 'lexi_duel' && Math.random() < 0.72) return this._pick('victory_lexi');
    if (vsAI && difficulty === 'hard') return this._pick('victory_hard_ai');
    if (streak >= 3 && Math.random() < 0.65) return this._pick('victory_streak');
    if (isClose && Math.random() < 0.65) return this._pick('victory_close');
    return this._pick('victory_general');
  }
}

export const commentary = new CommentaryEngine();
