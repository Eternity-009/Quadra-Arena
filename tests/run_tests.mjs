/**
 * QUADRA ARENA — Automated Regression & Multiplayer Concurrency Test Suite
 * Run via: npm test
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BeastTacGame } from '../js/games/beastTac.js';
import { UltimateTacGame } from '../js/games/ultimateTac.js';
import { DotDashGame } from '../js/games/dotDash.js';
import { MathBlitzGame } from '../js/games/mathBlitz.js';
import { LexiDuelGame } from '../js/games/lexiDuel.js';
import { OnlineMultiplayerService } from '../js/online.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

console.log('Running Quadra Arena Test Suite...');

// 1. Tic-Tac-Toe Classic & Infinity
await test('BeastTac Classic detects win line cleanly', () => {
  const g = new BeastTacGame('classic');
  for (const idx of [0, 3, 1, 4]) assert.equal(g.makeMove(idx).valid, true);
  const res = g.makeMove(2);
  assert.equal(res.winner, 0);
  assert.deepEqual(g.winLine, [0, 1, 2]);
});

await test('BeastTac Infinity vanishes oldest mark on 4th move', () => {
  const g = new BeastTacGame('infinity');
  for (const idx of [0, 1, 3, 5, 8, 7, 2]) assert.equal(g.makeMove(idx).valid, true);
  assert.equal(g.board[0], null);
  assert.equal(g.board[2], 0);
});

// 2. Ultimate Tic-Tac-Toe & Dot Dash
await test('UltimateTac routes activeBoard correctly', () => {
  const g = new UltimateTacGame();
  assert.equal(g.makeMove(4, 0).valid, true);
  assert.equal(g.activeBoard, 0);
});

await test('DotDash accepts valid edge and rejects duplicate edge', () => {
  const g = new DotDashGame(3, 3);
  assert.equal(g.makeMove('h', 0, 0).valid, true);
  assert.equal(g.makeMove('h', 0, 0).valid, false);
});

// 3. Math Blitz & Lexi Duel: simultaneous dual-player independence + invalid playerIndex guards
await test('MathBlitz isolates P1/P2 locks and rejects invalid player indices', () => {
  const g = new MathBlitzGame({ difficulty: 'medium' });
  const now = Date.now();
  const wrong = g.currentQuestion.options.find((o) => o !== g.currentQuestion.answer);

  assert.equal(g.submitAnswer(-1, g.currentQuestion.answer, now).accepted, false);
  assert.equal(g.submitAnswer(2, g.currentQuestion.answer, now).accepted, false);
  assert.equal(g.appendDigit(99, 5, now).accepted, false);
  assert.equal(g.backspaceDigit(-1), '');
  assert.equal(g.clearDigits(3), '');

  // Invalid digits must be rejected without mutating typed state
  const prevTyped = g.typed[0];
  for (const bad of [-1, 10, 12, 1.5, NaN, Infinity, '5', '', null, undefined]) {
    assert.equal(g.appendDigit(0, bad, now).accepted, false, `Expected rejection for digit: ${String(bad)}`);
    assert.equal(g.typed[0], prevTyped, `State mutated on invalid digit: ${String(bad)}`);
  }

  const r1 = g.submitAnswer(0, wrong, now);
  const r2 = g.submitAnswer(1, g.currentQuestion.answer, now);
  assert.equal(r1.accepted && !r1.correct, true);
  assert.equal(r2.accepted && r2.correct, true);
  assert.deepEqual(g.scores, [0, 1]);
});

await test('LexiDuel isolates P1/P2 locks and rejects invalid player indices', () => {
  const g = new LexiDuelGame({ difficulty: 'medium' });
  const now = Date.now();
  const wrong = g.currentQuestion.options.find((o) => o !== g.currentQuestion.answer);

  assert.equal(g.submitAnswer(-1, g.currentQuestion.answer, now).accepted, false);
  assert.equal(g.submitAnswer(2, g.currentQuestion.answer, now).accepted, false);
  assert.equal(g.isPlayerLocked(5, now), true);

  const r1 = g.submitAnswer(0, wrong, now);
  const r2 = g.submitAnswer(1, g.currentQuestion.answer, now);
  assert.equal(r1.accepted && !r1.correct, true);
  assert.equal(r2.accepted && r2.correct, true);
  assert.deepEqual(g.scores, [0, 1]);
});

// 4. Online Quiz Simultaneous-Tap + Rematch Write-Once (!data.exists()) RTDB Rules
await test('Online claimQuizRound enforces applyLocally:false and strict write-once keys across 5 rematches', async () => {
  const store = new Map();
  const makeStrictSdk = () => ({
    dbMod: {
      ref: (_db, p) => ({ path: p }),
      serverTimestamp: () => Date.now(),
      runTransaction: async (refObj, fn, opts) => {
        assert.equal(opts?.applyLocally, false);
        assert.match(refObj.path, /^rooms\/[A-Z0-9]{6}\/roundWinners\/\d+$/);
        await new Promise((r) => setTimeout(r, Math.floor(Math.random() * 3)));
        const existed = store.has(refObj.path);
        const cur = existed ? structuredClone(store.get(refObj.path)) : null;
        const nxt = fn(cur);
        if (nxt === undefined) return { committed: false, snapshot: { val: () => structuredClone(cur) } };
        if (existed) throw new Error(`PERMISSION_DENIED: ${refObj.path}`);
        store.set(refObj.path, structuredClone(nxt));
        return { committed: true, snapshot: { val: () => structuredClone(nxt) } };
      },
    },
  });

  const host = new OnlineMultiplayerService();
  const guest = new OnlineMultiplayerService();
  host.db = {}; host._isSocketConnected = true; host.user = { uid: 'host_u' }; host.sdk = makeStrictSdk();
  guest.db = {}; guest._isSocketConnected = true; guest.user = { uid: 'guest_u' }; guest.sdk = makeStrictSdk();

  // Missing / invalid matchSeq or roundIdx must be rejected before defaulting to 1
  for (const badSeq of [undefined, null, 0, -1, 1.5, NaN, 'abc']) {
    const r = await host.claimQuizRound('TEST13', badSeq, 0, 0);
    assert.equal(r.ok, false, `Expected rejection for matchSeq: ${String(badSeq)}`);
    assert.equal(r.won, false);
  }
  for (const badPlayer of [-1, 2, 99, '0', null, undefined]) {
    const r = await host.claimQuizRound('TEST13', 1, 0, badPlayer);
    assert.equal(r.ok, false, `Expected rejection for playerIndex: ${String(badPlayer)}`);
    assert.equal(r.won, false);
  }
  assert.equal(store.size, 0, 'No RTDB write should happen for invalid matchSeq or playerIndex');

  // Numeric string matchSeq ('9') must normalize cleanly and compare against seqNum (9)
  const strTx = await host.claimQuizRound('TEST13', '9', 0, 0);
  assert.equal(strTx.ok, true);
  assert.equal(strTx.won, true);
  assert.equal(strTx.winner.matchSeq, 9);

  for (let seq = 1; seq <= 5; seq++) {
    const hs = [0, 0], gs = [0, 0];
    let roundIdx = 0;
    while (hs[0] < 10 && hs[1] < 10) {
      const [ht, gt] = await Promise.all([
        host.claimQuizRound('TEST13', seq, roundIdx, 0),
        guest.claimQuizRound('TEST13', seq, roundIdx, 1),
      ]);
      assert.equal(ht.ok && gt.ok, true);
      assert.equal(ht.winner.playerIndex, gt.winner.playerIndex);
      assert.equal(ht.winner.roundIdx, roundIdx);
      assert.equal(ht.winner.matchSeq, seq);
      hs[ht.winner.playerIndex] += 1;
      gs[gt.winner.playerIndex] += 1;
      roundIdx += 1;
    }
    assert.deepEqual(hs, gs);
  }
});

// 5. Service Worker & CSS static integrity
await test('sw.js scopes cache cleanup to quadra-arena-* and precaches only existing files', () => {
  const sw = fs.readFileSync(path.join(repoRoot, 'sw.js'), 'utf8');
  assert.ok(sw.includes("startsWith(CACHE_PREFIX)"), 'sw.js must only delete quadra-arena-* caches');
  assert.ok(sw.includes('NAV_TIMEOUT_MS'), 'sw.js must have navigation timeout fallback');
  const m = sw.match(/CORE_ASSETS\s*=\s*\[([\s\S]*?)\]/m);
  assert.ok(m, 'CORE_ASSETS array missing in sw.js');
  const assets = [...m[1].matchAll(/['"]([^'"]+)['"]/g)].map((x) => x[1]);
  for (const a of assets) {
    if (a === './' || a === '/') continue;
    assert.ok(fs.existsSync(path.join(repoRoot, a.replace(/^\.\//, ''))), `Missing SW asset: ${a}`);
  }
});

await test('styles.css braces are balanced and split-screen GPU optimizations are intact', () => {
  const css = fs.readFileSync(path.join(repoRoot, 'styles.css'), 'utf8');
  assert.equal((css.match(/\{/g) || []).length, (css.match(/\}/g) || []).length);
  assert.ok(css.includes('contain: layout style paint;'));
  assert.ok(css.includes('backdrop-filter: none !important;'));
  assert.ok(css.includes('prefers-reduced-motion: reduce'));
});

await test('Accessibility and IndexedDB lifecycle guards are present in app.js and storage.js', () => {
  const app = fs.readFileSync(path.join(repoRoot, 'js/app.js'), 'utf8');
  const storage = fs.readFileSync(path.join(repoRoot, 'js/storage.js'), 'utf8');
  assert.ok(app.includes('aria-current="page"'), 'Missing aria-current on bottom nav');
  assert.ok(app.includes('aria-label="Dialog"'), 'Missing aria-label on generic dialog');
  assert.ok(app.includes("e.key === 'Tab'"), 'Missing Tab focus trap on dialog');
  assert.ok(storage.includes('onversionchange'), 'Missing IndexedDB onversionchange');
  assert.ok(storage.includes('onblocked'), 'Missing IndexedDB onblocked');
});

console.log(`\nALL ${passed} TESTS PASSED!`);
