/**
 * QUADRA ARENA — Game 3: Math Blitz Engine (v2.7)
 * - Easy: 1–10 tables + 4 plausible MCQ options
 * - Medium: 11–19 tables, squares (11²–30²), cubes (2³–15³), roots & critical arithmetic
 * - Hard: Direct single-row 0–9 on-screen numpad typing
 * - Expansion Booster Pack: 21–25 tables, 31²–40² squares/roots, clean Percentages
 * - Adaptive Spaced Repetition: missed questions persist in localStorage and return (~28% rate)
 */

import { MATH_BLITZ_CONFIG } from '../config.js';

const MATH_ADAPTIVE_KEY = 'quadra_math_adaptive_v1';
let mathExpansionEnabled = false;

export function setMathExpansion(enabled) {
  mathExpansionEnabled = Boolean(enabled);
}

export function getMathStats() {
  const list = loadMathMistakes();
  return {
    expansionEnabled: mathExpansionEnabled,
    mistakeCount: list.length,
  };
}

function loadMathMistakes() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(MATH_ADAPTIVE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveMathMistakes(list) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(MATH_ADAPTIVE_KEY, JSON.stringify(list.slice(0, 40)));
  } catch {
    // ignore
  }
}

export function recordMathOutcome(question, isCorrect, difficulty) {
  if (!question || !question.prompt) return;
  const list = loadMathMistakes();
  const idx = list.findIndex((item) => item.prompt === question.prompt);
  if (isCorrect) {
    if (idx !== -1) {
      list[idx].wrongCount = (list[idx].wrongCount || 1) - 1;
      if (list[idx].wrongCount <= 0) list.splice(idx, 1);
      saveMathMistakes(list);
    }
  } else {
    const baseCat = String(question.category || '').replace(/^Review · /, '');
    if (idx !== -1) {
      list[idx].wrongCount = Math.min(3, (list[idx].wrongCount || 1) + 1);
    } else {
      list.unshift({
        prompt: question.prompt,
        answer: question.answer,
        category: baseCat,
        options: question.options,
        difficulty,
        wrongCount: 1,
      });
    }
    saveMathMistakes(list);
  }
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildOptions(answer, stepHints = [1, 2, 10, -1, -2, -10]) {
  const set = new Set([answer]);
  let guard = 0;
  while (set.size < 4 && guard < 80) {
    guard++;
    const delta = stepHints[Math.floor(Math.random() * stepHints.length)];
    const candidate = answer + delta * randInt(1, 2);
    if (candidate >= 0 && candidate !== answer) {
      set.add(candidate);
    }
  }
  let offset = 1;
  while (set.size < 4) {
    if (answer + offset >= 0) set.add(answer + offset);
    offset++;
  }
  return shuffle(Array.from(set));
}

export function generateMathQuestion(category = 'all', difficulty = 'medium') {
  const selectedList = Array.isArray(category)
    ? (category.length ? category : ['all'])
    : [category || 'all'];
  const isAll = selectedList.includes('all');

  // ~28% spaced-repetition review of previously missed questions
  const mistakes = loadMathMistakes().filter((m) => !m.difficulty || m.difficulty === difficulty);
  if (mistakes.length > 0 && isAll && Math.random() < 0.28) {
    const pick = mistakes[Math.floor(Math.random() * mistakes.length)];
    return {
      category: `Review · ${pick.category || 'Practice'}`,
      prompt: pick.prompt,
      answer: pick.answer,
      options: shuffle(pick.options && pick.options.length === 4 ? pick.options : buildOptions(pick.answer)),
    };
  }

  const cats = mathExpansionEnabled && difficulty !== 'easy'
    ? ['tables', 'squares', 'cubes', 'arithmetic', 'percent']
    : ['tables', 'squares', 'cubes', 'arithmetic'];
  const pool = isAll ? cats : selectedList;
  const chosen = pool[Math.floor(Math.random() * pool.length)];

  if (chosen === 'percent') {
    const pcts = [5, 10, 12, 15, 20, 25, 30, 40, 50, 75];
    const p = pcts[Math.floor(Math.random() * pcts.length)];
    const base = randInt(2, 18) * 20;
    const ans = Math.round((p * base) / 100);
    return {
      category: 'Booster %',
      prompt: `${p}% of ${base}`,
      answer: ans,
      options: buildOptions(ans, [5, -5, 10, -10, 2, -2, 15, -15]),
    };
  }

  if (chosen === 'tables') {
    const isEasy = difficulty === 'easy';
    const useBooster = !isEasy && mathExpansionEnabled && Math.random() < 0.35;
    const a = isEasy ? randInt(1, 10) : (useBooster ? randInt(21, 25) : randInt(11, 19));
    const b = isEasy ? randInt(1, 10) : randInt(3, 9);
    const ans = a * b;
    return {
      category: isEasy ? '1–10 Table' : (useBooster ? '21–25 Booster' : '11–19 Table'),
      prompt: `${a} × ${b}`,
      answer: ans,
      options: buildOptions(ans, [a, -a, b, -b, 10, -10, 2, -2]),
    };
  }

  if (chosen === 'squares') {
    const askRoot = Math.random() < 0.45;
    const maxN = difficulty === 'easy' ? 20 : (mathExpansionEnabled ? 40 : 30);
    const n = randInt(11, maxN);
    const sq = n * n;
    if (askRoot) {
      return {
        category: 'Square Root',
        prompt: `√${sq}`,
        answer: n,
        options: buildOptions(n, [1, -1, 2, -2, 3, -3, 10]),
      };
    }
    return {
      category: n > 30 ? 'Booster Square' : 'Square',
      prompt: `${n}²`,
      answer: sq,
      options: buildOptions(sq, [n, -n, 10, -10, 20, -20, 4, -4]),
    };
  }

  if (chosen === 'cubes') {
    const askRoot = Math.random() < 0.48;
    const n = difficulty === 'easy' ? randInt(2, 10) : randInt(3, 15);
    const cb = n * n * n;
    if (askRoot) {
      return {
        category: 'Cube Root',
        prompt: `∛${cb}`,
        answer: n,
        options: buildOptions(n, [1, -1, 2, -2, 3, -3]),
      };
    }
    return {
      category: 'Cube',
      prompt: `${n}³`,
      answer: cb,
      options: buildOptions(cb, [n * n, -n * n, 10, -10, 100, -100, 8, -8]),
    };
  }

  // Critical Addition, Subtraction, Multiplication & Division
  const roll = Math.random();
  if (roll < 0.32) {
    const a = difficulty === 'easy' ? randInt(48, 189) : randInt(137, 689);
    const b = difficulty === 'easy' ? randInt(27, 99) : randInt(78, 398);
    const ans = a + b;
    return {
      category: 'Critical Add',
      prompt: `${a} + ${b}`,
      answer: ans,
      options: buildOptions(ans, [10, -10, 1, -1, 100, -100, 2, -2]),
    };
  }
  if (roll < 0.64) {
    const a = difficulty === 'easy' ? randInt(91, 240) : randInt(302, 914);
    const b = difficulty === 'easy' ? randInt(28, a - 15) : randInt(127, a - 38);
    const ans = a - b;
    return {
      category: 'Critical Sub',
      prompt: `${a} − ${b}`,
      answer: ans,
      options: buildOptions(ans, [10, -10, 1, -1, 100, -100, 2, -2]),
    };
  }
  if (roll < 0.82) {
    const divisor = randInt(3, difficulty === 'easy' ? 12 : 19);
    const quotient = randInt(4, difficulty === 'easy' ? 12 : 18);
    const dividend = divisor * quotient;
    return {
      category: 'Division',
      prompt: `${dividend} ÷ ${divisor}`,
      answer: quotient,
      options: buildOptions(quotient, [1, -1, 2, -2, 3, -3]),
    };
  }
  const a = randInt(6, 15);
  const b = randInt(6, 14);
  const ans = a * b;
  return {
    category: 'Multiply',
    prompt: `${a} × ${b}`,
    answer: ans,
    options: buildOptions(ans, [a, -a, b, -b, 10, -10]),
  };
}

export class MathBlitzGame {
  constructor({ category = 'all', difficulty = 'medium', targetScore = MATH_BLITZ_CONFIG.targetScore, vsAI = true } = {}) {
    this.category = category;
    this.difficulty = difficulty;
    this.targetScore = targetScore;
    this.vsAI = vsAI;
    this.reset();
  }

  reset() {
    this.scores = [0, 0];
    this.round = 0;
    this.winner = null;
    this.currentQuestion = null;
    this.typed = ['', ''];
    this.lockUntil = [0, 0];
    this.lastRoundResult = null;
    this.nextQuestion();
  }

  isNumpadMode() {
    return this.difficulty === 'hard';
  }

  nextQuestion() {
    this.round += 1;
    this.typed = ['', ''];
    this.lockUntil = [0, 0];
    this.currentQuestion = generateMathQuestion(this.category, this.difficulty);
    return this.currentQuestion;
  }

  _isValidPlayer(playerIndex) {
    return playerIndex === 0 || playerIndex === 1;
  }

  isPlayerLocked(playerIndex, nowMs = Date.now()) {
    if (!this._isValidPlayer(playerIndex)) return true;
    return nowMs < this.lockUntil[playerIndex];
  }

  appendDigit(playerIndex, digit, nowMs = Date.now()) {
    if (!this._isValidPlayer(playerIndex)) return { accepted: false, reason: 'Invalid player' };
    if (typeof digit !== 'number' || !Number.isInteger(digit) || digit < 0 || digit > 9) {
      return { accepted: false, reason: 'Invalid digit' };
    }
    if (this.winner !== null || this.isPlayerLocked(playerIndex, nowMs)) {
      return { accepted: false, locked: true };
    }
    const str = this.typed[playerIndex];
    if (str.length >= 6) return { accepted: false };
    this.typed[playerIndex] = str + String(digit);

    const ansStr = String(this.currentQuestion.answer);
    if (this.typed[playerIndex] === ansStr) {
      return this.submitAnswer(playerIndex, Number(this.typed[playerIndex]), nowMs);
    }
    if (this.typed[playerIndex].length >= ansStr.length) {
      return this.submitAnswer(playerIndex, Number(this.typed[playerIndex]), nowMs);
    }
    return { accepted: true, pending: true, typed: this.typed[playerIndex] };
  }

  backspaceDigit(playerIndex) {
    if (!this._isValidPlayer(playerIndex)) return '';
    this.typed[playerIndex] = this.typed[playerIndex].slice(0, -1);
    return this.typed[playerIndex];
  }

  clearDigits(playerIndex) {
    if (!this._isValidPlayer(playerIndex)) return '';
    this.typed[playerIndex] = '';
    return '';
  }

  submitAnswer(playerIndex, value, nowMs = Date.now()) {
    if (!this._isValidPlayer(playerIndex)) return { accepted: false, reason: 'Invalid player' };
    if (this.winner !== null) return { accepted: false, reason: 'Match finished' };
    if (this.isPlayerLocked(playerIndex, nowMs)) {
      return { accepted: false, locked: true, reason: 'Cooldown active' };
    }

    const numeric = Number(value);
    const correct = numeric === this.currentQuestion.answer;

    if (correct) {
      if (playerIndex === 0) recordMathOutcome(this.currentQuestion, true, this.difficulty);
      this.scores[playerIndex] += 1;
      const solvedQ = this.currentQuestion;
      this.lastRoundResult = { winner: playerIndex, question: solvedQ };
      if (this.scores[playerIndex] >= this.targetScore) {
        this.winner = playerIndex;
      }
      return {
        accepted: true,
        correct: true,
        playerIndex,
        scores: [...this.scores],
        winner: this.winner,
        solvedQuestion: solvedQ,
      };
    }

    if (playerIndex === 0) recordMathOutcome(this.currentQuestion, false, this.difficulty);
    this.typed[playerIndex] = '';
    this.lockUntil[playerIndex] = nowMs + MATH_BLITZ_CONFIG.wrongPenaltyMs;
    return {
      accepted: true,
      correct: false,
      playerIndex,
      lockedUntil: this.lockUntil[playerIndex],
    };
  }

  handleQuestionTimeout() {
    if (this.winner !== null) return { winner: this.winner };
    if (this.vsAI) {
      this.scores[1] += 1;
      if (this.scores[1] >= this.targetScore) {
        this.winner = 1;
      }
    }
    const missedQ = this.currentQuestion;
    recordMathOutcome(missedQ, false, this.difficulty);
    return {
      timedOut: true,
      missedQuestion: missedQ,
      scores: [...this.scores],
      winner: this.winner,
    };
  }
}
