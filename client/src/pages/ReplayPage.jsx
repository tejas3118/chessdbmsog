import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import { apiFetch } from '../api/client.js';
import { GameBoard } from '../components/chess/GameBoard.jsx';
import { MoveList } from '../components/chess/MoveList.jsx';
import { PlayerCard } from '../components/chess/PlayerCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { ReportButton } from '../components/ReportButton.jsx';
import { computeCapturedAndMaterial, findCheckSquare } from '../hooks/useChessGame.js';
import { chess960View } from '../chess/chess960View.js';

export function ReplayPage() {
  const { id } = useParams();
  const { user, preferences } = useAuth();
  const [game, setGame] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewPly, setViewPly] = useState(0);
  const [orientation, setOrientation] = useState('white');
  const [autoplay, setAutoplay] = useState(false);
  const [copyMsg, setCopyMsg] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    apiFetch(`/api/games/${id}`)
      .then((data) => {
        setGame(data.game);
        setViewPly((data.game?.moves || []).length);
      })
      .catch((err) => setError(err.message || 'Could not load game replay.'))
      .finally(() => setLoading(false));
  }, [id]);

  const moves = useMemo(
    () =>
      (game?.moves || []).map((m) => ({
        ply: m.ply,
        san: m.san,
        uci: m.uci,
        checkCounts: m.check_counts,
      })),
    [game]
  );

  useEffect(() => {
    if (!autoplay) return undefined;
    if (viewPly >= moves.length) {
      setAutoplay(false);
      return undefined;
    }
    const timer = setInterval(() => {
      setViewPly((p) => {
        if (p >= moves.length) {
          setAutoplay(false);
          return p;
        }
        return p + 1;
      });
    }, 800);
    return () => clearInterval(timer);
  }, [autoplay, viewPly, moves.length]);

  const derived = useMemo(() => {
    if (game?.variant === 'chess960') return chess960View(game.initial_fen, moves, viewPly);
    const chess = game?.initial_fen ? new Chess(game.initial_fen) : new Chess();
    const verboseHistory = [];
    let lastMove = null;
    for (let i = 0; i < moves.length && i < viewPly; i++) {
      try {
        const m = chess.move(moves[i].san);
        verboseHistory.push(m);
        lastMove = { from: m.from, to: m.to };
      } catch {
        break;
      }
    }
    const material = computeCapturedAndMaterial(verboseHistory);
    return {
      fen: chess.fen(),
      turn: chess.turn(),
      lastMove,
      checkSquare: findCheckSquare(chess),
      ...material,
    };
  }, [game, moves, viewPly]);

  if (loading) return <div className="card">Loading replay...</div>;

  if (error || !game) {
    return (
      <div className="card">
        <h1 style={{ marginTop: 0 }}>Replay Unavailable</h1>
        <p className="alert alert-error">{error || 'Game not found.'}</p>
        <Link to="/games/archive" className="btn btn-secondary">
          Back to Archive
        </Link>
        {game.status === 'finished' && (!game.variant || game.variant === 'standard') && <Link to={`/game/${game.id}/review`} className="btn btn-primary">Review</Link>}
        {user && game.status === 'finished' && [game.white_username, game.black_username]
          .filter(name => name && name !== user.username)
          .map(name => <ReportButton key={name} username={name} gameId={game.id} />)}
      </div>
    );
  }

  const handleDownloadPgn = () => {
    const blob = new Blob([game.pgn || ''], { type: 'application/x-chess-pgn' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chessdb-game-${game.id}.pgn`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyFen = async () => {
    try {
      await navigator.clipboard.writeText(derived.fen);
      setCopyMsg('FEN copied!');
      setTimeout(() => setCopyMsg(''), 2000);
    } catch {
      setCopyMsg('Copy failed');
    }
  };

  const whiteName = game.white_username || 'Bot';
  const blackName = game.black_username || 'Bot';
  const topColor = orientation === 'white' ? 'b' : 'w';
  const bottomColor = orientation === 'white' ? 'w' : 'b';

  const renderPlayer = (color) => (
    <PlayerCard
      name={color === 'w' ? whiteName : blackName}
      color={color}
      checks={game.variant === 'three_check' ? (moves[viewPly - 1]?.checkCounts?.[color] ?? 0) : null}
      captured={color === 'w' ? derived.capturedByWhite : derived.capturedByBlack}
      materialAdvantage={
        color === 'w'
          ? Math.max(0, derived.materialDiffWhite)
          : Math.max(0, -derived.materialDiffWhite)
      }
      isTurn={derived.turn === color}
    />
  );

  return (
    <div className="grid" style={{ gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h1 style={{ margin: 0 }}>
          Game #{game.id} Replay ({game.result || 'aborted'} · {game.termination})
        </h1>
        <Link to="/games/archive" className="btn btn-secondary">
          Back to Archive
        </Link>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(280px, 480px) minmax(260px, 1fr)',
          gap: '1.25rem',
          alignItems: 'start',
        }}
      >
        <div className="grid" style={{ gap: '0.65rem' }}>
          {renderPlayer(topColor)}
          <GameBoard
            fen={derived.fen}
            turn={derived.turn}
            orientation={orientation}
            lastMove={derived.lastMove}
            checkSquare={derived.checkSquare}
            readOnly
            preferences={preferences}
          />
          {renderPlayer(bottomColor)}
        </div>

        <div className="grid" style={{ gap: '1rem' }}>
          <MoveList history={moves} viewPly={viewPly} onSelectPly={(p) => { setAutoplay(false); setViewPly(p); }} />

          <div className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (!autoplay && viewPly >= moves.length) setViewPly(0);
                setAutoplay((a) => !a);
              }}
            >
              {autoplay ? 'Pause' : 'Autoplay'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}
            >
              Flip
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleDownloadPgn}>
              Download PGN
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleCopyFen}>
              {copyMsg || 'Copy FEN'}
            </button>
            {(!game.variant || game.variant === 'standard') && <>
            <Link to={`/game/${game.id}/review`} className="btn btn-secondary">
              Review
            </Link>
            <Link to={`/analysis?gameId=${game.id}`} className="btn btn-secondary">
              Analyze
            </Link>
            </>}
          </div>
        </div>
      </div>
    </div>
  );
}
