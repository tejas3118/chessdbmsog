import { useBoardStyleProps } from '../hooks/useBoardStyleProps.js';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Chessboard } from 'react-chessboard';
import { apiFetch } from '../api/client.js';
import { PuzzleBoardRunner } from '../components/chess/PuzzleBoardRunner.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function formatTheme(name) {
  return name.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()).trim();
}

export function PuzzleCustomPage() {
  const boardStyleProps = useBoardStyleProps();
  const { user } = useAuth();
  const [themes, setThemes] = useState([]);
  const [selected, setSelected] = useState([]);
  const [include, setInclude] = useState('all');
  const [minRating, setMinRating] = useState(800);
  const [maxRating, setMaxRating] = useState(1800);
  const [puzzles, setPuzzles] = useState([]);
  const [idx, setIdx] = useState(0);
  const [searched, setSearched] = useState(false);
  const [hintTrigger, setHintTrigger] = useState(0);
  const [solutionTrigger, setSolutionTrigger] = useState(0);

  const loadThemes = () => {
    apiFetch('/api/puzzles/themes').then((d) => setThemes(d.themes || []));
  };

  useEffect(() => {
    loadThemes();
  }, []);

  const toggleTheme = (t) => {
    setSelected((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const loadCustom = async () => {
    const qs = new URLSearchParams({
      minRating: String(minRating),
      maxRating: String(maxRating),
      include,
      themes: selected.join(','),
    });
    const d = await apiFetch(`/api/puzzles/custom?${qs.toString()}`);
    setPuzzles(d.puzzles || []);
    setIdx(0);
    setSearched(true);
  };

  const recordAttempt = async (puzzleId, solved) => {
    if (!user) return;
    await apiFetch('/api/puzzles/custom/attempt', {
      method: 'POST',
      body: JSON.stringify({ puzzleId, solved }),
    }).catch(() => {});
    loadThemes();
  };

  const puzzle = puzzles[idx];

  return (
    <div className="puzzle-shell">
      <div className="puzzle-board-col">
        {searched && puzzles.length === 0 ? (
          <div className="card">No puzzles match the selected themes and rating range.</div>
        ) : puzzle ? (
          <PuzzleBoardRunner
            key={puzzle.id}
            puzzle={puzzle}
            allowHelp={true}
            hideControls={true}
            hintTrigger={hintTrigger}
            solutionTrigger={solutionTrigger}
            onSolved={({ mistakes, usedHelp, firstTry }) => {
              const isFirstTry = firstTry ?? (mistakes === 0 && !usedHelp);
              recordAttempt(puzzle.id, isFirstTry);
            }}
            onNext={() => setIdx((i) => (i + 1) % puzzles.length)}
            onFailed={({ forced }) => {
              if (forced) recordAttempt(puzzle.id, false);
            }}
          />
        ) : (
          <div className="puzzle-board-frame">
            <Chessboard
              {...boardStyleProps}
              id="custom-preview-board"
              position={START_FEN}
              arePiecesDraggable={false}
            />
          </div>
        )}
      </div>

      <aside className="puzzle-side-panel">
        <div className="puzzle-panel-header">
          <Link to="/puzzles" className="btn btn-secondary" style={{ padding: '0.25rem 0.55rem' }}>←</Link>
          <span>Custom Puzzles</span>
        </div>

        <div className="puzzle-panel-scroll">
          {puzzle && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setHintTrigger((c) => c + 1)}
              >
                Hint
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSolutionTrigger((c) => c + 1)}
              >
                Show Solution
              </button>
            </div>
          )}

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="custom-include">Include</label>
            <select id="custom-include" value={include} onChange={(e) => setInclude(e.target.value)}>
              <option value="all">All</option>
              <option value="unsolved">Unsolved</option>
              <option value="failed">Failed</option>
            </select>
          </div>

          <div className="grid grid-2" style={{ gap: '0.6rem' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="custom-min">Min Rating</label>
              <input id="custom-min" type="number" value={minRating} onChange={(e) => setMinRating(Number(e.target.value))} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="custom-max">Max Rating</label>
              <input id="custom-max" type="number" value={maxRating} onChange={(e) => setMaxRating(Number(e.target.value))} />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.88rem', cursor: 'pointer' }}>
              <span>
                <input
                  type="checkbox"
                  checked={selected.length === 0}
                  onChange={() => setSelected([])}
                  style={{ marginRight: '0.45rem' }}
                />
                <strong>All Themes</strong>
              </span>
              <span style={{ color: 'var(--text-muted)' }}>–</span>
            </label>

            {themes.map((t) => (
              <label
                key={t.name}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.86rem', cursor: 'pointer' }}
              >
                <span>
                  <input
                    type="checkbox"
                    checked={selected.includes(t.name)}
                    onChange={() => toggleTheme(t.name)}
                    style={{ marginRight: '0.45rem' }}
                  />
                  {formatTheme(t.name)}
                </span>
                <span style={{ color: 'var(--text-muted)' }}>
                  {t.successPct != null ? `${t.successPct}%` : '–'}
                </span>
              </label>
            ))}
          </div>
        </div>

        <div className="puzzle-panel-footer">
          <button type="button" className="btn btn-primary hero-start-btn" onClick={loadCustom}>
            Start!
          </button>
        </div>
      </aside>
    </div>
  );
}
