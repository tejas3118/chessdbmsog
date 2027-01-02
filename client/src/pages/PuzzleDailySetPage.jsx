import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Chess } from 'chess.js';
import { apiFetch } from '../api/client.js';
import { PuzzleBoardRunner } from '../components/chess/PuzzleBoardRunner.jsx';
import { useAuth } from '../context/AuthContext.jsx';

function shiftDate(dateStr, deltaDays) {
  const dt = new Date(`${dateStr}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

export function PuzzleDailySetPage() {
  const { user } = useAuth();
  const todayUtc = new Date().toISOString().slice(0, 10);
  const [dateStr, setDateStr] = useState(todayUtc);
  const [data, setData] = useState(null);
  const [idx, setIdx] = useState(0);
  const [solvedSet, setSolvedSet] = useState(new Set());
  const [failedSet, setFailedSet] = useState(new Set());
  const [hearts, setHearts] = useState(5);
  const [practiceMode, setPracticeMode] = useState(false);
  const [hintTrigger, setHintTrigger] = useState(0);
  const [solutionTrigger, setSolutionTrigger] = useState(0);

  const storageKey = `daily:${user?.username || 'guest'}:${dateStr}`;

  useEffect(() => {
    setPracticeMode(false);
    setHintTrigger(0);
    setSolutionTrigger(0);
    let savedHearts = 5;
    let savedFailed = [];
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.hearts === 'number') savedHearts = parsed.hearts;
        if (Array.isArray(parsed.failed)) savedFailed = parsed.failed;
      }
    } catch {
      // ignore
    }
    setHearts(savedHearts);
    setFailedSet(new Set(savedFailed));

    apiFetch(`/api/puzzles/daily-set?date=${dateStr}`).then((res) => {
      setData(res);
      setIdx(0);
      const s = new Set((res.progress || []).filter((p) => p.solved === 1).map((p) => p.puzzle_index));
      setSolvedSet(s);
    });
  }, [dateStr, storageKey]);

  const persistLocal = (nextHearts, nextFailedSet) => {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ hearts: nextHearts, failed: Array.from(nextFailedSet) })
      );
    } catch {
      // ignore
    }
  };

  const puzzle = data?.puzzles?.[idx];
  const sideToMove = (() => {
    if (!puzzle?.fen) return 'White to move';
    try {
      const c = new Chess(puzzle.fen);
      return c.turn() === 'w' ? 'Black to move' : 'White to move';
    } catch {
      return 'White to move';
    }
  })();

  const isDayFailed = hearts <= 0 && solvedSet.size < 5 && !practiceMode;

  const loseHeart = (markFailed = false) => {
    if (practiceMode) return;
    const nextHearts = Math.max(0, hearts - 1);
    setHearts(nextHearts);
    const nextFailed = new Set(failedSet);
    if (markFailed) nextFailed.add(idx);
    setFailedSet(nextFailed);
    persistLocal(nextHearts, nextFailed);
  };

  const handleSolved = async ({ firstTry = true } = {}) => {
    const next = new Set(solvedSet);
    next.add(idx);
    setSolvedSet(next);
    if (user && data && !practiceMode && firstTry) {
      await apiFetch('/api/puzzles/daily-set/progress', {
        method: 'POST',
        body: JSON.stringify({ date: data.date, puzzleIndex: idx, solved: true }),
      }).catch(() => {});
    }
  };

  return (
    <div className="puzzle-shell">
      <div className="puzzle-board-col">
        {!data ? (
          <div className="card">Loading daily puzzles...</div>
        ) : isDayFailed ? (
          <div className="card" style={{ maxWidth: 420, width: '100%', textAlign: 'center' }}>
            <h2 style={{ marginTop: 0 }}>Failed Daily Puzzle on {dateStr}</h2>
            <p style={{ color: 'var(--text-secondary)' }}>You ran out of hearts.</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setPracticeMode(true)}
            >
              Try Again
            </button>
          </div>
        ) : puzzle ? (
          <PuzzleBoardRunner
            key={`${puzzle.id}-${practiceMode ? 'p' : 'r'}`}
            puzzle={puzzle}
            allowHelp={true}
            hideControls={true}
            hintTrigger={hintTrigger}
            solutionTrigger={solutionTrigger}
            onSolved={handleSolved}
            onNext={data && idx < data.puzzles.length - 1 ? () => setIdx((i) => i + 1) : null}
            onFailed={({ forced }) => loseHeart(Boolean(forced))}
          />
        ) : (
          <div className="card">No daily puzzles available.</div>
        )}
      </div>

      <aside className="puzzle-side-panel">
        <div className="puzzle-panel-header">
          <Link to="/puzzles" className="btn btn-secondary" style={{ padding: '0.25rem 0.55rem' }}>←</Link>
          <span>Daily Puzzle {practiceMode ? '· Practice' : ''}</span>
        </div>

        <div className="puzzle-panel-scroll">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '0.25rem 0.6rem' }}
              onClick={() => setDateStr((d) => shiftDate(d, -1))}
              aria-label="Previous day"
            >
              ‹
            </button>
            <strong>{dateStr}</strong>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '0.25rem 0.6rem' }}
              disabled={dateStr >= todayUtc}
              onClick={() => setDateStr((d) => shiftDate(d, 1))}
              aria-label="Next day"
            >
              ›
            </button>
          </div>

          <div className="speech-bubble">{sideToMove}</div>

          {/* 5 Numbered Circles */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.55rem' }}>
            {[0, 1, 2, 3, 4].map((i) => {
              const isSolved = solvedSet.has(i);
              const isFailed = failedSet.has(i) && !isSolved;
              const isCurrent = i === idx;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => setIdx(i)}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: '50%',
                    border: isCurrent ? '2px solid #fff' : '1px solid var(--border)',
                    background: isSolved ? 'var(--accent)' : isFailed ? 'var(--danger)' : 'var(--bg-surface-2)',
                    color: isSolved ? 'var(--accent-text)' : '#fff',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>

          {/* 5 Shared Hearts */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', fontSize: '1.3rem' }} aria-label={`${hearts} hearts remaining`}>
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} style={{ color: i < hearts ? '#e05a47' : 'var(--text-muted)' }}>
                {i < hearts ? '♥' : '♡'}
              </span>
            ))}
          </div>
        </div>

        <div className="puzzle-panel-footer">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={isDayFailed}
              onClick={() => {
                loseHeart(false);
                setHintTrigger((c) => c + 1);
              }}
            >
              Hint
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={isDayFailed}
              onClick={() => {
                loseHeart(true);
                setSolutionTrigger((c) => c + 1);
              }}
            >
              Show Solution
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
