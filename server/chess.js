// Server-authoritative Chess game engine for the Starlight Arcade Chess cabinet

function createInitialBoard() {
  return [
    ['bR', 'bN', 'bB', 'bQ', 'bK', 'bB', 'bN', 'bR'],
    ['bP', 'bP', 'bP', 'bP', 'bP', 'bP', 'bP', 'bP'],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    ['wP', 'wP', 'wP', 'wP', 'wP', 'wP', 'wP', 'wP'],
    ['wR', 'wN', 'wB', 'wQ', 'wK', 'wB', 'wN', 'wR'],
  ];
}

function cloneBoard(b) {
  return b.map((row) => row.slice());
}

function inBounds(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function pieceColor(p) {
  return p ? p[0] : null;
}

function isSquareAttacked(board, r, c, byColor) {
  // Pawns
  const pawnRow = byColor === 'w' ? r + 1 : r - 1;
  if (inBounds(pawnRow, c - 1) && board[pawnRow][c - 1] === byColor + 'P') return true;
  if (inBounds(pawnRow, c + 1) && board[pawnRow][c + 1] === byColor + 'P') return true;

  // Knights
  const knights = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  for (const [dr, dc] of knights) {
    const nr = r + dr, nc = c + dc;
    if (inBounds(nr, nc) && board[nr][nc] === byColor + 'N') return true;
  }

  // King
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr, nc = c + dc;
      if (inBounds(nr, nc) && board[nr][nc] === byColor + 'K') return true;
    }
  }

  // Orthogonal (Rook / Queen)
  const ortho = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of ortho) {
    let nr = r + dr, nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p === byColor + 'R' || p === byColor + 'Q') return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // Diagonal (Bishop / Queen)
  const diag = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of diag) {
    let nr = r + dr, nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p === byColor + 'B' || p === byColor + 'Q') return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

function findKing(board, color) {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === color + 'K') return [r, c];
    }
  }
  return null;
}

function isInCheck(board, color) {
  const k = findKing(board, color);
  if (!k) return false;
  return isSquareAttacked(board, k[0], k[1], color === 'w' ? 'b' : 'w');
}

function getPseudoMoves(board, r, c, castling, enPassant) {
  const p = board[r][c];
  if (!p) return [];
  const color = p[0];
  const type = p[1];
  const enemy = color === 'w' ? 'b' : 'w';
  const moves = [];

  if (type === 'P') {
    const dir = color === 'w' ? -1 : 1;
    const startRow = color === 'w' ? 6 : 1;
    if (inBounds(r + dir, c) && !board[r + dir][c]) {
      moves.push({ fr: r, fc: c, tr: r + dir, tc: c });
      if (r === startRow && !board[r + 2 * dir][c]) {
        moves.push({ fr: r, fc: c, tr: r + 2 * dir, tc: c, doublePush: true });
      }
    }
    for (const dc of [-1, 1]) {
      const nr = r + dir, nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      if (pieceColor(board[nr][nc]) === enemy) {
        moves.push({ fr: r, fc: c, tr: nr, tc: nc });
      } else if (enPassant && enPassant.r === nr && enPassant.c === nc) {
        moves.push({ fr: r, fc: c, tr: nr, tc: nc, enPassant: true });
      }
    }
  } else if (type === 'N') {
    const jumps = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
    for (const [dr, dc] of jumps) {
      const nr = r + dr, nc = c + dc;
      if (inBounds(nr, nc) && pieceColor(board[nr][nc]) !== color) {
        moves.push({ fr: r, fc: c, tr: nr, tc: nc });
      }
    }
  } else if (type === 'B' || type === 'R' || type === 'Q') {
    const dirs = [];
    if (type !== 'B') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
    if (type !== 'R') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
    for (const [dr, dc] of dirs) {
      let nr = r + dr, nc = c + dc;
      while (inBounds(nr, nc)) {
        const target = board[nr][nc];
        if (!target) {
          moves.push({ fr: r, fc: c, tr: nr, tc: nc });
        } else {
          if (pieceColor(target) === enemy) moves.push({ fr: r, fc: c, tr: nr, tc: nc });
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (type === 'K') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr, nc = c + dc;
        if (inBounds(nr, nc) && pieceColor(board[nr][nc]) !== color) {
          moves.push({ fr: r, fc: c, tr: nr, tc: nc });
        }
      }
    }
    // Castling
    const homeRow = color === 'w' ? 7 : 0;
    if (r === homeRow && c === 4 && !isSquareAttacked(board, homeRow, 4, enemy)) {
      if (castling[color + 'K'] && !board[homeRow][5] && !board[homeRow][6] &&
          !isSquareAttacked(board, homeRow, 5, enemy) && !isSquareAttacked(board, homeRow, 6, enemy)) {
        moves.push({ fr: r, fc: c, tr: homeRow, tc: 6, castle: 'K' });
      }
      if (castling[color + 'Q'] && !board[homeRow][3] && !board[homeRow][2] && !board[homeRow][1] &&
          !isSquareAttacked(board, homeRow, 3, enemy) && !isSquareAttacked(board, homeRow, 2, enemy)) {
        moves.push({ fr: r, fc: c, tr: homeRow, tc: 2, castle: 'Q' });
      }
    }
  }

  return moves;
}

function applyMoveToBoard(board, move) {
  const next = cloneBoard(board);
  const p = next[move.fr][move.fc];
  next[move.fr][move.fc] = null;
  if (move.enPassant) {
    next[move.fr][move.tc] = null;
  }
  if (move.castle === 'K') {
    next[move.fr][5] = next[move.fr][7];
    next[move.fr][7] = null;
  } else if (move.castle === 'Q') {
    next[move.fr][3] = next[move.fr][0];
    next[move.fr][0] = null;
  }
  // Auto-promote to Queen
  if (p && p[1] === 'P' && (move.tr === 0 || move.tr === 7)) {
    next[move.tr][move.tc] = p[0] + 'Q';
  } else {
    next[move.tr][move.tc] = p;
  }
  return next;
}

function getAllLegalMoves(board, color, castling, enPassant) {
  const legal = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (pieceColor(board[r][c]) !== color) continue;
      const pseudo = getPseudoMoves(board, r, c, castling, enPassant);
      for (const m of pseudo) {
        const next = applyMoveToBoard(board, m);
        if (!isInCheck(next, color)) legal.push(m);
      }
    }
  }
  return legal;
}

export class ChessCabinet {
  constructor() {
    this.white = null; // { id, username }
    this.black = null;
    this.spectators = new Map(); // id -> username
    this.resetBoard();
  }

  resetBoard() {
    this.board = createInitialBoard();
    this.turn = 'w';
    this.castling = { wK: true, wQ: true, bK: true, bQ: true };
    this.enPassant = null;
    this.lastMove = null;
    this.inCheck = false;
    this.status = this.white && this.black ? 'playing' : 'waiting';
    this.winner = null;
    this.moveCount = 0;
  }

  joinSeat(player, side) {
    // Remove from spectators
    this.spectators.delete(player.id);
    if (side === 'w') {
      if (this.white && this.white.id !== player.id) return false;
      if (this.black && this.black.id === player.id) this.black = null;
      this.white = { id: player.id, username: player.username };
    } else if (side === 'b') {
      if (this.black && this.black.id !== player.id) return false;
      if (this.white && this.white.id === player.id) this.white = null;
      this.black = { id: player.id, username: player.username };
    } else {
      // Auto seat or spectate
      if (!this.white) {
        this.white = { id: player.id, username: player.username };
      } else if (!this.black && this.white.id !== player.id) {
        this.black = { id: player.id, username: player.username };
      } else if (this.white?.id !== player.id && this.black?.id !== player.id) {
        this.spectators.set(player.id, player.username);
      }
    }

    if (this.white && this.black && this.status === 'waiting') {
      this.resetBoard();
      this.status = 'playing';
    }
    return true;
  }

  spectate(player) {
    if (this.white?.id === player.id) this.white = null;
    if (this.black?.id === player.id) this.black = null;
    this.spectators.set(player.id, player.username);
    if ((!this.white || !this.black) && this.status === 'playing') {
      this.status = 'waiting';
    }
  }

  leave(playerId) {
    let changed = false;
    if (this.white?.id === playerId) {
      this.white = null;
      changed = true;
    }
    if (this.black?.id === playerId) {
      this.black = null;
      changed = true;
    }
    if (this.spectators.delete(playerId)) {
      changed = true;
    }
    if (changed && (!this.white || !this.black)) {
      if (this.status === 'playing') {
        this.status = 'waiting';
      }
      if (!this.white && !this.black) {
        this.resetBoard();
      }
    }
    return changed;
  }

  makeMove(playerId, fr, fc, tr, tc) {
    if (this.status !== 'playing') return { ok: false, error: 'Game is not active' };
    const isWhite = this.white?.id === playerId;
    const isBlack = this.black?.id === playerId;
    if ((this.turn === 'w' && !isWhite) || (this.turn === 'b' && !isBlack)) {
      return { ok: false, error: 'Not your turn' };
    }

    const legal = getAllLegalMoves(this.board, this.turn, this.castling, this.enPassant);
    const chosen = legal.find((m) => m.fr === fr && m.fc === fc && m.tr === tr && m.tc === tc);
    if (!chosen) return { ok: false, error: 'Illegal move' };

    const movedPiece = this.board[fr][fc];
    const capturedPiece = this.board[tr][tc];
    this.board = applyMoveToBoard(this.board, chosen);
    this.lastMove = { fr, fc, tr, tc };
    this.moveCount++;

    // Update castling rights
    if (movedPiece === 'wK') { this.castling.wK = false; this.castling.wQ = false; }
    if (movedPiece === 'bK') { this.castling.bK = false; this.castling.bQ = false; }
    if (fr === 7 && fc === 0) this.castling.wQ = false;
    if (fr === 7 && fc === 7) this.castling.wK = false;
    if (fr === 0 && fc === 0) this.castling.bQ = false;
    if (fr === 0 && fc === 7) this.castling.bK = false;
    if (tr === 7 && tc === 0) this.castling.wQ = false;
    if (tr === 7 && tc === 7) this.castling.wK = false;
    if (tr === 0 && tc === 0) this.castling.bQ = false;
    if (tr === 0 && tc === 7) this.castling.bK = false;

    // Update en passant
    if (chosen.doublePush) {
      this.enPassant = { r: (fr + tr) / 2, c: fc };
    } else {
      this.enPassant = null;
    }

    // Switch turn and check game end
    this.turn = this.turn === 'w' ? 'b' : 'w';
    this.inCheck = isInCheck(this.board, this.turn);
    const nextLegal = getAllLegalMoves(this.board, this.turn, this.castling, this.enPassant);

    let winnerUsername = null;
    if (nextLegal.length === 0) {
      if (this.inCheck) {
        this.status = 'checkmate';
        this.winner = this.turn === 'w' ? 'b' : 'w';
        winnerUsername = this.winner === 'w' ? this.white?.username : this.black?.username;
      } else {
        this.status = 'stalemate';
        this.winner = 'draw';
      }
    }

    return { ok: true, captured: !!capturedPiece, winnerUsername };
  }

  resign(playerId) {
    if (this.status !== 'playing') return null;
    if (this.white?.id === playerId) {
      this.status = 'resigned';
      this.winner = 'b';
      return this.black?.username || null;
    }
    if (this.black?.id === playerId) {
      this.status = 'resigned';
      this.winner = 'w';
      return this.white?.username || null;
    }
    return null;
  }

  rematch(playerId) {
    if (this.white?.id !== playerId && this.black?.id !== playerId) return false;
    if (this.white && this.black) {
      // Swap sides on rematch
      const tmp = this.white;
      this.white = this.black;
      this.black = tmp;
      this.resetBoard();
      this.status = 'playing';
      return true;
    }
    return false;
  }

  getSummary() {
    const names = [];
    if (this.white) names.push(this.white.username);
    if (this.black) names.push(this.black.username);
    return {
      white: this.white,
      black: this.black,
      spectatorCount: this.spectators.size,
      status: this.status,
      activePlayers: names,
    };
  }

  getState() {
    const legalMoves = this.status === 'playing'
      ? getAllLegalMoves(this.board, this.turn, this.castling, this.enPassant)
      : [];
    return {
      white: this.white,
      black: this.black,
      spectators: Array.from(this.spectators.values()),
      board: this.board,
      turn: this.turn,
      lastMove: this.lastMove,
      inCheck: this.inCheck,
      status: this.status,
      winner: this.winner,
      moveCount: this.moveCount,
      legalMoves,
    };
  }
}
