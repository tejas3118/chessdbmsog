import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import { apiFetch } from '../api/client.js';
import { GameBoard } from '../components/chess/GameBoard.jsx';
import { EvalBar } from '../components/chess/EvalBar.jsx';
import { MoveList } from '../components/chess/MoveList.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { createStockfishEngine } from '../engine/stockfish.js';
import { winPercent, summarise } from '../utils/review.js';
import { evalBarWhitePercent, formatScore } from '../utils/analysisHelpers.js';
import { classificationLabels, classificationStyle } from '../utils/reviewClassification.js';

function EvalGraph({ series, selected, onSelect }) {
  const points = series.map((p, i) => [series.length === 1 ? 0 : i * 100 / (series.length - 1), 100 - winPercent(p)]);
  return (
    <div className="card">
      <strong>Evaluation · White win chance</strong>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ width: '100%', height: 130, background: '#26313b' }} aria-label="Evaluation graph">
        <line x1="0" y1="50" x2="100" y2="50" stroke="#89939d" strokeWidth=".5" />
        <polyline points={points.map(p => p.join(',')).join(' ')} fill="none" stroke="#83d6a2" strokeWidth="1" />
        {points.map(([x, y], i) => <g key={i}>
          <circle cx={x} cy={y} r={i === selected ? 2 : 1} fill={i === selected ? '#ffd166' : '#83d6a2'} />
          <rect x={Math.max(0, x - 50 / series.length)} y="0" width={Math.min(100 - Math.max(0, x - 50 / series.length), 100 / series.length)} height="100" fill="transparent"
            role="button" tabIndex={0} aria-label={`Position ${i}`} onClick={() => onSelect(i)}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(i); } }} />
        </g>)}
      </svg>
    </div>
  );
}

export function GameReviewPage() {
  const { id } = useParams();
  const { user, preferences } = useAuth();
  const [game, setGame] = useState(null);
  const [review, setReview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [ply, setPly] = useState(0);
  const [showBest, setShowBest] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [retryFeedback, setRetryFeedback] = useState('');
  const [error, setError] = useState('');
  const [unsaved, setUnsaved] = useState(false);
  const job = useRef(null);

  function cancel() {
    const active = job.current;
    job.current = null;
    active?.terminate();
    setRunning(false);
  }

  useEffect(() => {
    let live = true;
    setLoading(true); setGame(null); setReview(null); setError(''); setPly(0); setUnsaved(false); setRunning(false);
    Promise.all([apiFetch(`/api/games/${id}`), apiFetch(`/api/games/${id}/review`)])
      .then(([g, r]) => { if (live) { setGame(g.game); setReview(r.review); } })
      .catch(e => { if (live) setError(e.message); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; const active = job.current; job.current = null; active?.terminate(); };
  }, [id]);

  async function save(data) {
    const result = await apiFetch(`/api/games/${id}/review`, { method: 'POST', body: JSON.stringify(data) });
    setReview(result.review); setUnsaved(false);
  }

  async function start() {
    const engine = createStockfishEngine();
    job.current = engine;
    setRunning(true); setProgress(0); setError('');
    try {
      const positions = [game.initial_fen, ...game.moves.map(m => m.fen_after)];
      const series = [];
      for (const fen of positions) {
        if (job.current !== engine) return;
        const chess = new Chess(fen);
        let entry;
        if (chess.isGameOver()) {
          entry = { cp: chess.isCheckmate() ? null : 0, mate: chess.isCheckmate() ? (chess.turn() === 'w' ? -1 : 1) : null, bestmove: null };
        } else {
          const result = await engine.evaluate({ fen, depth: 14, multiPv: 1 });
          if (job.current !== engine) return;
          const line = result.lines[0];
          if (!line) throw new Error('Engine returned no evaluation.');
          entry = { cp: line.mate == null ? (line.scoreCp ?? 0) : null,
            mate: line.mate == null ? null : (line.mate || (chess.turn() === 'w' ? -1 : 1)),
            bestmove: result.bestmove };
        }
        series.push(entry); setProgress(series.length);
      }
      const data = summarise(series, game.moves, game.initial_fen.split(' ')[1]);
      const { counts, ...payload } = data;
      setReview(payload); setUnsaved(true);
      try { await save(payload); } catch (e) { setError(`Review could not be saved: ${e.message}`); }
    } catch (e) {
      if (job.current === engine) setError(e.message || 'Analysis failed.');
    } finally {
      engine.terminate();
      if (job.current === engine) { job.current = null; setRunning(false); }
    }
  }

  if (loading) return <div className="card">Loading review…</div>;
  if (!game) return <div className="card">{error || 'Game unavailable.'}</div>;
  const participant = user && (user.id === game.white_user_id || user.id === game.black_user_id);
  const positions = [game.initial_fen, ...game.moves.map(m => m.fen_after)];
  const history = game.moves.map((m, i) => ({ ...m, classification: review?.classifications?.[i]?.classification }));
  const selectedMove = ply > 0 ? history[ply - 1] : null;
  const badgeStyle = classificationStyle(selectedMove?.classification);
  const evaluation = review?.eval_series?.[ply];
  const score = evaluation ? { scoreCp: evaluation.cp, mate: evaluation.mate } : null;
  const whiteCounts = {};
  const blackCounts = {};
  for (let i = 0; i < history.length; i++) {
    const cls = history[i].classification;
    if (!cls) continue;
    const isWhite = i % 2 === 0;
    if (isWhite) whiteCounts[cls] = (whiteCounts[cls] || 0) + 1;
    else blackCounts[cls] = (blackCounts[cls] || 0) + 1;
  }

  const isMistake = ['inaccuracy', 'mistake', 'miss', 'blunder'].includes(selectedMove?.classification);
  const prevEval = ply > 0 ? review?.eval_series?.[ply - 1] : null;
  const bestUciForPly = showBest ? (retrying ? prevEval?.bestmove : evaluation?.bestmove) : null;

  const verdict = review
    ? review.white_accuracy >= review.black_accuracy + 5
      ? `White played more accurately (${review.white_accuracy.toFixed(1)}% vs ${review.black_accuracy.toFixed(1)}%).`
      : review.black_accuracy >= review.white_accuracy + 5
      ? `Black played more accurately (${review.black_accuracy.toFixed(1)}% vs ${review.white_accuracy.toFixed(1)}%).`
      : `Closely contested game (${review.white_accuracy.toFixed(1)}% vs ${review.black_accuracy.toFixed(1)}%).`
    : null;

  const handleRetryMove = (from, to, promotion) => {
    if (!retrying || ply <= 0) return false;
    const uci = `${from}${to}${promotion || ''}`;
    const expected = prevEval?.bestmove;
    if (expected && uci.toLowerCase() === expected.toLowerCase()) {
      setRetryFeedback('Great! That is the best move.');
      setRetrying(false);
    } else {
      setRetryFeedback('Not quite — try another move or click Show Best Move.');
    }
    return false;
  };
  return (
    <div className="grid" style={{ gap: '1rem' }}>
      <h1>Game #{game.id} Review</h1>
      <Link to={`/game/${id}/replay`}>Open replay</Link>
      {error && <p role="alert" className="alert alert-error">{error}</p>}
      {!review && !running && (participant
        ? <button className="btn btn-primary" onClick={start}>Start review</button>
        : <p>Only a participant can start and save this review.</p>)}
      {running && <div className="card">
        <progress value={progress} max={positions.length} /> {progress} / {positions.length}
        <button className="btn btn-secondary" onClick={cancel}>Cancel</button>
      </div>}
      {unsaved && review && <button className="btn btn-secondary" onClick={async () => {
        try { setError(''); await save(review); } catch (e) { setError(e.message); }
      }}>Retry saving</button>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', flexWrap: 'wrap' }}>
          <EvalBar whitePct={evalBarWhitePercent(score)} label={score ? formatScore(score) : '—'} />
          <GameBoard fen={retrying && ply > 0 ? positions[ply - 1] : positions[ply]}
            readOnly={!retrying} preferences={preferences} boardWidth={460}
            bestMove={bestUciForPly}
            onMove={handleRetryMove}
            reviewBadge={badgeStyle && selectedMove?.uci ? {
              ...badgeStyle, square: selectedMove.uci.slice(2, 4), label: selectedMove.classification,
            } : null} />
        </div>
        <div className="grid" style={{ gap: '0.75rem', flex: '1 1 260px', minWidth: 0 }}>
          {review && <>
            <EvalGraph series={review.eval_series} selected={ply} onSelect={setPly} />
            <div className="card">
              <strong>Accuracy &amp; Verdict</strong>
              <p style={{ margin: '0.35rem 0' }}>{verdict}</p>
              <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                <div><strong>White:</strong> {Object.entries(whiteCounts).map(([l, n]) => `${l}: ${n}`).join(' · ') || '—'}</div>
                <div><strong>Black:</strong> {Object.entries(blackCounts).map(([l, n]) => `${l}: ${n}`).join(' · ') || '—'}</div>
              </div>
              {isMistake && (
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.6rem' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setShowBest((v) => !v)}>
                    {showBest ? 'Hide Best Move' : 'Show Best Move'}
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => { setRetrying((r) => !r); setRetryFeedback(''); }}>
                    {retrying ? 'Cancel Retry' : 'Retry'}
                  </button>
                </div>
              )}
              {retryFeedback && <p style={{ margin: '0.5rem 0 0', fontWeight: 600 }}>{retryFeedback}</p>}
            </div>
            {selectedMove?.classification && (
              <div className="card" style={{ background: 'var(--bg-surface-2)' }}>
                <strong>Coach</strong>:{' '}
                {selectedMove.classification === 'blunder'
                  ? 'That was a blunder—check for hanging pieces or tactics.'
                  : selectedMove.classification === 'mistake'
                  ? 'A mistake here; look for a more active continuation.'
                  : selectedMove.classification === 'inaccuracy'
                  ? 'Slight inaccuracy—there was a cleaner option.'
                  : selectedMove.classification === 'best' || selectedMove.classification === 'great'
                  ? 'Strong move! You found the top idea.'
                  : 'Solid move.'}
              </div>
            )}
          </>}
          <MoveList history={history} viewPly={ply} onSelectPly={setPly} />
          {review && <div className="card" aria-label="Move classification legend">
            <strong>Classification legend</strong>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem 0.9rem', marginTop: '0.5rem' }}>
              {classificationLabels.map(label => {
                const style = classificationStyle(label);
                return <span key={label} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                  <span style={{ background: style.color, color: '#fff', borderRadius: '50%', width: 22, height: 22, display: 'grid', placeItems: 'center', fontWeight: 800 }}>{style.symbol}</span>
                  {label}
                </span>;
              })}
            </div>
          </div>}
        </div>
      </div>
    </div>
  );
}
