/**
 * QUADRA ARENA — Tic-Tac-Toe Engine (Classic Pen & Paper + Infinity No-Draw Mode)
 * - Classic: Standard 3x3 where draws occur when all 9 cells fill with no line.
 * - Infinity: Each player may hold at most 3 active marks on the board. Placing a
 *   4th mark removes their oldest mark first, making draws impossible!
 */

import { evaluate3x3 } from '../ai.js';

export class BeastTacGame {
  constructor(mode = 'classic') {
    this.reset(0, mode);
  }

  reset(startingPlayer = 0, mode = this.mode || 'classic') {
    this.mode = mode === 'infinity' ? 'infinity' : 'classic';
    this.board = Array(9).fill(null);
    this.queues = [[], []]; // FIFO cell indices for Infinity mode
    this.currentPlayer = startingPlayer;
    this.winner = null; // null | 0 | 1 | 'draw'
    this.winLine = null;
    this.moveCount = 0;
    this.lastMove = null;
    this.lastRemoved = null;
    this.history = [];
  }

  /**
   * In Infinity mode, returns the cell index that will vanish on the current player's next move.
   */
  getNextVanishingIndex(player = this.currentPlayer) {
    if (this.mode !== 'infinity' || this.winner !== null) return null;
    const q = this.queues[player];
    return q.length >= 3 ? q[0] : null;
  }

  isValidMove(index) {
    return (
      this.winner === null &&
      Number.isInteger(index) &&
      index >= 0 &&
      index < 9 &&
      this.board[index] === null
    );
  }

  getValidMoves() {
    if (this.winner !== null) return [];
    const out = [];
    for (let i = 0; i < 9; i++) {
      if (this.board[i] === null) out.push(i);
    }
    return out;
  }

  makeMove(index) {
    if (!this.isValidMove(index)) {
      return { valid: false, reason: 'Invalid or occupied cell' };
    }

    const player = this.currentPlayer;
    let removedIndex = null;

    if (this.mode === 'infinity' && this.queues[player].length >= 3) {
      removedIndex = this.queues[player].shift();
      this.board[removedIndex] = null;
    }

    this.board[index] = player;
    this.queues[player].push(index);
    this.moveCount += 1;
    this.lastMove = index;
    this.lastRemoved = removedIndex;
    this.history.push({ player, index, removedIndex });

    const evalRes = evaluate3x3(this.board);
    if (evalRes.winner === 0 || evalRes.winner === 1) {
      this.winner = evalRes.winner;
      this.winLine = evalRes.line;
    } else if (this.mode === 'classic' && evalRes.winner === 'draw') {
      this.winner = 'draw';
      this.winLine = null;
    } else {
      this.currentPlayer = player === 0 ? 1 : 0;
    }

    return {
      valid: true,
      player,
      index,
      removedIndex,
      winner: this.winner,
      winLine: this.winLine,
      nextPlayer: this.currentPlayer,
    };
  }

  forfeitCurrentPlayer() {
    if (this.winner !== null) return this.winner;
    this.winner = this.currentPlayer === 0 ? 1 : 0;
    this.winLine = null;
    return this.winner;
  }

  serialize() {
    return {
      mode: this.mode,
      board: [...this.board],
      queues: [ [...this.queues[0]], [...this.queues[1]] ],
      currentPlayer: this.currentPlayer,
      winner: this.winner,
      winLine: this.winLine ? [...this.winLine] : null,
      moveCount: this.moveCount,
      lastMove: this.lastMove,
    };
  }
}
