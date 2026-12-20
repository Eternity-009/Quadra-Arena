/**
 * QUADRA ARENA — Game 4: Lexi Duel Engine (v2.7)
 * - 500+ curated Core English+Hindi words + Expansion Pack (800+ total)
 * - Dedicated English + Hindi Dictionary Mode
 * - Adaptive Spaced Repetition: missed words return (~30% rate) until mastered,
 *   while mastered words stay fresh without repeating until the full pool cycles.
 * - Easy mode: simple everyday English fill-in-the-blanks (with Hindi meanings)
 */

import { LEXI_DUEL_CONFIG } from '../config.js';
import { CORE_VOCAB_BANK, EXPANSION_VOCAB_BANK } from '../vocabData.js';

const ADAPTIVE_KEY = 'quadra_lexi_adaptive_v1';
let expansionEnabled = false;
let onlineBonusWords = [];

export const VOCAB_BANK = CORE_VOCAB_BANK;

export function setVocabExpansion(enabled, extraWords = []) {
  expansionEnabled = Boolean(enabled);
  if (Array.isArray(extraWords) && extraWords.length) {
    onlineBonusWords = extraWords;
  }
}

export function getActiveVocabBank() {
  if (!expansionEnabled) return CORE_VOCAB_BANK;
  return [...CORE_VOCAB_BANK, ...EXPANSION_VOCAB_BANK, ...onlineBonusWords];
}

function loadAdaptive() {
  try {
    if (typeof localStorage === 'undefined') return { mistakes: {}, mastered: {} };
    const raw = localStorage.getItem(ADAPTIVE_KEY);
    if (!raw) return { mistakes: {}, mastered: {} };
    const parsed = JSON.parse(raw);
    return {
      mistakes: parsed && typeof parsed.mistakes === 'object' ? parsed.mistakes : {},
      mastered: parsed && typeof parsed.mastered === 'object' ? parsed.mastered : {},
    };
  } catch {
    return { mistakes: {}, mastered: {} };
  }
}

function saveAdaptive(state) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(ADAPTIVE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function recordLexiOutcome(word, isCorrect) {
  if (!word) return;
  const st = loadAdaptive();
  if (isCorrect) {
    if (st.mistakes[word]) {
      st.mistakes[word] -= 1;
      if (st.mistakes[word] <= 0) {
        delete st.mistakes[word];
        st.mastered[word] = true;
      }
    } else {
      st.mastered[word] = true;
    }
  } else {
    st.mistakes[word] = Math.min(3, (st.mistakes[word] || 0) + 1);
    delete st.mastered[word];
  }
  saveAdaptive(st);
}

export function getVocabStats() {
  const st = loadAdaptive();
  const active = getActiveVocabBank();
  return {
    coreCount: CORE_VOCAB_BANK.length,
    expansionCount: EXPANSION_VOCAB_BANK.length + onlineBonusWords.length,
    activeCount: active.length,
    expansionEnabled,
    mistakeCount: Object.keys(st.mistakes).length,
    masteredCount: Object.keys(st.mastered).length,
  };
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickAdaptiveEntry(pool, usedWords) {
  const st = loadAdaptive();
  const mistakeKeys = Object.keys(st.mistakes).filter((w) => !usedWords.has(w));

  // ~30% spaced-repetition review for missed words
  if (mistakeKeys.length > 0 && Math.random() < 0.30) {
    const mistakePool = pool.filter((v) => st.mistakes[v.word] && !usedWords.has(v.word));
    if (mistakePool.length > 0) {
      const entry = mistakePool[Math.floor(Math.random() * mistakePool.length)];
      usedWords.add(entry.word);
      return { entry, isReview: true };
    }
  }

  // Prefer fresh unmastered & unused words
  let fresh = pool.filter((v) => !usedWords.has(v.word) && !st.mastered[v.word]);
  if (fresh.length === 0) {
    fresh = pool.filter((v) => !usedWords.has(v.word));
  }
  if (fresh.length === 0) {
    usedWords.clear();
    fresh = pool;
  }
  const entry = fresh[Math.floor(Math.random() * fresh.length)];
  usedWords.add(entry.word);
  return { entry, isReview: false };
}

function buildDailyUpgrade(entry, bank, isReview) {
  const distractors = new Set([entry.word]);
  for (const item of shuffle(bank)) {
    if (item.word !== entry.word && item.everyday !== entry.everyday) {
      distractors.add(item.word);
    }
    if (distractors.size >= 4) break;
  }
  return {
    type: 'upgrade',
    badge: isReview ? 'Review · Better English' : 'Better English',
    prompt: `Upgrade: "${entry.everyday}"`,
    subPrompt: `Pick the classic elevated word for ${entry.everyday}`,
    answer: entry.word,
    options: shuffle(Array.from(distractors)),
    entry,
  };
}

function buildMissing3Letters(entry, isReview) {
  const letters = entry.word.split('');
  const pool = [];
  for (let i = 1; i < letters.length; i++) pool.push(i);
  const count = Math.min(3, pool.length);
  const chosenIndices = shuffle(pool).slice(0, count).sort((a, b) => a - b);

  const missing = chosenIndices.map((idx) => letters[idx]);
  const masked = letters.map((ch, idx) => (chosenIndices.includes(idx) ? '_' : ch)).join(' ');
  const correctSeq = missing.join(' · ');

  const perms = new Set([correctSeq]);
  if (missing.length === 3) {
    const [a, b, c] = missing;
    for (const ord of shuffle([
      [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a],
    ])) {
      const fmt = ord.join(' · ');
      if (fmt !== correctSeq) perms.add(fmt);
      if (perms.size >= 4) break;
    }
  }
  const near = ['A', 'E', 'I', 'O', 'U', 'R', 'S', 'T', 'N', 'L'];
  while (perms.size < 4) {
    const fake = [...missing];
    fake[Math.floor(Math.random() * fake.length)] = near[Math.floor(Math.random() * near.length)];
    const fmt = fake.join(' · ');
    if (fmt !== correctSeq) perms.add(fmt);
  }

  return {
    type: 'spelling',
    badge: isReview ? 'Review · 3-Letter Spelling' : '3-Letter Sequence',
    prompt: masked,
    subPrompt: `Hint: Better word for "${entry.everyday}"`,
    answer: correctSeq,
    options: shuffle(Array.from(perms)),
    entry,
  };
}

function buildSynonymOrAntonym(entry, type, bank, isReview) {
  const isSyn = type === 'synonym';
  const correct = isSyn ? entry.synonym : entry.antonym;
  const distractors = new Set([correct]);

  for (const item of shuffle(bank)) {
    if (item.word === entry.word) continue;
    const candidate = isSyn ? item.synonym : item.antonym;
    if (candidate && candidate !== correct) distractors.add(candidate);
    if (distractors.size >= 4) break;
  }

  return {
    type,
    badge: isReview ? `Review · ${isSyn ? 'Synonym' : 'Antonym'}` : (isSyn ? 'Synonym' : 'Antonym'),
    prompt: entry.word,
    subPrompt: isSyn ? 'Choose the closest synonym' : 'Choose the exact antonym',
    answer: correct,
    options: shuffle(Array.from(distractors)),
    entry,
  };
}

function buildDictionaryQuestion(entry, bank, isReview) {
  const askWordFromMeaning = Math.random() < 0.5;
  if (askWordFromMeaning) {
    const distractors = new Set([entry.word]);
    for (const item of shuffle(bank)) {
      if (item.word !== entry.word) distractors.add(item.word);
      if (distractors.size >= 4) break;
    }
    return {
      type: 'dictionary',
      badge: isReview ? 'Review · Dictionary (EN+HI)' : 'Dictionary (EN+HI)',
      prompt: entry.hindi ? `${entry.hindi}` : entry.everyday,
      subPrompt: entry.meaning,
      answer: entry.word,
      options: shuffle(Array.from(distractors)),
      entry,
    };
  }

  const formatOpt = (item) => {
    const shortEn = item.everyday || item.meaning.split(/[.;]/)[0];
    return item.hindi ? `${shortEn} · ${item.hindi}` : shortEn;
  };
  const correct = formatOpt(entry);
  const distractors = new Set([correct]);
  for (const item of shuffle(bank)) {
    if (item.word === entry.word) continue;
    const cand = formatOpt(item);
    if (cand !== correct) distractors.add(cand);
    if (distractors.size >= 4) break;
  }
  return {
    type: 'dictionary',
    badge: isReview ? 'Review · Dictionary (EN+HI)' : 'Dictionary (EN+HI)',
    prompt: entry.word,
    subPrompt: 'Choose the correct English + Hindi meaning',
    answer: correct,
    options: shuffle(Array.from(distractors)),
    entry,
  };
}

export const EASY_FILL_BANK = [
  { word: 'APPLE', pos: 'noun', everyday: 'Fruit', meaning: 'A crisp, sweet red or green fruit.', hindi: 'सेब', synonym: 'Fruit', antonym: 'Stone', blank: 'She ate a sweet red ____ for lunch.' },
  { word: 'WATER', pos: 'noun', everyday: 'Drink', meaning: 'Clear liquid that all living things need to drink.', hindi: 'पानी', synonym: 'Liquid', antonym: 'Fire', blank: 'Drink plenty of clean ____ every day.' },
  { word: 'HAPPY', pos: 'adj', everyday: 'Glad', meaning: 'Feeling joyful, cheerful, and smiling.', hindi: 'खुश', synonym: 'Glad', antonym: 'Sad', blank: 'The children felt very ____ on the holiday.' },
  { word: 'SMILE', pos: 'noun', everyday: 'Grin', meaning: 'A cheerful expression with the corners of the mouth turned up.', hindi: 'मुस्कान', synonym: 'Grin', antonym: 'Frown', blank: 'A warm ____ makes everyone feel welcome.' },
  { word: 'SUNNY', pos: 'adj', everyday: 'Bright', meaning: 'Full of warm, bright sunshine.', hindi: 'धूप वाला', synonym: 'Bright', antonym: 'Rainy', blank: 'It is a warm and ____ morning outside.' },
  { word: 'BRAVE', pos: 'adj', everyday: 'Bold', meaning: 'Ready to face danger or fear with courage.', hindi: 'बहादुर', synonym: 'Bold', antonym: 'Scared', blank: 'The ____ firefighter saved the little kitten.' },
  { word: 'MUSIC', pos: 'noun', everyday: 'Song', meaning: 'Pleasant sounds arranged in rhythm and melody.', hindi: 'संगीत', synonym: 'Melody', antonym: 'Silence', blank: 'Everyone danced when the ____ started playing.' },
  { word: 'LIGHT', pos: 'noun', everyday: 'Glow', meaning: 'Brightness that lets us see clearly.', hindi: 'रोशनी', synonym: 'Glow', antonym: 'Dark', blank: 'Turn on the ____ so we can read.' },
  { word: 'RIVER', pos: 'noun', everyday: 'Stream', meaning: 'A large natural stream of flowing fresh water.', hindi: 'नदी', synonym: 'Stream', antonym: 'Desert', blank: 'Small boats sailed gently down the ____.' },
  { word: 'CLOUD', pos: 'noun', everyday: 'Mist', meaning: 'A soft white or grey mass floating in the sky.', hindi: 'बादल', synonym: 'Mist', antonym: 'Ground', blank: 'A fluffy white ____ floated across the blue sky.' },
  { word: 'CLEAN', pos: 'adj', everyday: 'Neat', meaning: 'Free from dirt, dust, or mess.', hindi: 'साफ़', synonym: 'Neat', antonym: 'Dirty', blank: 'Always keep your hands ____ before eating.' },
  { word: 'SMART', pos: 'adj', everyday: 'Clever', meaning: 'Quick to learn, think, and solve problems.', hindi: 'होशियार', synonym: 'Clever', antonym: 'Silly', blank: 'That was a very ____ answer to the puzzle.' },
  { word: 'PLANT', pos: 'noun', everyday: 'Tree', meaning: 'A living green thing that grows in soil.', hindi: 'पौधा', synonym: 'Sprout', antonym: 'Rock', blank: 'Water the little green ____ by the window.' },
  { word: 'STORY', pos: 'noun', everyday: 'Tale', meaning: 'An account of real or imagined events.', hindi: 'कहानी', synonym: 'Tale', antonym: 'Silence', blank: 'Grandma told us a funny bedtime ____.' },
  { word: 'TRAIN', pos: 'noun', everyday: 'Rail', meaning: 'Connected railway cars that carry passengers on tracks.', hindi: 'रेलगाड़ी', synonym: 'Express', antonym: 'Boat', blank: 'We boarded the fast ____ at the station.' },
  { word: 'FRIEND', pos: 'noun', everyday: 'Buddy', meaning: 'A person you like, trust, and enjoy spending time with.', hindi: 'दोस्त', synonym: 'Buddy', antonym: 'Enemy', blank: 'My best ____ sits right next to me in class.' },
  { word: 'SCHOOL', pos: 'noun', everyday: 'Class', meaning: 'A place where students go to learn new things.', hindi: 'स्कूल', synonym: 'Academy', antonym: 'Home', blank: 'The bus drops us right at the ____ gate.' },
  { word: 'FLOWER', pos: 'noun', everyday: 'Bloom', meaning: 'The colorful, pretty part of a plant.', hindi: 'फूल', synonym: 'Bloom', antonym: 'Weed', blank: 'A bright yellow ____ bloomed in the pot.' },
  { word: 'GARDEN', pos: 'noun', everyday: 'Yard', meaning: 'A piece of ground where flowers and plants grow.', hindi: 'बगीचा', synonym: 'Park', antonym: 'Desert', blank: 'Butterflies love flying around the ____.' },
  { word: 'PLANET', pos: 'noun', everyday: 'World', meaning: 'A large round body in space that orbits a star.', hindi: 'ग्रह', synonym: 'World', antonym: 'Star', blank: 'Earth is the blue ____ we all live on.' },
  { word: 'WINTER', pos: 'noun', everyday: 'Cold', meaning: 'The coldest season of the year.', hindi: 'सर्दी', synonym: 'Frost', antonym: 'Summer', blank: 'We wear warm sweaters during ____.' },
  { word: 'SUMMER', pos: 'noun', everyday: 'Hot', meaning: 'The warmest season of the year.', hindi: 'गर्मी', synonym: 'Warmth', antonym: 'Winter', blank: 'Mangoes taste best in the ____ season.' },
  { word: 'HONEST', pos: 'adj', everyday: 'True', meaning: 'Always telling the truth and being fair.', hindi: 'ईमानदार', synonym: 'Truthful', antonym: 'Dishonest', blank: 'An ____ person never tells lies.' },
  { word: 'GENTLE', pos: 'adj', everyday: 'Soft', meaning: 'Kind, soft, and careful in manner.', hindi: 'कोमल / विनम्र', synonym: 'Kind', antonym: 'Rough', blank: 'Be ____ when holding a tiny puppy.' },
];

function buildEasyFillQuestion(entry, isReview) {
  const useSentenceBlank = Math.random() < 0.65;
  if (useSentenceBlank) {
    const distractors = new Set([entry.word]);
    for (const item of shuffle(EASY_FILL_BANK)) {
      if (item.word !== entry.word) distractors.add(item.word);
      if (distractors.size >= 4) break;
    }
    return {
      type: 'spelling',
      badge: isReview ? 'Review · Fill in the Blank' : 'Fill in the Blank',
      prompt: entry.blank,
      subPrompt: 'Choose the right word to complete the sentence',
      answer: entry.word,
      options: shuffle(Array.from(distractors)),
      entry,
    };
  }
  const letters = entry.word.split('');
  const idx = 1 + Math.floor(Math.random() * (letters.length - 1));
  const ansLetter = letters[idx];
  const masked = letters.map((ch, i) => (i === idx ? '_' : ch)).join(' ');
  const pool = shuffle(['A', 'E', 'I', 'O', 'U', 'R', 'S', 'T', 'N', 'L', 'M', 'P']);
  const opts = new Set([ansLetter]);
  for (const ch of pool) {
    if (ch !== ansLetter) opts.add(ch);
    if (opts.size >= 4) break;
  }
  return {
    type: 'spelling',
    badge: isReview ? 'Review · Fill the Letter' : 'Fill the Letter',
    prompt: masked,
    subPrompt: entry.meaning,
    answer: ansLetter,
    options: shuffle(Array.from(opts)),
    entry,
  };
}

export function generateLexiQuestion(category = 'all', usedWords = new Set(), difficulty = 'medium') {
  const bank = getActiveVocabBank();
  const selectedList = Array.isArray(category)
    ? (category.length ? category : ['all'])
    : [category || 'all'];
  const isAll = selectedList.includes('all');
  const modes = ['upgrade', 'spelling', 'synonym', 'antonym', 'dictionary'];
  const chosen = isAll
    ? (difficulty === 'easy' ? 'easy_fill' : modes[Math.floor(Math.random() * modes.length)])
    : selectedList[Math.floor(Math.random() * selectedList.length)];

  // Dedicated Dictionary (EN+HI) mode works on all difficulties
  if (chosen === 'dictionary') {
    const { entry, isReview } = pickAdaptiveEntry(bank, usedWords);
    return buildDictionaryQuestion(entry, bank, isReview);
  }

  if (difficulty === 'easy' && (chosen === 'easy_fill' || chosen === 'synonym' || chosen === 'antonym' || chosen === 'spelling')) {
    const { entry, isReview } = pickAdaptiveEntry(EASY_FILL_BANK, usedWords);
    if (chosen === 'synonym' || chosen === 'antonym') {
      const isSyn = chosen === 'synonym';
      const correct = isSyn ? entry.synonym : entry.antonym;
      const distractors = new Set([correct]);
      for (const item of shuffle(EASY_FILL_BANK)) {
        const cand = isSyn ? item.synonym : item.antonym;
        if (cand && cand !== correct) distractors.add(cand);
        if (distractors.size >= 4) break;
      }
      return {
        type: chosen,
        badge: isReview ? `Review · ${isSyn ? 'Synonym' : 'Antonym'}` : (isSyn ? 'Synonym' : 'Antonym'),
        prompt: entry.word,
        subPrompt: isSyn ? 'Choose the closest word' : 'Choose the opposite word',
        answer: correct,
        options: shuffle(Array.from(distractors)),
        entry,
      };
    }
    return buildEasyFillQuestion(entry, isReview);
  }

  const { entry, isReview } = pickAdaptiveEntry(bank, usedWords);
  if (chosen === 'upgrade') return buildDailyUpgrade(entry, bank, isReview);
  if (chosen === 'spelling') return buildMissing3Letters(entry, isReview);
  return buildSynonymOrAntonym(entry, chosen, bank, isReview);
}

export class LexiDuelGame {
  constructor({ category = 'all', difficulty = 'medium', targetScore = LEXI_DUEL_CONFIG.targetScore, vsAI = true } = {}) {
    this.category = category;
    this.difficulty = difficulty;
    this.targetScore = targetScore;
    this.vsAI = vsAI;
    this.usedWords = new Set();
    this.reset();
  }

  reset() {
    this.scores = [0, 0];
    this.round = 0;
    this.winner = null;
    this.currentQuestion = null;
    this.lockUntil = [0, 0];
    this.lastSolvedMeaning = null;
    this.usedWords.clear();
    this.nextQuestion();
  }

  nextQuestion() {
    this.round += 1;
    this.lockUntil = [0, 0];
    this.currentQuestion = generateLexiQuestion(this.category, this.usedWords, this.difficulty);
    return this.currentQuestion;
  }

  _isValidPlayer(playerIndex) {
    return playerIndex === 0 || playerIndex === 1;
  }

  isPlayerLocked(playerIndex, nowMs = Date.now()) {
    if (!this._isValidPlayer(playerIndex)) return true;
    return nowMs < this.lockUntil[playerIndex];
  }

  submitAnswer(playerIndex, chosenOption, nowMs = Date.now()) {
    if (!this._isValidPlayer(playerIndex)) return { accepted: false, reason: 'Invalid player' };
    if (this.winner !== null) return { accepted: false, reason: 'Match finished' };
    if (this.isPlayerLocked(playerIndex, nowMs)) {
      return { accepted: false, locked: true, reason: 'Cooldown active' };
    }

    const correct = chosenOption === this.currentQuestion.answer;
    const entry = this.currentQuestion.entry;
    if (correct) {
      if (playerIndex === 0) recordLexiOutcome(entry.word, true);
      this.scores[playerIndex] += 1;
      this.lastSolvedMeaning = {
        word: entry.word,
        everyday: entry.everyday,
        pos: entry.pos,
        meaning: entry.meaning,
        hindi: entry.hindi || '',
        synonym: entry.synonym,
        antonym: entry.antonym,
        correctAnswer: this.currentQuestion.answer,
        winner: playerIndex,
      };
      if (this.scores[playerIndex] >= this.targetScore) this.winner = playerIndex;
      return {
        accepted: true,
        correct: true,
        playerIndex,
        scores: [...this.scores],
        winner: this.winner,
        meaningCard: this.lastSolvedMeaning,
      };
    }

    if (playerIndex === 0) recordLexiOutcome(entry.word, false);
    this.lockUntil[playerIndex] = nowMs + LEXI_DUEL_CONFIG.wrongPenaltyMs;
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
      if (this.scores[1] >= this.targetScore) this.winner = 1;
    }
    const entry = this.currentQuestion.entry;
    recordLexiOutcome(entry.word, false);
    this.lastSolvedMeaning = {
      word: entry.word,
      everyday: entry.everyday,
      pos: entry.pos,
      meaning: entry.meaning,
      hindi: entry.hindi || '',
      synonym: entry.synonym,
      antonym: entry.antonym,
      correctAnswer: this.currentQuestion.answer,
      winner: this.vsAI ? 1 : null,
    };
    return {
      timedOut: true,
      meaningCard: this.lastSolvedMeaning,
      scores: [...this.scores],
      winner: this.winner,
    };
  }
}
