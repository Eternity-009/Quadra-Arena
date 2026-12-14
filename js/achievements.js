/**
 * QUADRA ARENA — Achievement & Reward Engine
 * Updated for the 4-game lineup: Tic-Tac-Toe (Classic, Infinity, Ultimate),
 * Dot Dash (Custom Grid), Math Blitz, and Lexi Duel.
 */

import { GAME_MODES, TIME_ATTACK_CONFIG } from './config.js';

export const ACHIEVEMENTS = [
  {
    id: 'first_victory',
    title: 'FIRST VICTORY',
    description: 'Win your first match in any Quadra Arena mode.',
    icon: 'trophy',
    tier: 'bronze',
    points: 50,
    check: (stats, ctx) => ctx.outcome === 'win' && stats.wins >= 1,
  },
  {
    id: 'rising_beast',
    title: 'RISING BEAST',
    description: 'Win 3 consecutive matches without a defeat.',
    icon: 'flame',
    tier: 'bronze',
    points: 100,
    check: (stats, ctx) => ctx.outcome === 'win' && stats.currentStreak >= 3,
  },
  {
    id: 'arena_dominator',
    title: 'ARENA DOMINATOR',
    description: 'Win 5 consecutive matches in a row.',
    icon: 'crown',
    tier: 'silver',
    points: 200,
    check: (stats, ctx) => ctx.outcome === 'win' && stats.currentStreak >= 5,
  },
  {
    id: 'legendary_predator',
    title: 'LEGENDARY PREDATOR',
    description: 'Achieve an unstoppable 10-match winning streak.',
    icon: 'bolt',
    tier: 'gold',
    points: 400,
    check: (stats, ctx) => ctx.outcome === 'win' && stats.currentStreak >= 10,
  },
  {
    id: 'quadra_immortal',
    title: 'QUADRA IMMORTAL',
    description: 'Reach 20 consecutive wins in the Arena.',
    icon: 'star',
    tier: 'mythic',
    points: 1000,
    check: (stats, ctx) => ctx.outcome === 'win' && stats.currentStreak >= 20,
  },
  {
    id: 'infinity_master',
    title: 'INFINITY MASTER',
    description: 'Win a match in Infinity (No-Draw) Tic-Tac-Toe.',
    icon: 'infinity',
    tier: 'silver',
    points: 150,
    check: (stats, ctx) => ctx.outcome === 'win' && ctx.gameMode === GAME_MODES.TIC_TAC_TOE && ctx.variant === 'infinity',
  },
  {
    id: 'ultimate_thinker',
    title: 'ULTIMATE THINKER',
    description: 'Win a full Ultimate 9×9 Tic-Tac-Toe match.',
    icon: 'grid',
    tier: 'gold',
    points: 250,
    check: (stats, ctx) => ctx.outcome === 'win' && ctx.gameMode === GAME_MODES.TIC_TAC_TOE && ctx.variant === 'ultimate',
  },
  {
    id: 'square_master',
    title: 'SQUARE MASTER',
    description: 'Win a Dot Dash (Dots & Boxes) match on any grid size.',
    icon: 'dots',
    tier: 'bronze',
    points: 100,
    check: (stats, ctx) => ctx.outcome === 'win' && ctx.gameMode === GAME_MODES.DOT_DASH,
  },
  {
    id: 'math_prodigy',
    title: 'MATH PRODIGY',
    description: 'Win a Math Blitz mental arithmetic match.',
    icon: 'math',
    tier: 'bronze',
    points: 120,
    check: (stats, ctx) => ctx.outcome === 'win' && ctx.gameMode === GAME_MODES.MATH_BLITZ,
  },
  {
    id: 'numpad_ninja',
    title: 'NUMPAD NINJA',
    description: 'Win a Hard-mode Math Blitz match using the direct 0–9 numpad.',
    icon: 'bolt',
    tier: 'gold',
    points: 350,
    check: (stats, ctx) => ctx.outcome === 'win' && ctx.gameMode === GAME_MODES.MATH_BLITZ && ctx.difficulty === 'hard',
  },
  {
    id: 'lexicon_legend',
    title: 'LEXICON LEGEND',
    description: 'Win a Lexi Duel vocabulary & spelling battle.',
    icon: 'book',
    tier: 'silver',
    points: 150,
    check: (stats, ctx) => ctx.outcome === 'win' && ctx.gameMode === GAME_MODES.LEXI_DUEL,
  },
  {
    id: 'last_second_hero',
    title: 'LAST SECOND HERO',
    description: 'Win a Time Attack match with 2.5 seconds or less remaining.',
    icon: 'clock',
    tier: 'gold',
    points: 300,
    check: (stats, ctx) =>
      ctx.outcome === 'win' &&
      ctx.timeAttackEnabled === true &&
      typeof ctx.remainingSec === 'number' &&
      ctx.remainingSec > 0 &&
      ctx.remainingSec <= TIME_ATTACK_CONFIG.lastSecondHeroThresholdSec,
  },
  {
    id: 'quadra_explorer',
    title: 'QUADRA EXPLORER',
    description: 'Complete at least one match in all four Quadra Arena games.',
    icon: 'compass',
    tier: 'silver',
    points: 200,
    check: (stats) => {
      const m = stats.byGame || {};
      return (
        (m[GAME_MODES.TIC_TAC_TOE]?.played || 0) > 0 &&
        (m[GAME_MODES.DOT_DASH]?.played || 0) > 0 &&
        (m[GAME_MODES.MATH_BLITZ]?.played || 0) > 0 &&
        (m[GAME_MODES.LEXI_DUEL]?.played || 0) > 0
      );
    },
  },
];

export function evaluateAchievements(profile, matchContext) {
  if (!profile || !profile.stats) return [];
  if (!profile.unlockedAchievements) profile.unlockedAchievements = {};

  const newlyUnlocked = [];
  const nowIso = new Date().toISOString();

  for (const ach of ACHIEVEMENTS) {
    if (profile.unlockedAchievements[ach.id]) continue;
    try {
      if (ach.check(profile.stats, matchContext)) {
        profile.unlockedAchievements[ach.id] = {
          unlockedAt: nowIso,
          points: ach.points,
        };
        newlyUnlocked.push(ach);
      }
    } catch {}
  }
  return newlyUnlocked;
}

export function getAchievementPoints(profile) {
  if (!profile || !profile.unlockedAchievements) return 0;
  return Object.values(profile.unlockedAchievements).reduce((sum, rec) => sum + (rec.points || 0), 0);
}
