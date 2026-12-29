import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Chessboard } from 'react-chessboard';
import { apiFetch } from '../api/client.js';
import { PuzzleBoardRunner } from '../components/chess/PuzzleBoardRunner.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export function PuzzleLevelsPage() {
  const { user } = useAuth();
  const [levels, setLevels] = useState([]);
  const [activeLevel, setActiveLevel] = useState(null);
  const [levelData, setLevelData] = useState(null);
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadLevels = () => {
    setLoading(true);
    apiFetch('/api/puzzles/levels')
      .then((d) => setLevels(d.levels || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadLevels();
  }, []);

  const openLevel = async (lvl) => {
    setActiveLevel(lvl);
    setPuzzleIdx(0);
    const data = await apiFetch(`/api/puzzles/levels/${lvl}`);
    setLevelData(data);
  };

  const handleSolved = async ({ mistakes, usedHelp }) => {
    const stars = mistakes === 0 && !usedHelp ? 3 : mistakes <= 2 ? 2 : 1;
    if (user && activeLevel) {
      await apiFetch(`/api/puzzles/levels/${activeLevel}/progress`, {
        method: 'POST',
        body: JSON.stringify({ puzzleIndex: puzzleIdx, solved: true, stars }),
      }).catch(() => {});
    }
    if (puzzleIdx < 4) {
      setTimeout(() => setPuzzleIdx((i) => i + 1), 700);
    } else {
      setTimeout(() => {
        setActiveLevel(null);
        setLevelData(null);
        loadLevels();
      }, 900);
    }
  };

  const currentUnlocked = levels.find((l) => l.unlocked && !l.completed)?.level || 1;
  const totalStars = levels.reduce((acc, l) => acc + (l.stars || 0), 0);

  if (activeLevel && levelData) {
    const puzzle = levelData.puzzles[puzzleIdx];
    return (
      <div className="puzzle-shell">
        <div className="puzzle-board-col">
          {puzzle ? (
            <PuzzleBoardRunner key={puzzle.id} puzzle={puzzle} allowHelp={true} onSolved={handleSolved} />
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
                loadLevels();
              }}
            >
              ←
            </button>
            <span>Level {activeLevel}</span>
          </div>

          <div className="puzzle-panel-scroll">
            <div className="card" style={{ padding: '0.75rem' }}>
              <div className="stat-label">Puzzle</div>
              <div className="stat-value">{puzzleIdx + 1} / 5</div>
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
              onClick={() => setPuzzleIdx((i) => (i + 1) % 5)}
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
            id="puzzles-map-preview"
            position={START_FEN}
            arePiecesDraggable={false}
            showBoardNotation={true}
            customLightSquareStyle={{ backgroundColor: '#ebecd0' }}
            customDarkSquareStyle={{ backgroundColor: '#779556' }}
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
