import { useBoardStyleProps } from '../hooks/useBoardStyleProps.js';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Chessboard } from 'react-chessboard';
import { apiFetch } from '../api/client.js';
import { PuzzleBoardRunner } from '../components/chess/PuzzleBoardRunner.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function firstUnsolvedIndex(progress = [], total = 5) {
  const solved = new Set(progress.filter((p) => p.solved === 1).map((p) => p.puzzle_index));
  for (let i = 0; i < total; i += 1) {
    if (!solved.has(i)) return i;
  }
  return 0;
}

export function PuzzleLevelsPage() {
  const boardStyleProps = useBoardStyleProps();
  const { user } = useAuth();
  const [levels, setLevels] = useState([]);
  const [activeLevel, setActiveLevel] = useState(null);
  const [levelData, setLevelData] = useState(null);
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saveError, setSaveError] = useState('');

  const loadLevels = useCallback(() => {
    setLoading(true);
    apiFetch('/api/puzzles/levels')
      .then((d) => setLevels(d.levels || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setActiveLevel(null);
    setLevelData(null);
    setPuzzleIdx(0);
    setSaveError('');
    loadLevels();
  }, [user?.id, loadLevels]);

  const openLevel = async (lvl) => {
    setSaveError('');
    setActiveLevel(lvl);
    const data = await apiFetch(`/api/puzzles/levels/${lvl}`);
    setLevelData(data);
    setPuzzleIdx(firstUnsolvedIndex(data.progress || [], data.puzzles?.length || 5));
  };

  const handleSolved = async ({ mistakes, usedHelp, firstTry }) => {
    const isFirstTry = firstTry ?? (mistakes === 0 && !usedHelp);
    const stars = isFirstTry ? 3 : mistakes <= 2 ? 2 : 1;
    if (!user || !activeLevel) return;
    setSaveError('');
    try {
      const res = await apiFetch(`/api/puzzles/levels/${activeLevel}/progress`, {
        method: 'POST',
        body: JSON.stringify({ puzzleIndex: puzzleIdx, solved: true, stars }),
      });
      if (res?.progress) {
        setLevelData((prev) => (prev ? { ...prev, progress: res.progress } : prev));
      }
      loadLevels();
    } catch (err) {
      setSaveError(err?.message || 'Could not save level progress.');
    }
  };

  const handleNextPuzzle = () => {
    if (puzzleIdx < (levelData?.puzzles?.length || 5) - 1) {
      setPuzzleIdx((i) => i + 1);
    } else {
      setActiveLevel(null);
      setLevelData(null);
      loadLevels();
    }
  };

  const currentUnlocked =
    levels.find((l) => l.unlocked && !l.completed)?.level ||
    (levels.length > 0 ? levels[levels.length - 1].level : 1);
  const totalStars = levels.reduce((acc, l) => acc + (l.stars || 0), 0);

  if (activeLevel && levelData) {
    const puzzle = levelData.puzzles[puzzleIdx];
    const progressByIdx = new Map(
      (levelData.progress || []).map((p) => [p.puzzle_index, p])
    );
    const solvedCount = (levelData.progress || []).filter((p) => p.solved === 1).length;

    return (
      <div className="puzzle-shell">
        <div className="puzzle-board-col">
          {puzzle ? (
            <PuzzleBoardRunner
              key={puzzle.id}
              puzzle={puzzle}
              allowHelp={true}
              onSolved={handleSolved}
              onNext={handleNextPuzzle}
            />
          ) : (
            <div className="card">No puzzle found for this slot.</div>
          )}
        </div>

        <aside className="puzzle-side-panel">
          <div className="puzzle-panel-header">
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '0.25rem 0.55rem' }}
              onClick={() => {
                setActiveLevel(null);
                setLevelData(null);
                setSaveError('');
                loadLevels();
              }}
            >
              ←
            </button>
            <span>Level {activeLevel}</span>
          </div>

          <div className="puzzle-panel-scroll">
            {saveError && (
              <div className="alert alert-error" role="alert" style={{ margin: 0 }}>
                {saveError}
              </div>
            )}
            {!user && (
              <div className="speech-bubble">
                <Link to="/login">Log in</Link> to save your level progress.
              </div>
            )}

            <div className="card" style={{ padding: '0.75rem' }}>
              <div className="stat-label">Puzzle</div>
              <div className="stat-value">
                {puzzleIdx + 1} / {levelData.puzzles.length || 5}
              </div>
            </div>

            <div className="card" style={{ padding: '0.75rem' }}>
              <div className="stat-label">Saved Progress</div>
              <div className="stat-value" style={{ fontSize: '1.15rem' }}>
                {solvedCount} / 5 solved
              </div>
              <div style={{ display: 'flex', gap: '0.45rem', marginTop: '0.6rem', flexWrap: 'wrap' }}>
                {[0, 1, 2, 3, 4].map((i) => {
                  const slot = progressByIdx.get(i);
                  const isSolved = slot?.solved === 1;
                  const isCurrent = i === puzzleIdx;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setPuzzleIdx(i)}
                      aria-label={`Puzzle ${i + 1}${isSolved ? ' solved' : ''}`}
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: '50%',
                        border: isCurrent ? '2px solid #fff' : '1px solid var(--border)',
                        background: isSolved ? 'var(--accent)' : 'var(--bg-surface-2)',
                        color: isSolved ? 'var(--accent-text)' : 'var(--text-primary)',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {isSolved ? '✓' : i + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="card" style={{ padding: '0.75rem' }}>
              <div className="stat-label">Rating</div>
              <div className="stat-value">{puzzle?.rating ?? '—'}</div>
            </div>
          </div>

          <div className="puzzle-panel-footer">
            <button
              type="button"
              className="btn btn-primary hero-start-btn"
              onClick={handleNextPuzzle}
            >
              Next Puzzle
            </button>
          </div>
        </aside>
      </div>
    );
  }

  return (
    <div className="puzzle-shell">
      <div className="puzzle-board-col">
        <div className="puzzle-board-frame">
          <Chessboard
            {...boardStyleProps}
            id="puzzles-map-preview"
            position={START_FEN}
            arePiecesDraggable={false}
          />
        </div>
      </div>

      <aside className="puzzle-side-panel">
        <div className="puzzle-panel-header">
          <Link to="/home" className="btn btn-secondary" style={{ padding: '0.25rem 0.55rem' }}>←</Link>
          <span>Puzzles</span>
        </div>

        <div className="puzzle-panel-scroll">
          <div className="speech-bubble">
            Solve all 5 puzzles in a level to unlock the next!
            {!user && (
              <>
                {' '}
                <Link to="/login">Log in</Link> to save your progress.
              </>
            )}
          </div>

          {loading ? (
            <p style={{ color: 'var(--text-secondary)' }}>Loading levels...</p>
          ) : (
            <div className="level-map-track">
              {levels.map((l, idx) => {
                const isCurrent = l.level === currentUnlocked;
                const align = idx % 2 === 0 ? 'flex-start' : 'flex-end';
                return (
                  <button
                    key={l.level}
                    type="button"
                    disabled={!l.unlocked}
                    onClick={() => openLevel(l.level)}
                    className={`level-tile ${isCurrent ? 'current' : ''} ${!l.unlocked ? 'locked' : ''}`}
                    style={{ alignSelf: align }}
                  >
                    <span>
                      <strong>Level {l.level}</strong>{' '}
                      <small style={{ color: 'var(--text-muted)' }}>~{l.targetRating}</small>
                    </span>
                    <span>
                      {l.completed ? '★'.repeat(l.stars || 1) : l.unlocked ? `${l.solvedCount}/5` : '🔒'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="puzzle-panel-footer">
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            <span>Stars: {totalStars} / 150</span>
            <Link to="/puzzles/rush">Puzzle Rush</Link>
          </div>
          <button
            type="button"
            className="btn btn-primary hero-start-btn"
            onClick={() => openLevel(currentUnlocked)}
          >
            Solve Puzzles
          </button>
        </div>
      </aside>
    </div>
  );
}
