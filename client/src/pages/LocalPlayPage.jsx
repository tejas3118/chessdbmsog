import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GameBoard } from '../components/chess/GameBoard.jsx';
import { GameClock } from '../components/chess/GameClock.jsx';
import { GameOverModal } from '../components/chess/GameOverModal.jsx';
import { CheckmateReviewPanel } from '../components/chess/CheckmateReviewPanel.jsx';
import { MoveList } from '../components/chess/MoveList.jsx';
import { PlayerCard } from '../components/chess/PlayerCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useChessGame } from '../hooks/useChessGame.js';
import { useChessSounds } from '../hooks/useChessSounds.js';
import { useCheckmateSequence } from '../hooks/useCheckmateSequence.js';
import { usePostGameReview } from '../hooks/usePostGameReview.js';

const DEFAULT_START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const LOCAL_TIME_CONTROLS = [
  { id: 'none', label: 'No timer', baseMs: 0, incMs: 0 },
  { id: '1+0', label: '1 min', baseMs: 60_000, incMs: 0 },
  { id: '3+2', label: '3+2', baseMs: 180_000, incMs: 2_000 },
  { id: '5+0', label: '5 min', baseMs: 300_000, incMs: 0 },
  { id: '10+0', label: '10 min', baseMs: 600_000, incMs: 0 },
  { id: '15+10', label: '15+10', baseMs: 900_000, incMs: 10_000 },
];

export function LocalPlayPage() {
  const navigate = useNavigate();
  const { preferences } = useAuth();
  const game = useChessGame();
  const { playSound, playMoveSound } = useChessSounds();

  const [selectedTc, setSelectedTc] = useState(LOCAL_TIME_CONTROLS[4]); // 10 min default
  const [whiteTimeMs, setWhiteTimeMs] = useState(LOCAL_TIME_CONTROLS[4].baseMs);
  const [blackTimeMs, setBlackTimeMs] = useState(LOCAL_TIME_CONTROLS[4].baseMs);
  const [timeoutResult, setTimeoutResult] = useState(null);
  const [modalDismissed, setModalDismissed] = useState(false);

  const [fenInput, setFenInput] = useState('');
  const [fenError, setFenError] = useState('');
  const [copyMsg, setCopyMsg] = useState('');
  const [startFen, setStartFen] = useState(DEFAULT_START_FEN);

  const effectiveGameOver = timeoutResult || game.gameOver;
  const postGameReview = usePostGameReview({
    gameId: null,
    initialFen: startFen,
    moves: game.history,
    gameOver: effectiveGameOver,
    variant: 'standard',
    playerColor: game.orientation === 'black' ? 'b' : 'w',
    canSave: false,
    depth: 10,
  });

  const checkmate = useCheckmateSequence({
    gameOver: effectiveGameOver,
    fen: game.liveFen || game.fen,
    variant: 'standard',
  });
  const checkmateWinnerName = effectiveGameOver?.result === '1-0' ? 'White' : 'Black';
  const hasTimer = selectedTc.baseMs > 0;
  const clockRunning = hasTimer && game.history.length > 0 && !effectiveGameOver;

  useEffect(() => {
    if (!clockRunning) return undefined;
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      const delta = now - last;
      last = now;
      if (game.turn === 'w') {
        setWhiteTimeMs((prev) => {
          const next = Math.max(0, prev - delta);
          if (next === 0) {
            setTimeoutResult({ result: '0-1', reason: 'timeout' });
            playSound('end');
          }
          return next;
        });
      } else {
        setBlackTimeMs((prev) => {
          const next = Math.max(0, prev - delta);
          if (next === 0) {
            setTimeoutResult({ result: '1-0', reason: 'timeout' });
            playSound('end');
          }
          return next;
        });
      }
    }, 100);
    return () => clearInterval(id);
  }, [clockRunning, game.turn, playSound]);

  const handleMove = (from, to, promotion) => {
    if (effectiveGameOver || !game.isLiveView) return false;
    const moverColor = game.turn;
    const res = game.makeMove(from, to, promotion);
    if (!res.ok) return false;

    if (hasTimer && selectedTc.incMs > 0 && !res.snapshot.gameOver) {
      if (moverColor === 'w') {
        setWhiteTimeMs((t) => t + selectedTc.incMs);
      } else {
        setBlackTimeMs((t) => t + selectedTc.incMs);
      }
    }

    playMoveSound(res.move, { gameOver: Boolean(res.snapshot.gameOver) });
    if (res.snapshot.gameOver) setModalDismissed(false);
    return true;
  };

  const handleNewGame = (nextTc) => {
    playSound('start');
    const tc = nextTc && Number.isFinite(Number(nextTc.baseMs)) ? nextTc : selectedTc;
    const base = Number(tc.baseMs) || LOCAL_TIME_CONTROLS[4].baseMs;
    game.reset();
    setStartFen(DEFAULT_START_FEN);
    setWhiteTimeMs(base);
    setBlackTimeMs(base);
    setTimeoutResult(null);
    setModalDismissed(false);
    setFenError('');
  };

  const handleLoadFen = (e) => {
    e.preventDefault();
    setFenError('');
    const res = game.loadFen(fenInput.trim());
    if (!res.ok) {
      setFenError(res.error || 'Invalid FEN string.');
      return;
    }
    setTimeoutResult(null);
    setStartFen(fenInput.trim());
    setModalDismissed(false);
  };

  const handleCopyPgn = async () => {
    try {
      await navigator.clipboard.writeText(game.pgn || '');
      setCopyMsg('PGN copied!');
      setTimeout(() => setCopyMsg(''), 2000);
    } catch {
      setCopyMsg('Copy failed');
    }
  };

  const handleDownloadPgn = () => {
    const blob = new Blob([game.pgn || ''], { type: 'application/x-chess-pgn' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'chessdb-local-game.pgn';
    a.click();
    URL.revokeObjectURL(url);
  };

  const topColor = game.orientation === 'white' ? 'b' : 'w';
  const bottomColor = game.orientation === 'white' ? 'w' : 'b';

  const renderBar = (color) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
      <div style={{ flex: 1 }}>
        <PlayerCard
          name={color === 'w' ? 'White (Local)' : 'Black (Local)'}
          color={color}
          captured={color === 'w' ? game.capturedByWhite : game.capturedByBlack}
          materialAdvantage={
            color === 'w'
              ? Math.max(0, game.materialDiffWhite)
              : Math.max(0, -game.materialDiffWhite)
          }
          isTurn={!effectiveGameOver && game.turn === color}
        />
      </div>
      {hasTimer && (
        <GameClock
          timeMs={color === 'w' ? whiteTimeMs : blackTimeMs}
          active={clockRunning && game.turn === color}
          label={color === 'w' ? 'White clock' : 'Black clock'}
        />
      )}
    </div>
  );

  return (
    <div className="grid" style={{ gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h1 style={{ margin: 0 }}>Local Two-Player Board</h1>
        {!game.isLiveView && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => game.jumpToPly(game.history.length)}
          >
            Jump to Live Move
          </button>
        )}
      </div>

      <div className="board-layout">
        <div className="grid" style={{ gap: '0.65rem' }}>
          {renderBar(topColor)}
          <GameBoard
            fen={game.fen}
            turn={game.turn}
            orientation={game.orientation}
            lastMove={game.lastMove}
            checkSquare={game.checkSquare}
            checkmateOverlay={{
              active: checkmate.isAnimating,
              square: checkmate.matedKingSquare,
              color: checkmate.matedColor,
              winnerName: checkmateWinnerName,
            }}
            readOnly={Boolean(effectiveGameOver) || !game.isLiveView}
            preferences={preferences}
            getLegalTargets={game.getLegalTargets}
            isPromotionMove={game.isPromotionMove}
            onMove={handleMove}
          />
          {renderBar(bottomColor)}
        </div>

        <div className="grid" style={{ gap: '1rem' }}>
          <MoveList
            history={game.history}
            viewPly={game.viewPly}
            onSelectPly={game.jumpToPly}
          />

          <div className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <label htmlFor="local-tc" style={{ margin: 0 }}>Timer:</label>
            <select
              id="local-tc"
              name="localTimeControl"
              value={selectedTc.id}
              onChange={(e) => {
                const next = LOCAL_TIME_CONTROLS.find((t) => t.id === e.target.value) || LOCAL_TIME_CONTROLS[0];
                setSelectedTc(next);
                handleNewGame(next);
              }}
            >
              {LOCAL_TIME_CONTROLS.map((tc) => (
                <option key={tc.id} value={tc.id}>
                  {tc.label}
                </option>
              ))}
            </select>
            <button type="button" className="btn btn-secondary" onClick={game.flip}>
              Flip Board
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={game.undo}
              disabled={game.history.length === 0 || Boolean(timeoutResult)}
            >
              Undo
            </button>
            <button type="button" className="btn btn-primary" onClick={handleNewGame}>
              New Game
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleCopyPgn}>
              {copyMsg || 'Copy PGN'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleDownloadPgn}>
              Download PGN
            </button>
          </div>

          <form className="card" onSubmit={handleLoadFen}>
            <div className="form-group" style={{ marginBottom: '0.5rem' }}>
              <label htmlFor="fen-input">Load FEN</label>
              <input
                id="fen-input"
                type="text"
                value={fenInput}
                onChange={(e) => setFenInput(e.target.value)}
                placeholder="Paste FEN string..."
              />
              {fenError && <span className="field-error">{fenError}</span>}
            </div>
            <button type="submit" className="btn btn-secondary">
              Load Position
            </button>
          </form>
        </div>
      </div>

      {checkmate.showReview && (
        <CheckmateReviewPanel
          result={effectiveGameOver?.result}
          userColor={null}
          winnerName={checkmateWinnerName}
          accuracies={postGameReview.accuracies}
          countsBySide={postGameReview.countsBySide}
          analyzing={postGameReview.analyzing}
          progress={postGameReview.progress}
          total={postGameReview.total}
          analysisError={postGameReview.error}
          onRetry={postGameReview.retry}
          onNewGame={handleNewGame}
          onRematch={handleNewGame}
          rematchLabel="Rematch"
          onReview={() =>
            navigate('/game/local/review', {
              state: {
                review: postGameReview.review || null,
                game: {
                  id: 'Local',
                  initial_fen: startFen,
                  moves: game.history.map((m) => ({ ...m, fen_after: m.fen_after || m.fen })),
                  white_user_id: null,
                  black_user_id: null,
                },
              },
            })
          }
          onClose={checkmate.dismissReview}
        />
      )}

      {!checkmate.isCheckmate && !modalDismissed && (
        <GameOverModal
          gameOver={effectiveGameOver}
          counts={postGameReview.counts}
          partialCounts={postGameReview.partialCounts}
          analyzing={postGameReview.analyzing}
          progress={postGameReview.progress}
          total={postGameReview.total}
          analysisError={postGameReview.error}
          onNewGame={handleNewGame}
          onClose={() => setModalDismissed(true)}
        />
      )}
    </div>
  );
}
