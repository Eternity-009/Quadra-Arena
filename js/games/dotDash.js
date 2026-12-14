/**
 * QUADRA ARENA — Game 2: Dot Dash Engine (Customizable Rectangular Dots & Boxes)
 * Supports any rectangular dot grid from 3x3 up to 16x8 (e.g. phone-optimized 6x4, 8x5, 10x6).
 * Tracks horizontal & vertical edges, accurate square ownership, multi-box closure,
 * extra-turn rule, and chain risk estimation for AI.
 */

export class DotDashGame {
  constructor(rows = 6, cols = 4) {
    this.reset(rows, cols);
  }

  reset(rows = this.rows || 6, cols = this.cols || 4, startingPlayer = 0) {
    this.rows = Math.max(3, Math.min(16, rows));
    this.cols = Math.max(3, Math.min(8, cols));
    this.boxRows = this.rows - 1;
    this.boxCols = this.cols - 1;

    // Horizontal edges: rows x (cols - 1)
    this.hEdges = Array.from({ length: this.rows }, () => Array(this.boxCols).fill(null));
    // Vertical edges: (rows - 1) x cols
    this.vEdges = Array.from({ length: this.boxRows }, () => Array(this.cols).fill(null));
    // Boxes: (rows - 1) x (cols - 1)
    this.boxes = Array.from({ length: this.boxRows }, () => Array(this.boxCols).fill(null));

    this.scores = [0, 0];
    this.currentPlayer = startingPlayer;
    this.winner = null; // null | 0 | 1 | 'draw'
    this.lastEdge = null;
    this.lastCapturedBoxes = [];
    this.moveCount = 0;
  }

  isEdgeAvailable(type, r, c) {
    if (this.winner !== null) return false;
    if (type === 'h') {
      if (r < 0 || r >= this.rows || c < 0 || c >= this.boxCols) return false;
      return this.hEdges[r][c] === null;
    }
    if (type === 'v') {
      if (r < 0 || r >= this.boxRows || c < 0 || c >= this.cols) return false;
      return this.vEdges[r][c] === null;
    }
    return false;
  }

  getAvailableEdges() {
    if (this.winner !== null) return [];
    const list = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.boxCols; c++) {
        if (this.hEdges[r][c] === null) list.push({ type: 'h', r, c });
      }
    }
    for (let r = 0; r < this.boxRows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.vEdges[r][c] === null) list.push({ type: 'v', r, c });
      }
    }
    return list;
  }

  _boxSideCount(br, bc) {
    let count = 0;
    if (this.hEdges[br][bc] !== null) count++;
    if (this.hEdges[br + 1][bc] !== null) count++;
    if (this.vEdges[br][bc] !== null) count++;
    if (this.vEdges[br][bc + 1] !== null) count++;
    return count;
  }

  _adjacentBoxes(type, r, c) {
    const adj = [];
    if (type === 'h') {
      if (r > 0) adj.push([r - 1, c]);
      if (r < this.boxRows) adj.push([r, c]);
    } else {
      if (c > 0) adj.push([r, c - 1]);
      if (c < this.boxCols) adj.push([r, c]);
    }
    return adj;
  }

  countBoxesCompletedBy(edge) {
    if (!this.isEdgeAvailable(edge.type, edge.r, edge.c)) return 0;
    let completed = 0;
    for (const [br, bc] of this._adjacentBoxes(edge.type, edge.r, edge.c)) {
      if (this._boxSideCount(br, bc) === 3) completed++;
    }
    return completed;
  }

  maxAdjacentSidesAfter(edge) {
    let maxSides = 0;
    for (const [br, bc] of this._adjacentBoxes(edge.type, edge.r, edge.c)) {
      const after = this._boxSideCount(br, bc) + 1;
      if (after > maxSides) maxSides = after;
    }
    return maxSides;
  }

  estimateChainRisk(edge) {
    const visited = new Set();
    const queue = [];
    for (const [br, bc] of this._adjacentBoxes(edge.type, edge.r, edge.c)) {
      if (this._boxSideCount(br, bc) === 2) {
        queue.push([br, bc]);
        visited.add(`${br},${bc}`);
      }
    }
    while (queue.length > 0) {
      const [br, bc] = queue.shift();
      const neighbors = [
        [br - 1, bc, this.hEdges[br][bc]],
        [br + 1, bc, this.hEdges[br + 1][bc]],
        [br, bc - 1, this.vEdges[br][bc]],
        [br, bc + 1, this.vEdges[br][bc + 1]],
      ];
      for (const [nr, nc, edgeVal] of neighbors) {
        if (edgeVal !== null) continue;
        if (nr < 0 || nr >= this.boxRows || nc < 0 || nc >= this.boxCols) continue;
        const key = `${nr},${nc}`;
        if (!visited.has(key) && this._boxSideCount(nr, nc) >= 2) {
          visited.add(key);
          queue.push([nr, nc]);
        }
      }
    }
    return visited.size;
  }

  makeMove(type, r, c) {
    if (!this.isEdgeAvailable(type, r, c)) {
      return { valid: false, reason: 'Edge already claimed or out of bounds' };
    }

    const player = this.currentPlayer;
    if (type === 'h') this.hEdges[r][c] = player;
    else this.vEdges[r][c] = player;

    this.moveCount += 1;
    this.lastEdge = { type, r, c, player };

    const captured = [];
    for (const [br, bc] of this._adjacentBoxes(type, r, c)) {
      if (this.boxes[br][bc] === null && this._boxSideCount(br, bc) === 4) {
        this.boxes[br][bc] = player;
        this.scores[player] += 1;
        captured.push({ r: br, c: bc });
      }
    }
    this.lastCapturedBoxes = captured;

    const totalBoxes = this.boxRows * this.boxCols;
    const extraTurn = captured.length > 0;

    if (this.scores[0] + this.scores[1] >= totalBoxes) {
      if (this.scores[0] > this.scores[1]) this.winner = 0;
      else if (this.scores[1] > this.scores[0]) this.winner = 1;
      else this.winner = 'draw';
    } else if (!extraTurn) {
      this.currentPlayer = player === 0 ? 1 : 0;
    }

    return {
      valid: true,
      player,
      edge: { type, r, c },
      captured,
      extraTurn,
      scores: [...this.scores],
      winner: this.winner,
      nextPlayer: this.currentPlayer,
    };
  }

  forfeitCurrentPlayer() {
    if (this.winner !== null) return this.winner;
    this.winner = this.currentPlayer === 0 ? 1 : 0;
    return this.winner;
  }
}
