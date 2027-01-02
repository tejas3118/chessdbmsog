import { useBoardStyleProps } from '../hooks/useBoardStyleProps.js';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Chess } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import { apiFetch } from '../api/client.js';
import { GameClock } from '../components/chess/GameClock.jsx';
import { PuzzleBoardRunner } from '../components/chess/PuzzleBoardRunner.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const MODES = [
  { id: '1m', label: '1 min', ms: 60_000 },
  { id: '3m', label: '3 min', ms: 180_000 },
  { id: '5m', label: '5 min', ms: 300_000 },
  { id: 'survival', label: 'Survival', ms: 0 },
];

export function PuzzleRushPage() {
  const boardStyleProps = useBoardStyleProps();
  const { user } = useAuth();
  const [mode, setMode] = useState('3m');
  const [tab, setTab] = useState('Play');
  const [run, setRun] = useState(null);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [timeMs, setTimeMs] = useState(180_000);
  const [finished, setFinished] = useState(false);
  const [results, setResults] = useState([]); // { ok, rating }

  const startRun = async (m = mode) => {
    setMode(m);
    const cfg = MODES.find((x) => x.id === m) || MODES[1];
    const data = await apiFetch(`/api/puzzles/rush/start?mode=${m}`);
    setRun(data);
    setIdx(0);
    setScore(0);
    setBestScore(data.bestScore || 0);
    setTimeMs(cfg.ms);
    setFinished(false);
    setResults([]);
  };

  const finishRun = async (finalScore) => {
    setFinished(true);
    if (user) {
      const res = await apiFetch('/api/puzzles/rush/score', {
        method: 'POST',
        body: JSON.stringify({ mode, score: finalScore }),
      }).catch(() => null);
      if (res?.bestScore != null) setBestScore(res.bestScore);
    }
  };

  useEffect(() => {
    if (!run || finished || mode === 'survival') return undefined;
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      const delta = now - last;
      last = now;
      setTimeMs((prev) => {
        const next = Math.max(0, prev - delta);
        if (next === 0 && prev > 0) finishRun(score);
        return next;
      });
    }, 100);
    return () => clearInterval(id);
  }, [run, finished, mode, score]);

  const advance = (nextScore) => {
    if (idx + 1 >= (run?.puzzles?.length || 0)) {
      finishRun(nextScore);
    } else {
      setIdx((i) => i + 1);
    }
  };

  const puzzle = run?.puzzles?.[idx];
  const sideToMove = (() => {
    if (!puzzle?.fen) return 'White to move';
    try {
      const c = new Chess(puzzle.fen);
      return c.turn() === 'w' ? 'Black to move' : 'White to move';
    } catch {
      return 'White to move';
    }
  })();

  if (!run) {
    return (
      <div className="puzzle-shell">
        <div className="puzzle-board-col">
          <div className="puzzle-board-frame">
            <Chessboard
              {...boardStyleProps}
              id="rush-preview-board"
              position={START_FEN}
              arePiecesDraggable={false}
            />
          </div>
        </div>

        <aside className="puzzle-side-panel">
          <div className="puzzle-panel-header">
            <Link to="/puzzles" className="btn btn-secondary" style={{ padding: '0.25rem 0.55rem' }}>←</Link>
            <span>Puzzle Rush</span>
          </div>

          <div className="puzzle-panel-scroll">
            <div className="grid grid-2" style={{ gap: '0.6rem' }}>
              <div className="card" style={{ padding: '0.65rem' }}>
                <div className="stat-label">Best Today</div>
                <div className="stat-value" style={{ fontSize: '1.2rem' }}>{bestScore}</div>
              </div>
              <div className="card" style={{ padding: '0.65rem' }}>
                <div className="stat-label">Top Score</div>
                <div className="stat-value" style={{ fontSize: '1.2rem' }}>{bestScore}</div>
              </div>
            </div>

            <div className="play-tabs" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <button type="button" className={`play-tab ${tab === 'Play' ? 'active' : ''}`} onClick={() => setTab('Play')}>Play</button>
              <button type="button" className={`play-tab ${tab === 'Leaderboard' ? 'active' : ''}`} onClick={() => setTab('Leaderboard')}>Leaderboard</button>
            </div>

            {tab === 'Play' ? (
              <div className="grid grid-2" style={{ gap: '0.5rem' }}>
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`tc-btn ${mode === m.id ? 'selected' : ''}`}
                    style={{ padding: '0.65rem 0.5rem' }}
                    onClick={() => setMode(m.id)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            ) : (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                Your best score: <strong>{bestScore}</strong>
              </p>
            )}
          </div>

          <div className="puzzle-panel-footer">
            <button type="button" className="btn btn-primary hero-start-btn" onClick={() => startRun(mode)}>
              Play
            </button>
          </div>
        </aside>
      </div>
    );
  }

  return (
    <div className="puzzle-shell">
      <div className="puzzle-board-col">
        {finished || !puzzle ? (
          <div className="card" style={{ maxWidth: 420, width: '100%' }}>
            <h2 style={{ marginTop: 0 }}>Run Complete!</h2>
            <p>Final Score: <strong>{score}</strong> · Best: <strong>{Math.max(bestScore, score)}</strong></p>
            <button type="button" className="btn btn-primary" onClick={() => startRun(mode)}>Play Again</button>
          </div>
        ) : (
          <PuzzleBoardRunner
            key={puzzle.id}
            puzzle={puzzle}
            mode="rush"
            showSolvedNext={false}
            allowHelp={false}
            onSolved={() => {
              const nextScore = score + 1;
              setScore(nextScore);
              setResults((r) => [...r, { ok: true, rating: puzzle.rating }]);
              setTimeout(() => advance(nextScore), 300);
            }}
            onFailed={() => {
              setResults((r) => [...r, { ok: false, rating: puzzle.rating }]);
              if (mode === 'survival') {
                finishRun(score);
              } else {
                advance(score);
              }
            }}
          />
        )}
      </div>

      <aside className="puzzle-side-panel">
        <div className="puzzle-panel-header">
          <span>Puzzle Rush ({mode})</span>
        </div>

        <div className="puzzle-panel-scroll">
          <div className="speech-bubble">{sideToMove}</div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="stat-value" style={{ fontSize: '2.2rem' }}>{score}</div>
            {mode !== 'survival' && <GameClock timeMs={timeMs} active={!finished} label="Rush clock" />}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.4rem' }}>
            {results.map((r, i) => (
              <div
                key={i}
                className="card"
                style={{
                  padding: '0.35rem',
                  textAlign: 'center',
                  fontSize: '0.78rem',
                  borderColor: r.ok ? 'var(--accent)' : 'var(--danger)',
                }}
              >
                <div style={{ color: r.ok ? 'var(--accent)' : 'var(--danger)', fontWeight: 700 }}>
                  {r.ok ? '✓' : '✕'}
                </div>
                <div style={{ color: 'var(--text-muted)' }}>{r.rating}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="puzzle-panel-footer">
          <button type="button" className="btn btn-secondary" onClick={() => setRun(null)}>
            Quit
          </button>
        </div>
      </aside>
    </div>
  );
}
