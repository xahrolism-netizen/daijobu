// Interactive Pixel Chess Arcade Cabinet UI (Multiplayer + Live Spectate)

const PIECE_GLYPHS = {
  wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙',
  bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟',
};

export class ChessUI {
  constructor(network, audio) {
    this.network = network;
    this.audio = audio;
    this.open = false;
    this.selfId = null;
    this.state = null;
    this.selected = null; // { r, c }

    this.modal = document.getElementById('chess-modal');
    this.boardEl = document.getElementById('chess-board');
    this.statusEl = document.getElementById('chess-status');
    this.whiteEl = document.getElementById('chess-white-seat');
    this.blackEl = document.getElementById('chess-black-seat');
    this.specEl = document.getElementById('chess-spectators');

    document.getElementById('chess-close').addEventListener('click', () => this.close());
    document.getElementById('chess-join-white').addEventListener('click', () => {
      this.network.send({ type: 'chess_action', action: 'join', side: 'w' });
    });
    document.getElementById('chess-join-black').addEventListener('click', () => {
      this.network.send({ type: 'chess_action', action: 'join', side: 'b' });
    });
    document.getElementById('chess-spectate').addEventListener('click', () => {
      this.network.send({ type: 'chess_action', action: 'spectate' });
    });
    document.getElementById('chess-resign').addEventListener('click', () => {
      this.network.send({ type: 'chess_action', action: 'resign' });
    });
    document.getElementById('chess-rematch').addEventListener('click', () => {
      this.network.send({ type: 'chess_action', action: 'rematch' });
    });
  }

  show(selfId) {
    this.selfId = selfId;
    this.open = true;
    this.selected = null;
    this.modal.classList.remove('hidden');
    this.network.send({ type: 'chess_action', action: 'open' });
  }

  close() {
    if (!this.open) return;
    this.open = false;
    this.selected = null;
    this.modal.classList.add('hidden');
    this.network.send({ type: 'chess_action', action: 'close' });
  }

  updateState(state) {
    const prevMoves = this.state?.moveCount ?? -1;
    this.state = state;
    if (this.open && prevMoves >= 0 && state.moveCount > prevMoves) {
      this.audio.playSfx('chess');
    }
    this.selected = null;
    if (this.open) this.render();
  }

  mySide() {
    if (!this.state) return null;
    if (this.state.white?.id === this.selfId) return 'w';
    if (this.state.black?.id === this.selfId) return 'b';
    return null;
  }

  render() {
    const s = this.state;
    if (!s) return;
    const mySide = this.mySide();
    const flipped = mySide === 'b';

    this.whiteEl.textContent = s.white ? s.white.username : 'Open Seat';
    this.blackEl.textContent = s.black ? s.black.username : 'Open Seat';
    this.specEl.textContent = s.spectators?.length ? `Spectating: ${s.spectators.join(', ')}` : 'No spectators yet';

    // Status message
    if (s.status === 'waiting') {
      this.statusEl.textContent = 'Waiting for 2 players to take seats...';
    } else if (s.status === 'playing') {
      const turnName = s.turn === 'w' ? (s.white?.username || 'White') : (s.black?.username || 'Black');
      const checkTxt = s.inCheck ? ' — CHECK!' : '';
      this.statusEl.textContent = `${s.turn === 'w' ? 'White' : 'Black'}'s turn (${turnName})${checkTxt}`;
    } else if (s.status === 'checkmate') {
      const winName = s.winner === 'w' ? s.white?.username : s.black?.username;
      this.statusEl.textContent = `CHECKMATE! ${winName || s.winner} wins!`;
    } else if (s.status === 'stalemate') {
      this.statusEl.textContent = 'STALEMATE — Draw!';
    } else if (s.status === 'resigned') {
      const winName = s.winner === 'w' ? s.white?.username : s.black?.username;
      this.statusEl.textContent = `${winName || 'Opponent'} wins by resignation!`;
    }

    // Legal targets for selected square
    const targets = new Set();
    if (this.selected && s.status === 'playing' && mySide === s.turn) {
      for (const m of s.legalMoves || []) {
        if (m.fr === this.selected.r && m.fc === this.selected.c) {
          targets.add(`${m.tr},${m.tc}`);
        }
      }
    }

    this.boardEl.innerHTML = '';
    for (let vr = 0; vr < 8; vr++) {
      for (let vc = 0; vc < 8; vc++) {
        const r = flipped ? 7 - vr : vr;
        const c = flipped ? 7 - vc : vc;
        const sq = document.createElement('button');
        sq.className = 'chess-sq ' + ((r + c) % 2 === 0 ? 'light' : 'dark');
        if (s.lastMove && ((s.lastMove.fr === r && s.lastMove.fc === c) || (s.lastMove.tr === r && s.lastMove.tc === c))) {
          sq.classList.add('last-move');
        }
        if (this.selected && this.selected.r === r && this.selected.c === c) {
          sq.classList.add('selected');
        }
        if (targets.has(`${r},${c}`)) {
          sq.classList.add('legal-target');
        }

        const piece = s.board[r][c];
        if (piece) {
          sq.textContent = PIECE_GLYPHS[piece] || '';
          sq.classList.add(piece[0] === 'w' ? 'piece-w' : 'piece-b');
          if (s.inCheck && piece === s.turn + 'K') {
            sq.classList.add('in-check');
          }
        }

        sq.addEventListener('click', () => this.handleSquareClick(r, c));
        this.boardEl.appendChild(sq);
      }
    }
  }

  handleSquareClick(r, c) {
    const s = this.state;
    if (!s || s.status !== 'playing') return;
    const mySide = this.mySide();
    if (mySide !== s.turn) return;

    if (this.selected) {
      const legal = (s.legalMoves || []).find(
        (m) => m.fr === this.selected.r && m.fc === this.selected.c && m.tr === r && m.tc === c
      );
      if (legal) {
        this.network.send({
          type: 'chess_action',
          action: 'move',
          fr: this.selected.r,
          fc: this.selected.c,
          tr: r,
          tc: c,
        });
        this.selected = null;
        return;
      }
    }

    const piece = s.board[r][c];
    if (piece && piece[0] === mySide) {
      this.selected = { r, c };
    } else {
      this.selected = null;
    }
    this.render();
  }
}
