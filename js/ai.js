/**
 * QUADRA ARENA — Unified AI Engine
 * Provides Easy, Medium, and Hard (Minimax / Heuristic / Chain-aware) AI
 * for Beast Tac, Ultimate Tac, Dot Dash, and Goal Rush.
 */

export const WIN_LINES_3X3 = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function evaluate3x3(board) {
  for (const line of WIN_LINES_3X3) {
    const [a, b, c] = line;
    if (board[a] !== null && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { winner: 'draw', line: null };
  }
  return { winner: null, line: null };
}

/* ============================================================================
 * 1. BEAST TAC AI (3x3) — Easy / Medium / Hard (Optimal Alpha-Beta Minimax)
 * ============================================================================ */

function findImmediateMove3x3(board, player) {
  for (let i = 0; i < 9; i++) {
    if (board[i] === null) {
      board[i] = player;
      const res = evaluate3x3(board);
      board[i] = null;
      if (res.winner === player) return i;
    }
  }
  return -1;
}

function minimax3x3(board, depth, isMax, aiPlayer, humanPlayer, alpha, beta) {
  const res = evaluate3x3(board);
  if (res.winner === aiPlayer) return 10 - depth;
  if (res.winner === humanPlayer) return depth - 10;
  if (res.winner === 'draw') return 0;

  if (isMax) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = aiPlayer;
        const val = minimax3x3(board, depth + 1, false, aiPlayer, humanPlayer, alpha, beta);
        board[i] = null;
        if (val > best) best = val;
        if (best > alpha) alpha = best;
        if (beta <= alpha) break;
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = humanPlayer;
        const val = minimax3x3(board, depth + 1, true, aiPlayer, humanPlayer, alpha, beta);
        board[i] = null;
        if (val < best) best = val;
        if (best < beta) beta = best;
        if (beta <= alpha) break;
      }
    }
    return best;
  }
}

function applyInfinityMoveSim(board, queues, idx, player) {
  const nb = board.slice();
  const nq = [queues[0].slice(), queues[1].slice()];
  if (nq[player].length >= 3) {
    const oldest = nq[player].shift();
    if (nb[oldest] === player) nb[oldest] = null;
  }
  nb[idx] = player;
  nq[player].push(idx);
  return { board: nb, queues: nq };
}

function findImmediateMoveInfinity(board, queues, player) {
  for (let i = 0; i < 9; i++) {
    if (board[i] === null) {
      const next = applyInfinityMoveSim(board, queues, i, player);
      if (evaluate3x3(next.board).winner === player) return i;
    }
  }
  return -1;
}

function minimaxInfinity(board, queues, depth, maxDepth, isMax, aiPlayer, humanPlayer, alpha, beta) {
  const res = evaluate3x3(board);
  if (res.winner === aiPlayer) return 20 - depth;
  if (res.winner === humanPlayer) return depth - 20;
  if (depth >= maxDepth) {
    // Heuristic: center control + 2-in-a-row threats (excluding marks about to vanish)
    let score = 0;
    if (board[4] === aiPlayer) score += 2;
    else if (board[4] === humanPlayer) score -= 2;
    return score;
  }
  if (isMax) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        const next = applyInfinityMoveSim(board, queues, i, aiPlayer);
        const val = minimaxInfinity(next.board, next.queues, depth + 1, maxDepth, false, aiPlayer, humanPlayer, alpha, beta);
        if (val > best) best = val;
        if (best > alpha) alpha = best;
        if (beta <= alpha) break;
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        const next = applyInfinityMoveSim(board, queues, i, humanPlayer);
        const val = minimaxInfinity(next.board, next.queues, depth + 1, maxDepth, true, aiPlayer, humanPlayer, alpha, beta);
        if (val < best) best = val;
        if (best < beta) beta = best;
        if (beta <= alpha) break;
      }
    }
    return best;
  }
}

export function chooseBeastTacMove(board, aiPlayer = 1, difficulty = 'medium', options = {}) {
  const isInfinity = options?.mode === 'infinity' && Array.isArray(options?.queues);
  if (isInfinity) {
    const queues = [options.queues[0].slice(), options.queues[1].slice()];
    const avail = [];
    for (let i = 0; i < 9; i++) if (board[i] === null) avail.push(i);
    if (avail.length === 0) return -1;
    const humanPlayer = aiPlayer === 1 ? 0 : 1;
    if (difficulty === 'easy') {
      const winM = findImmediateMoveInfinity(board, queues, aiPlayer);
      if (winM !== -1 && Math.random() < 0.25) return winM;
      return avail[Math.floor(Math.random() * avail.length)];
    }
    const winM = findImmediateMoveInfinity(board, queues, aiPlayer);
    if (winM !== -1) return winM;
    const blkM = findImmediateMoveInfinity(board, queues, humanPlayer);
    if (blkM !== -1 && (difficulty === 'hard' || Math.random() < 0.85)) return blkM;
    if (difficulty === 'medium' && Math.random() < 0.25) {
      return avail[Math.floor(Math.random() * avail.length)];
    }
    let bestScore = -Infinity;
    let bestMoves = [];
    const maxDepth = difficulty === 'hard' ? 6 : 4;
    for (const idx of avail) {
      const next = applyInfinityMoveSim(board, queues, idx, aiPlayer);
      const val = minimaxInfinity(next.board, next.queues, 1, maxDepth, false, aiPlayer, humanPlayer, -Infinity, Infinity);
      if (val > bestScore) { bestScore = val; bestMoves = [idx]; }
      else if (val === bestScore) bestMoves.push(idx);
    }
    return bestMoves[Math.floor(Math.random() * bestMoves.length)];
  }

  const available = [];
  for (let i = 0; i < 9; i++) {
    if (board[i] === null) available.push(i);
  }
  if (available.length === 0) return -1;
  const humanPlayer = aiPlayer === 1 ? 0 : 1;

  if (difficulty === 'easy') {
    // Beginner-friendly: 25% chance to take immediate win, otherwise random
    const winMove = findImmediateMove3x3(board, aiPlayer);
    if (winMove !== -1 && Math.random() < 0.25) return winMove;
    return available[Math.floor(Math.random() * available.length)];
  }

  if (difficulty === 'medium') {
    // Tactical: win if possible, block 80% of threats, prefer center/corners
    const winMove = findImmediateMove3x3(board, aiPlayer);
    if (winMove !== -1) return winMove;
    const blockMove = findImmediateMove3x3(board, humanPlayer);
    if (blockMove !== -1 && Math.random() < 0.82) return blockMove;
    if (board[4] === null && Math.random() < 0.7) return 4;
    const corners = [0, 2, 6, 8].filter((c) => board[c] === null);
    if (corners.length > 0 && Math.random() < 0.65) {
      return corners[Math.floor(Math.random() * corners.length)];
    }
    return available[Math.floor(Math.random() * available.length)];
  }

  // Hard: Optimal Minimax with alpha-beta pruning
  if (available.length === 9) return 4; // Instant optimal opening
  const copy = [...board];
  let bestScore = -Infinity;
  let bestMove = available[0];
  for (const idx of available) {
    copy[idx] = aiPlayer;
    const score = minimax3x3(copy, 0, false, aiPlayer, humanPlayer, -Infinity, Infinity);
    copy[idx] = null;
    if (score > bestScore) {
      bestScore = score;
      bestMove = idx;
    }
  }
  return bestMove;
}

/* ============================================================================
 * 2. ULTIMATE TAC AI (9x9) — Routing-aware strategic evaluation
 * ============================================================================ */

export function chooseUltimateTacMove(state, aiPlayer = 1, difficulty = 'medium') {
  const validMoves = state.getValidMoves();
  if (validMoves.length === 0) return null;

  if (difficulty === 'easy') {
    return validMoves[Math.floor(Math.random() * validMoves.length)];
  }

  const humanPlayer = aiPlayer === 1 ? 0 : 1;
  let bestScore = -Infinity;
  let bestMoves = [];

  for (const move of validMoves) {
    const { boardIdx, cellIdx } = move;
    const mini = [...state.boards[boardIdx]];
    let score = 0;

    // 1. Check if this move wins the mini-board
    mini[cellIdx] = aiPlayer;
    const afterAi = evaluate3x3(mini);
    if (afterAi.winner === aiPlayer) {
      score += 65;
      // Check if winning this mini-board wins the outer game!
      const outerCopy = [...state.boardWinners];
      outerCopy[boardIdx] = aiPlayer;
      if (evaluate3x3(outerCopy).winner === aiPlayer) {
        score += 1000;
      }
    }

    // 2. Check if this move blocks human from winning the mini-board
    mini[cellIdx] = humanPlayer;
    if (evaluate3x3(mini).winner === humanPlayer) {
      score += 45;
    }

    // 3. Positional value inside mini-board and outer board
    if (cellIdx === 4) score += 8;
    else if ([0, 2, 6, 8].includes(cellIdx)) score += 4;
    if (boardIdx === 4) score += 6;

    // 4. Hard difficulty: routing lookahead (avoid sending opponent to free-choice or winning board)
    if (difficulty === 'hard') {
      const targetBoardWinner =
        cellIdx === boardIdx && afterAi.winner !== null
          ? afterAi.winner
          : state.boardWinners[cellIdx];

      if (targetBoardWinner !== null) {
        // Sending opponent to a completed board grants them FREE CHOICE — heavy penalty!
        score -= 38;
      } else {
        const destMini = cellIdx === boardIdx ? mini : state.boards[cellIdx];
        // Penalize sending opponent to a board where they have an immediate win
        const copyDest = [...destMini];
        if (cellIdx === boardIdx) copyDest[cellIdx] = aiPlayer;
        if (findImmediateMove3x3(copyDest, humanPlayer) !== -1) {
          score -= 32;
        }
      }
    } else {
      // Medium adds mild tactical jitter
      score += Math.random() * 8;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (score === bestScore) {
      bestMoves.push(move);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

/* ============================================================================
 * 3. DOT DASH AI (Dots & Boxes) — Box completion & 3rd-side avoidance
 * ============================================================================ */

export function chooseDotDashMove(game, difficulty = 'medium') {
  const moves = game.getAvailableEdges();
  if (moves.length === 0) return null;

  if (difficulty === 'easy') {
    // Take an obvious box 45% of the time, else random
    const scoring = moves.filter((e) => game.countBoxesCompletedBy(e) > 0);
    if (scoring.length > 0 && Math.random() < 0.45) {
      return scoring[Math.floor(Math.random() * scoring.length)];
    }
    return moves[Math.floor(Math.random() * moves.length)];
  }

  // Always take moves that complete 1 or 2 boxes (maximizing immediate capture)
  let bestScoring = null;
  let maxCapture = 0;
  for (const e of moves) {
    const cap = game.countBoxesCompletedBy(e);
    if (cap > maxCapture) {
      maxCapture = cap;
      bestScoring = e;
    }
  }
  if (bestScoring) return bestScoring;

  // Classify non-scoring edges into safe (doesn't create a 3-sided box) vs risky
  const safeMoves = [];
  const riskyMoves = [];

  for (const e of moves) {
    const maxAdjAfter = game.maxAdjacentSidesAfter(e);
    if (maxAdjAfter < 3) safeMoves.push(e);
    else riskyMoves.push(e);
  }

  if (safeMoves.length > 0) {
    if (difficulty === 'medium' && Math.random() < 0.18 && riskyMoves.length > 0) {
      return riskyMoves[Math.floor(Math.random() * riskyMoves.length)];
    }
    return safeMoves[Math.floor(Math.random() * safeMoves.length)];
  }

  // Hard AI: when forced to give away a box, pick the edge that sacrifices the smallest chain
  if (difficulty === 'hard' && riskyMoves.length > 1) {
    let minRisk = Infinity;
    let bestSacrifice = riskyMoves[0];
    for (const e of riskyMoves) {
      const risk = game.estimateChainRisk(e);
      if (risk < minRisk) {
        minRisk = risk;
        bestSacrifice = e;
      }
    }
    return bestSacrifice;
  }

  return riskyMoves[Math.floor(Math.random() * riskyMoves.length)];
}

/* ============================================================================
 * 4. GOAL RUSH AI — Human-like tapping cadence
 * ============================================================================ */

export function getGoalRushAIIntervalMs(difficulty = 'medium', ballPos = 50) {
  // ballPos: 0 (P1 goal) -> 100 (P2/AI goal). AI pushes ball toward 0.
  const urgency = ballPos > 65 ? 0.86 : 1.0;
  if (difficulty === 'easy') return Math.round((275 + Math.random() * 140) * urgency);
  if (difficulty === 'medium') return Math.round((185 + Math.random() * 90) * urgency);
  return Math.round((125 + Math.random() * 55) * urgency);
}
