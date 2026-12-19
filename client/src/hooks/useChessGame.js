import { useCallback, useRef, useState } from 'react';
import { Chess } from 'chess.js';

const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export function computeGameOver(chess) {
  if (chess.isCheckmate()) {
    return {
      result: chess.turn() === 'w' ? '0-1' : '1-0',
      reason: 'checkmate',
    };
  }
  if (chess.isStalemate()) {
    return { result: '1/2-1/2', reason: 'stalemate' };
  }
  if (chess.isThreefoldRepetition()) {
    return { result: '1/2-1/2', reason: 'threefold_repetition' };
  }
  if (chess.isInsufficientMaterial()) {
    return { result: '1/2-1/2', reason: 'insufficient_material' };
  }
  if (chess.isDraw()) {
    return { result: '1/2-1/2', reason: 'draw' };
  }
  return null;
}

export function findCheckSquare(chess) {
  if (!chess.inCheck()) return null;
  const turn = chess.turn();
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (sq && sq.type === 'k' && sq.color === turn) {
        return sq.square;
      }
    }
  }
  return null;
}

export function computeCapturedAndMaterial(history) {
  const capturedByWhite = [];
  const capturedByBlack = [];
  let whiteMat = 0;
  let blackMat = 0;

  for (const m of history) {
    if (m.captured) {
      const val = PIECE_VALUES[m.captured] || 0;
      if (m.color === 'w') {
        capturedByWhite.push(m.captured);
        whiteMat += val;
      } else {
        capturedByBlack.push(m.captured);
        blackMat += val;
      }
    }
  }

  return {
    capturedByWhite,
    capturedByBlack,
    materialDiffWhite: whiteMat - blackMat,
  };
}

export function createChessController(initialFen) {
  const chess = initialFen ? new Chess(initialFen) : new Chess();
  let startFen = chess.fen();
  const frames = [{ fen: startFen, from: null, to: null }];

  function buildSnapshot(viewPly = frames.length - 1) {
    const verbose = chess.history({ verbose: true });
    const history = verbose.map((m, idx) => ({
      ply: idx + 1,
      san: m.san,
      uci: `${m.from}${m.to}${m.promotion || ''}`,
      from: m.from,
      to: m.to,
      color: m.color,
      captured: m.captured || null,
      promotion: m.promotion || null,
      fen: frames[idx + 1]?.fen || chess.fen(),
    }));

    const clampedPly = Math.max(0, Math.min(viewPly, history.length));
    const frame = frames[clampedPly] || frames[frames.length - 1];
    const material = computeCapturedAndMaterial(history);

    return {
      fen: frame.fen,
      liveFen: chess.fen(),
      pgn: chess.pgn(),
      turn: chess.turn(),
      history,
      viewPly: clampedPly,
      isLiveView: clampedPly === history.length,
      lastMove: frame.from ? { from: frame.from, to: frame.to } : null,
      isCheck: clampedPly === history.length && chess.inCheck(),
      checkSquare: clampedPly === history.length ? findCheckSquare(chess) : null,
      gameOver: computeGameOver(chess),
      ...material,
    };
  }

  return {
    getSnapshot: buildSnapshot,

    isPromotionMove(from, to) {
      const moves = chess.moves({ square: from, verbose: true });
      return moves.some((m) => m.to === to && Boolean(m.promotion));
    },

    getLegalTargets(square) {
      const moves = chess.moves({ square, verbose: true });
      return moves.map((m) => ({
        square: m.to,
        isCapture: Boolean(m.captured),
        isPromotion: Boolean(m.promotion),
      }));
    },

    makeMove(from, to, promotion = 'q') {
      try {
        const move = chess.move({ from, to, promotion });
        frames.push({ fen: chess.fen(), from: move.from, to: move.to });
        const snap = buildSnapshot(frames.length - 1);
        return { ok: true, move, snapshot: snap };
      } catch {
        return { ok: false, move: null, snapshot: buildSnapshot() };
      }
    },

    undo() {
      const undone = chess.undo();
      if (undone && frames.length > 1) {
        frames.pop();
      }
      return buildSnapshot(frames.length - 1);
    },

    loadFen(fen) {
      try {
        chess.load(fen);
        startFen = chess.fen();
        frames.length = 0;
        frames.push({ fen: startFen, from: null, to: null });
        return { ok: true, snapshot: buildSnapshot(0) };
      } catch (err) {
        return { ok: false, error: err.message || 'Invalid FEN', snapshot: buildSnapshot() };
      }
    },

    reset(nextFen) {
      if (nextFen) {
        return this.loadFen(nextFen);
      }
      chess.reset();
      startFen = chess.fen();
      frames.length = 0;
      frames.push({ fen: startFen, from: null, to: null });
      return { ok: true, snapshot: buildSnapshot(0) };
    },
  };
}

export function useChessGame(initialFen) {
  const ctrlRef = useRef(null);
  if (!ctrlRef.current) {
    ctrlRef.current = createChessController(initialFen);
  }

  const [state, setState] = useState(() => ctrlRef.current.getSnapshot());
  const [orientation, setOrientation] = useState('white');

  const makeMove = useCallback((from, to, promotion) => {
    const res = ctrlRef.current.makeMove(from, to, promotion);
    if (res.ok) {
      setState(res.snapshot);
    }
    return res;
  }, []);

  const isPromotionMove = useCallback(
    (from, to) => ctrlRef.current.isPromotionMove(from, to),
    []
  );

  const getLegalTargets = useCallback(
    (sq) => ctrlRef.current.getLegalTargets(sq),
    []
  );

  const undo = useCallback(() => {
    setState(ctrlRef.current.undo());
  }, []);

  const reset = useCallback((fen) => {
    const res = ctrlRef.current.reset(fen);
    setState(res.snapshot);
    return res;
  }, []);

  const loadFen = useCallback((fen) => {
    const res = ctrlRef.current.loadFen(fen);
    if (res.ok) setState(res.snapshot);
    return res;
  }, []);

  const jumpToPly = useCallback((ply) => {
    setState(ctrlRef.current.getSnapshot(ply));
  }, []);

  const flip = useCallback(() => {
    setOrientation((o) => (o === 'white' ? 'black' : 'white'));
  }, []);

  return {
    ...state,
    orientation,
    makeMove,
    isPromotionMove,
    getLegalTargets,
    undo,
    reset,
    loadFen,
    jumpToPly,
    flip,
  };
}
