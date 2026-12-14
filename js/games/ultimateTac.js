/**
 * QUADRA ARENA — Game 2: Ultimate Tac Engine (Authentic 9x9 Ultimate Tic-Tac-Toe)
 * Enforces authentic routing rules:
 * - Playing in cellIdx inside boardIdx routes the opponent to mini-board cellIdx.
 * - If destination mini-board is already won or drawn, opponent gets FREE CHOICE of any open board.
 * - Winning 3 mini-boards in a line wins the outer board.
 */

import { evaluate3x3 } from '../ai.js';

export class UltimateTacGame {
  constructor() {
    this.reset();
  }

  reset(startingPlayer = 0) {
    this.boards = Array.from({ length: 9 }, () => Array(9).fill(null));
    this.boardWinners = Array(9).fill(null); // null | 0 | 1 | 'draw'
    this.boardWinLines = Array(9).fill(null);
    this.activeBoard = null; // null = free choice (any unfinished board), 0..8 = forced board
    this.currentPlayer = startingPlayer;
    this.winner = null; // null | 0 | 1 | 'draw'
    this.outerWinLine = null;
    this.moveCount = 0;
    this.lastMove = null; // { boardIdx, cellIdx, player }
  }

  isBoardPlayable(boardIdx) {
    if (boardIdx < 0 || boardIdx > 8) return false;
    if (this.boardWinners[boardIdx] !== null) return false;
    return this.boards[boardIdx].some((c) => c === null);
  }

  isValidMove(boardIdx, cellIdx) {
    if (this.winner !== null) return false;
    if (!Number.isInteger(boardIdx) || !Number.isInteger(cellIdx)) return false;
    if (boardIdx < 0 || boardIdx > 8 || cellIdx < 0 || cellIdx > 8) return false;
    if (!this.isBoardPlayable(boardIdx)) return false;
    if (this.activeBoard !== null && this.activeBoard !== boardIdx) return false;
    return this.boards[boardIdx][cellIdx] === null;
  }

  getValidMoves() {
    if (this.winner !== null) return [];
    const moves = [];
    const targetBoards =
      this.activeBoard !== null
        ? [this.activeBoard]
        : [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((b) => this.isBoardPlayable(b));

    for (const b of targetBoards) {
      if (!this.isBoardPlayable(b)) continue;
      for (let c = 0; c < 9; c++) {
        if (this.boards[b][c] === null) {
          moves.push({ boardIdx: b, cellIdx: c });
        }
      }
    }
    return moves;
  }

  makeMove(boardIdx, cellIdx) {
    if (!this.isValidMove(boardIdx, cellIdx)) {
      return { valid: false, reason: 'Move violates Ultimate Tac routing or cell is occupied' };
    }

    const player = this.currentPlayer;
    this.boards[boardIdx][cellIdx] = player;
    this.moveCount += 1;
    this.lastMove = { boardIdx, cellIdx, player };

    // 1. Evaluate the affected mini-board
    let miniBoardJustClosed = false;
    const miniEval = evaluate3x3(this.boards[boardIdx]);
    if (miniEval.winner !== null) {
      this.boardWinners[boardIdx] = miniEval.winner;
      this.boardWinLines[boardIdx] = miniEval.line;
      miniBoardJustClosed = true;
    }

    // 2. Evaluate the outer 3x3 board (only numeric 0/1 count toward outer 3-in-a-row)
    const outerForEval = this.boardWinners.map((w) => (w === 0 || w === 1 ? w : null));
    const outerEval = evaluate3x3(outerForEval);
    if (outerEval.winner === 0 || outerEval.winner === 1) {
      this.winner = outerEval.winner;
      this.outerWinLine = outerEval.line;
      this.activeBoard = null;
    } else if (this.boardWinners.every((w) => w !== null)) {
      // All 9 mini-boards resolved with no 3-in-a-row -> outer draw
      this.winner = 'draw';
      this.outerWinLine = null;
      this.activeBoard = null;
    } else {
      // 3. Apply authentic routing rule for next turn
      if (this.isBoardPlayable(cellIdx)) {
        this.activeBoard = cellIdx;
      } else {
        // Destination board already won or drawn -> free choice!
        this.activeBoard = null;
      }
      this.currentPlayer = player === 0 ? 1 : 0;
    }

    return {
      valid: true,
      player,
      boardIdx,
      cellIdx,
      miniBoardJustClosed,
      miniBoardWinner: this.boardWinners[boardIdx],
      activeBoard: this.activeBoard,
      winner: this.winner,
      outerWinLine: this.outerWinLine,
      nextPlayer: this.currentPlayer,
    };
  }

  getBoardScoreSummary() {
    const p1 = this.boardWinners.filter((w) => w === 0).length;
    const p2 = this.boardWinners.filter((w) => w === 1).length;
    return { p1, p2 };
  }

  forfeitCurrentPlayer() {
    if (this.winner !== null) return this.winner;
    this.winner = this.currentPlayer === 0 ? 1 : 0;
    this.activeBoard = null;
    return this.winner;
  }

  serialize() {
    return {
      boards: this.boards.map((b) => [...b]),
      boardWinners: [...this.boardWinners],
      activeBoard: this.activeBoard,
      currentPlayer: this.currentPlayer,
      winner: this.winner,
      outerWinLine: this.outerWinLine ? [...this.outerWinLine] : null,
      moveCount: this.moveCount,
      lastMove: this.lastMove ? { ...this.lastMove } : null,
    };
  }

  hydrate(data) {
    if (!data || !Array.isArray(data.boards)) return;
    this.boards = data.boards.map((b) => b.map((v) => (v === 0 || v === 1 ? v : null)));
    this.boardWinners = [...data.boardWinners];
    this.activeBoard = data.activeBoard ?? null;
    this.currentPlayer = data.currentPlayer === 1 ? 1 : 0;
    this.winner = data.winner ?? null;
    this.outerWinLine = data.outerWinLine ? [...data.outerWinLine] : null;
    this.moveCount = data.moveCount || 0;
    this.lastMove = data.lastMove ? { ...data.lastMove } : null;
  }
}
