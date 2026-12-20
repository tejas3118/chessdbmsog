import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import { GameBoard } from '../components/chess/GameBoard.jsx';
import { MoveList } from '../components/chess/MoveList.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { createStockfishEngine } from '../engine/stockfish.js';
import { findCheckSquare } from '../hooks/useChessGame.js';
import {
  evalBarWhitePercent,
  formatScore,
  getPositionStatus,
  parsePgnOrFen,
  shouldApplyEngineResult,
} from '../utils/analysisHelpers.js';

const START_FEN = new Chess().fen();
const CLEAR_FEN = '8/8/8/8/8/8/8/8 w - - 0 1';

const PALETTE_PIECES = [
  { key: 'wK', label: '♔', type: 'k', color: 'w' },
  { key: 'wQ', label: '♕', type: 'q', color: 'w' },
  { key: 'wR', label: '♖', type: 'r', color: 'w' },
  { key: 'wB', label: '♗', type: 'b', color: 'w' },
  { key: 'wN', label: '♘', type: 'n', color: 'w' },
  { key: 'wP', label: '♙', type: 'p', color: 'w' },
  { key: 'bK', label: '♚', type: 'k', color: 'b' },
  { key: 'bQ', label: '♛', type: 'q', color: 'b' },
  { key: 'bR', label: '♜', type: 'r', color: 'b' },
  { key: 'bB', label: '♝', type: 'b', color: 'b' },
  { key: 'bN', label: '♞', type: 'n', color: 'b' },
  { key: 'bP', label: '♟', type: 'p', color: 'b' },
];

function uciPvToSan(fen, pvUci) {
  if (!pvUci || pvUci.length === 0) return '';
  try {
    const c = new Chess(fen);
    const out = [];
    for (const uci of pvUci.slice(0, 6)) {
      const m = c.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
      if (!m) break;
      out.push(m.san);
    }
    return out.join(' ');
  } catch {
    return pvUci.slice(0, 6).join(' ');
  }
}

function buildEditorFen(boardObj, side, castling) {
  const rows = [];
  for (let rank = 8; rank >= 1; rank--) {
    let empty = 0;
    let rowStr = '';
    for (const file of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
      const sq = `${file}${rank}`;
      const piece = boardObj[sq];
      if (!piece) {
        empty++;
      } else {
        if (empty > 0) {
          rowStr += String(empty);
          empty = 0;
        }
        const letter = piece[1];
        rowStr += piece[0] === 'w' ? letter.toUpperCase() : letter.toLowerCase();
      }
    }
    if (empty > 0) rowStr += String(empty);
    rows.push(rowStr);
  }
  const cStr =
    `${castling.K ? 'K' : ''}${castling.Q ? 'Q' : ''}${castling.k ? 'k' : ''}${castling.q ? 'q' : ''}` ||
    '-';
  return `${rows.join('/')} ${side} ${cStr} - 0 1`;
}

function fenToPositionObj(fen) {
  const c = new Chess(fen);
  const b = c.board();
  const obj = {};
  for (let r = 0; r < 8; r++) {
    for (let col = 0; col < 8; col++) {
      const sq = b[r][col];
      if (sq) {
        obj[sq.square] = `${sq.color}${sq.type.toUpperCase()}`;
      }
    }
  }
  return obj;
}

export function AnalysisPage() {
  const { preferences } = useAuth();
  const engineRef = useRef(null);

  const [tab, setTab] = useState('analysis'); // 'analysis' | 'editor'
  const [initialFen, setInitialFen] = useState(START_FEN);
  const [moves, setMoves] = useState([]);
  const [viewPly, setViewPly] = useState(0);
  const [orientation, setOrientation] = useState('white');

  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');

  // Engine state
  const [engineLines, setEngineLines] = useState([]);
  const [evaluating, setEvaluating] = useState(false);
  const [engineError, setEngineError] = useState('');
  const searchReqIdRef = useRef(0);
  const activeFenRef = useRef(START_FEN);

  // Board editor state
  const [editorPos, setEditorPos] = useState(() => fenToPositionObj(START_FEN));
  const [selectedBrush, setSelectedBrush] = useState('wQ'); // piece code or 'erase'
  const [editorSide, setEditorSide] = useState('w');
  const [castling, setCastling] = useState({ K: true, Q: true, k: true, q: true });
  const [editorError, setEditorError] = useState('');

  const editorFen = useMemo(
    () => buildEditorFen(editorPos, editorSide, castling),
    [editorPos, editorSide, castling]
  );

  const derived = useMemo(() => {
    const chess = new Chess(initialFen);
    let lastMove = null;
    for (let i = 0; i < moves.length && i < viewPly; i++) {
      try {
        const m = chess.move(moves[i].san);
        lastMove = { from: m.from, to: m.to };
      } catch {
        break;
      }
    }
    return {
      chess,
      fen: chess.fen(),
      turn: chess.turn(),
      lastMove,
      checkSquare: findCheckSquare(chess),
    };
  }, [initialFen, moves, viewPly]);

  useEffect(() => {
    engineRef.current = createStockfishEngine();
    return () => {
      engineRef.current?.terminate();
      engineRef.current = null;
    };
  }, []);

  const positionStatus = useMemo(() => getPositionStatus(derived.fen), [derived.fen]);

  useEffect(() => {
    activeFenRef.current = derived.fen;
  }, [derived.fen]);

  useEffect(() => {
    if (tab !== 'analysis' || !engineRef.current) return undefined;

    const reqId = ++searchReqIdRef.current;
    const targetFen = derived.fen;
    activeFenRef.current = targetFen;

    // Finished position: stop any running search, clear lines, never wait for engine
    if (positionStatus.isGameOver) {
      engineRef.current.stop();
      setEngineLines([]);
      setEvaluating(false);
      setEngineError('');
      return undefined;
    }

    setEvaluating(true);
    setEngineError('');

    engineRef.current
      .evaluate({
        fen: targetFen,
        depth: 14,
        multiPv: 3,
        onProgress: (lines) => {
          if (shouldApplyEngineResult(reqId, targetFen, searchReqIdRef.current, activeFenRef.current)) {
            setEngineLines(lines);
          }
        },
      })
      .then((res) => {
        if (
          !res.cancelled &&
          shouldApplyEngineResult(reqId, targetFen, searchReqIdRef.current, activeFenRef.current)
        ) {
          setEngineLines(res.lines);
        }
      })
      .catch((err) => {
        if (shouldApplyEngineResult(reqId, targetFen, searchReqIdRef.current, activeFenRef.current)) {
          setEngineError(err.message || 'Engine error');
        }
      })
      .finally(() => {
        if (shouldApplyEngineResult(reqId, targetFen, searchReqIdRef.current, activeFenRef.current)) {
          setEvaluating(false);
        }
      });

    return undefined;
  }, [derived.fen, tab, positionStatus.isGameOver]);

  const getLegalTargets = useCallback(
    (sq) => {
      const list = derived.chess.moves({ square: sq, verbose: true });
      return list.map((m) => ({
        square: m.to,
        isCapture: Boolean(m.captured),
        isPromotion: Boolean(m.promotion),
      }));
    },
    [derived.chess]
  );

  const isPromotionMove = useCallback(
    (from, to) => {
      const list = derived.chess.moves({ square: from, verbose: true });
      return list.some((m) => m.to === to && Boolean(m.promotion));
    },
    [derived.chess]
  );

  const playMoveAtView = (from, to, promotion) => {
    const c = new Chess(derived.fen);
    try {
      const m = c.move({ from, to, promotion });
      const truncated = moves.slice(0, viewPly);
      const nextMoves = [
        ...truncated,
        {
          ply: truncated.length + 1,
          san: m.san,
          uci: `${m.from}${m.to}${m.promotion || ''}`,
          from: m.from,
          to: m.to,
        },
      ];
      setMoves(nextMoves);
      setViewPly(nextMoves.length);
      return true;
    } catch {
      return false;
    }
  };

  const handleLoadImport = (e) => {
    e.preventDefault();
    setImportError('');
    const res = parsePgnOrFen(importText);
    if (!res.ok) {
      setImportError(res.error);
      return;
    }
    setInitialFen(res.initialFen);
    setMoves(res.moves);
    setViewPly(res.moves.length);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      setImportText(text);
      const res = parsePgnOrFen(text);
      if (!res.ok) {
        setImportError(res.error);
        return;
      }
      setImportError('');
      setInitialFen(res.initialFen);
      setMoves(res.moves);
      setViewPly(res.moves.length);
    };
    reader.readAsText(file);
  };

  const handleEditorSquareClick = (sq) => {
    setEditorError('');
    setEditorPos((prev) => {
      const next = { ...prev };
      if (selectedBrush === 'erase') {
        delete next[sq];
      } else {
        next[sq] = selectedBrush;
      }
      return next;
    });
  };

  const handleLoadEditorPosition = () => {
    setEditorError('');
    try {
      const c = new Chess(editorFen);
      setInitialFen(c.fen());
      setMoves([]);
      setViewPly(0);
      setTab('analysis');
    } catch (err) {
      setEditorError(`Invalid position: ${err.message}`);
    }
  };

  const topLine = engineLines[0] || null;
  const whitePct = positionStatus.isGameOver
    ? positionStatus.whitePercent
    : evalBarWhitePercent(topLine);
  const evalBarLabel = positionStatus.isGameOver
    ? positionStatus.kind === 'checkmate'
      ? positionStatus.winner
      : '0.0'
    : formatScore(topLine);

  return (
    <div className="grid" style={{ gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h1 style={{ margin: 0 }}>Analysis Board &amp; Editor</h1>
        <div className="tabs" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`tab-btn ${tab === 'analysis' ? 'active' : ''}`}
            onClick={() => setTab('analysis')}
          >
            Analysis
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'editor' ? 'active' : ''}`}
            onClick={() => setTab('editor')}
          >
            Set Up Position
          </button>
        </div>
      </div>

      {tab === 'analysis' ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '28px minmax(280px, 460px) minmax(280px, 1fr)',
            gap: '1rem',
            alignItems: 'start',
          }}
        >
          {/* Vertical Eval Bar */}
          <div
            aria-label={`Evaluation ${evalBarLabel}`}
            title={`Eval: ${evalBarLabel}`}
            style={{
              position: 'relative',
              height: 460,
              width: 34,
              borderRadius: 4,
              overflow: 'hidden',
              border: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              background: '#171614',
            }}
          >
            <div
              style={{
                height: `${100 - whitePct}%`,
                background: '#22211e',
                transition: 'height 0.25s ease',
              }}
            />
            <div
              style={{
                height: `${whitePct}%`,
                background: '#f3f1ed',
                transition: 'height 0.25s ease',
              }}
            />
            <span
              data-testid="eval-bar-label"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                ...(whitePct >= 50 ? { bottom: 6, color: '#1b1a17' } : { top: 6, color: '#f3f1ed' }),
                fontSize: '0.68rem',
                fontWeight: 800,
                textAlign: 'center',
                pointerEvents: 'none',
              }}
            >
              {evalBarLabel}
            </span>
          </div>

          <div className="grid" style={{ gap: '0.75rem' }}>
            <GameBoard
              fen={derived.fen}
              turn={derived.turn}
              orientation={orientation}
              lastMove={derived.lastMove}
              checkSquare={derived.checkSquare}
              preferences={preferences}
              getLegalTargets={getLegalTargets}
              isPromotionMove={isPromotionMove}
              onMove={playMoveAtView}
              boardWidth={460}
            />
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}
              >
                Flip Board
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setInitialFen(START_FEN);
                  setMoves([]);
                  setViewPly(0);
                }}
              >
                Reset Start Position
              </button>
            </div>
          </div>

          <div className="grid" style={{ gap: '1rem' }}>
            {/* Stockfish Lines */}
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <strong>Stockfish 19 Lite (MultiPV 3)</strong>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  {positionStatus.isGameOver
                    ? 'Game over'
                    : evaluating
                    ? 'Analyzing...'
                    : topLine
                    ? `Depth ${topLine.depth}`
                    : 'Ready'}
                </span>
              </div>

              {engineError && <div className="alert alert-error">{engineError}</div>}

              {positionStatus.isGameOver ? (
                <div
                  role="status"
                  className="alert alert-success"
                  style={{ marginBottom: 0, fontWeight: 700 }}
                >
                  {positionStatus.label}
                </div>
              ) : engineLines.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  Waiting for engine evaluation...
                </p>
              ) : (
                <div className="grid" style={{ gap: '0.4rem' }}>
                  {engineLines.map((line) => {
                    const firstUci = line.pv?.[0];
                    return (
                      <button
                        key={line.multipv}
                        type="button"
                        onClick={() => {
                          if (firstUci) {
                            playMoveAtView(
                              firstUci.slice(0, 2),
                              firstUci.slice(2, 4),
                              firstUci.length > 4 ? firstUci[4] : undefined
                            );
                          }
                        }}
                        style={{
                          textAlign: 'left',
                          padding: '0.45rem 0.6rem',
                          borderRadius: 'var(--radius)',
                          border: '1px solid var(--border)',
                          background: 'var(--bg-surface-2)',
                          color: 'var(--text-primary)',
                          cursor: 'pointer',
                          display: 'flex',
                          gap: '0.6rem',
                          alignItems: 'center',
                        }}
                      >
                        <strong style={{ minWidth: 46, color: 'var(--accent)' }}>
                          {formatScore(line)}
                        </strong>
                        <span style={{ minWidth: 34, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          d{line.depth}
                        </span>
                        <span style={{ fontFamily: 'monospace', fontSize: '0.86rem' }}>
                          {uciPvToSan(derived.fen, line.pv)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <MoveList history={moves} viewPly={viewPly} onSelectPly={setViewPly} />

            {/* PGN / FEN Loader */}
            <form className="card" onSubmit={handleLoadImport}>
              <div className="form-group" style={{ marginBottom: '0.5rem' }}>
                <label htmlFor="analysis-import">Load PGN or FEN</label>
                <textarea
                  id="analysis-import"
                  rows={3}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="Paste PGN or FEN..."
                />
                {importError && <span className="field-error">{importError}</span>}
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <button type="submit" className="btn btn-primary">
                  Load
                </button>
                <label className="btn btn-secondary" style={{ margin: 0, cursor: 'pointer' }}>
                  Upload PGN File
                  <input
                    type="file"
                    accept=".pgn,.txt"
                    onChange={handleFileUpload}
                    style={{ display: 'none' }}
                  />
                </label>
              </div>
            </form>
          </div>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(280px, 460px) minmax(260px, 1fr)',
            gap: '1.25rem',
            alignItems: 'start',
          }}
        >
          <Chessboard
            id="board-editor"
            position={editorPos}
            boardWidth={460}
            arePiecesDraggable={false}
            onSquareClick={handleEditorSquareClick}
          />

          <div className="grid" style={{ gap: '1rem' }}>
            <div className="card">
              <strong style={{ display: 'block', marginBottom: '0.5rem' }}>
                Piece Palette (click piece, then click square)
              </strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                {PALETTE_PIECES.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    className={`btn ${selectedBrush === p.key ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ fontSize: '1.35rem', padding: '0.3rem 0.6rem' }}
                    onClick={() => setSelectedBrush(p.key)}
                  >
                    {p.label}
                  </button>
                ))}
                <button
                  type="button"
                  className={`btn ${selectedBrush === 'erase' ? 'btn-danger' : 'btn-secondary'}`}
                  onClick={() => setSelectedBrush('erase')}
                >
                  Remove
                </button>
              </div>
            </div>

            <div className="card grid" style={{ gap: '0.75rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label htmlFor="ed-side">Side to Move</label>
                <select
                  id="ed-side"
                  value={editorSide}
                  onChange={(e) => setEditorSide(e.target.value)}
                >
                  <option value="w">White</option>
                  <option value="b">Black</option>
                </select>
              </div>

              <div>
                <div className="stat-label" style={{ marginBottom: '0.35rem' }}>
                  Castling Rights
                </div>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  {['K', 'Q', 'k', 'q'].map((right) => (
                    <label key={right} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <input
                        type="checkbox"
                        checked={castling[right]}
                        onChange={(e) =>
                          setCastling((prev) => ({ ...prev, [right]: e.target.checked }))
                        }
                      />
                      {right}
                    </label>
                  ))}
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label htmlFor="ed-fen">Live FEN</label>
                <input id="ed-fen" readOnly value={editorFen} />
              </div>

              {editorError && <div className="alert alert-error">{editorError}</div>}

              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setEditorPos(fenToPositionObj(START_FEN));
                    setEditorSide('w');
                    setCastling({ K: true, Q: true, k: true, q: true });
                    setEditorError('');
                  }}
                >
                  Reset
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setEditorPos(fenToPositionObj(CLEAR_FEN));
                    setCastling({ K: false, Q: false, k: false, q: false });
                    setEditorError('');
                  }}
                >
                  Clear
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleLoadEditorPosition}
                >
                  Load into Analysis
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
