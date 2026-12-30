import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import { apiFetch } from '../api/client.js';
import { EvalBar } from '../components/chess/EvalBar.jsx';
import { useEvalBar } from '../hooks/useEvalBar.js';

export function OpeningsPage() {
  const [search, setSearch] = useState('');
  const [families, setFamilies] = useState([]);
  const [selectedFamily, setSelectedFamily] = useState('');
  const [variations, setVariations] = useState([]);
  const [selectedOpening, setSelectedOpening] = useState(null);
  const [ply, setPly] = useState(0);
  const [autoplay, setAutoplay] = useState(false);
  const [branches, setBranches] = useState([]);
  const [evalOn, setEvalOn] = useState(true);
  const [bestMoveArrow, setBestMoveArrow] = useState([]);
  const [bestLine, setBestLine] = useState('');
  const [tryFen, setTryFen] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      apiFetch(`/api/openings/families?q=${encodeURIComponent(search)}`).then((d) =>
        setFamilies(d.families || [])
      );
    }, 150);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!selectedFamily) {
      setVariations([]);
      return;
    }
    apiFetch(`/api/openings?family=${encodeURIComponent(selectedFamily)}`).then((d) => {
      const list = d.openings || [];
      setVariations(list);
      if (list.length > 0 && !selectedOpening) {
        setSelectedOpening(list[0]);
        setPly(0);
      }
    });
  }, [selectedFamily]);

  const { fens, sans, ucis } = useMemo(() => {
    if (!selectedOpening) return { fens: ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'], sans: [], ucis: [] };
    const c = new Chess();
    const fenList = [c.fen()];
    const sanList = [];
    const uciList = selectedOpening.uci ? selectedOpening.uci.split(' ').filter(Boolean) : [];
    for (const uci of uciList) {
      try {
        const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined });
        if (m) {
          sanList.push(m.san);
          fenList.push(c.fen());
        }
      } catch {
        break;
      }
    }
    return { fens: fenList, sans: sanList, ucis: uciList };
  }, [selectedOpening]);

  const maxPly = sans.length;

  useEffect(() => {
    if (!autoplay) return undefined;
    if (ply >= maxPly) {
      setAutoplay(false);
      return undefined;
    }
    const id = setTimeout(() => setPly((p) => Math.min(maxPly, p + 1)), 750);
    return () => clearTimeout(id);
  }, [autoplay, ply, maxPly]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1));
      if (e.key === 'ArrowRight') setPly((p) => Math.min(maxPly, p + 1));
      if (e.key === 'ArrowUp') setPly(0);
      if (e.key === 'ArrowDown') setPly(maxPly);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [maxPly]);

  useEffect(() => {
    const prefix = ucis.slice(0, ply).join(' ');
    apiFetch(`/api/openings/branches?uciPrefix=${encodeURIComponent(prefix)}`).then((d) =>
      setBranches(d.branches || [])
    );
  }, [ply, ucis]);

  const currentFen = tryFen || fens[Math.min(ply, fens.length - 1)];
  const evalState = useEvalBar(currentFen, Boolean(selectedFamily) && evalOn);

  return (
    <div className="dash-stack">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h1 style={{ margin: 0 }}>Openings</h1>
        <input
          type="search"
          placeholder="Search openings or ECO..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ minWidth: 240 }}
        />
      </div>

      {!selectedFamily ? (
        <div className="grid grid-3">
          {families.map((f) => (
            <button
              key={f.family}
              type="button"
              className="card"
              style={{ textAlign: 'left', cursor: 'pointer' }}
              onClick={() => {
                setSelectedFamily(f.family);
                setSelectedOpening(null);
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <strong>{f.family}</strong>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>{f.min_eco}</span>
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                {f.count} variations
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="play-shell">
          <div
            className="play-landing-board-col"
            onWheel={(e) => {
              if (e.deltaY > 0) setPly((p) => Math.min(maxPly, p + 1));
              else if (e.deltaY < 0) setPly((p) => Math.max(0, p - 1));
            }}
          >
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'stretch' }}>
              <EvalBar scoreCp={evalState.scoreCp} mate={evalState.mate} orientation="white" />
              <div className="play-landing-board" style={{ flex: 1 }}>
                <Chessboard
                  id="opening-viewer-board"
                  position={currentFen}
                  arePiecesDraggable={true}
                  onPieceDrop={(from, to) => {
                    try {
                      const c = new Chess(currentFen);
                      const m = c.move({ from, to, promotion: 'q' });
                      if (!m) return false;
                      setAutoplay(false);
                      setBestMoveArrow([]);
                      setBestLine('');
                      setTryFen(c.fen());
                      return true;
                    } catch {
                      return false;
                    }
                  }}
                  customArrows={bestMoveArrow}
                  showBoardNotation={true}
                  customLightSquareStyle={{ backgroundColor: '#ebecd0' }}
                  customDarkSquareStyle={{ backgroundColor: '#779556' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', justifyContent: 'center' }}>
              <button type="button" className="btn btn-secondary" onClick={() => { setAutoplay(false); setPly(0); }}>Start</button>
              <button type="button" className="btn btn-secondary" onClick={() => { setAutoplay(false); setPly((p) => Math.max(0, p - 1)); }}>Back</button>
              <button type="button" className="btn btn-secondary" onClick={() => { setAutoplay(false); setPly((p) => Math.min(maxPly, p + 1)); }}>Next</button>
              <button type="button" className="btn btn-secondary" onClick={() => { setAutoplay(false); setPly(maxPly); }}>End</button>
              <button type="button" className={`btn ${autoplay ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setAutoplay((a) => !a)}>
                {autoplay ? 'Pause' : 'Autoplay'}
              </button>
              <button type="button" className={`btn ${evalOn ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setEvalOn((v) => !v)}>
                Eval {evalOn ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={async () => {
                  const { createStockfishEngine } = await import('../engine/stockfish.js');
                  const eng = createStockfishEngine();
                  try {
                    const res = await eng.evaluatePosition(currentFen, { depth: 12 });
                    if (res?.bestMove && res.bestMove.length >= 4) {
                      setBestMoveArrow([[res.bestMove.slice(0, 2), res.bestMove.slice(2, 4), '#81b64c']]);
                      setBestLine(res.pv || res.bestMove);
                    }
                  } finally {
                    eng.terminate();
                  }
                }}
              >
                Show best move
              </button>
              {tryFen && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setTryFen(null);
                    setBestMoveArrow([]);
                    setBestLine('');
                  }}
                >
                  Return to game
                </button>
              )}
            </div>
          </div>

          <aside className="card play-panel" style={{ maxHeight: 580, overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>{selectedFamily}</strong>
              <button type="button" className="btn btn-secondary" style={{ padding: '0.25rem 0.55rem', fontSize: '0.8rem' }} onClick={() => setSelectedFamily('')}>
                All Families
              </button>
            </div>

            <select
              value={selectedOpening?.id || ''}
              onChange={(e) => {
                const found = variations.find((v) => String(v.id) === e.target.value);
                if (found) {
                  setSelectedOpening(found);
                  setPly(0);
                  setAutoplay(false);
                }
              }}
            >
              {variations.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.eco} · {v.name}
                </option>
              ))}
            </select>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
              {sans.map((san, i) => (
                <button
                  key={`${i}-${san}`}
                  type="button"
                  className={`btn ${ply === i + 1 ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '0.2rem 0.45rem', fontSize: '0.82rem' }}
                  onClick={() => {
                    setAutoplay(false);
                    setPly(i + 1);
                  }}
                >
                  {i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ''}
                  {san}
                </button>
              ))}
            </div>

            {bestLine && (
              <div className="speech-bubble" style={{ fontSize: '0.82rem' }}>
                Best line: <strong>{bestLine}</strong>
              </div>
            )}

            {branches.length > 0 && (
              <div style={{ display: 'grid', gap: '0.35rem', borderTop: '1px solid var(--border)', paddingTop: '0.6rem' }}>
                <strong style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Named Branches</strong>
                {branches.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className="btn btn-secondary"
                    style={{ justifyContent: 'flex-start', padding: '0.35rem 0.55rem', fontSize: '0.8rem' }}
                    onClick={() => {
                      setSelectedOpening(b);
                      setAutoplay(false);
                    }}
                  >
                    {b.eco} · {b.name}
                  </button>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
