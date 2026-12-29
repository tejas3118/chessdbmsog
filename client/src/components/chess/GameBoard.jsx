import { useEffect, useMemo, useRef, useState } from 'react';
import { Chessboard } from 'react-chessboard';

export const BOARD_THEMES = {
  green: { light: '#eeeed2', dark: '#769656', label: 'Green' },
  wood: { light: '#ecd4b4', dark: '#b58863', label: 'Wood' },
  tan: { light: '#edd6b0', dark: '#b88762', label: 'Tan' },
  ice_blue: { light: '#e8edf2', dark: '#7b9bb8', label: 'Ice Blue' },
  dark: { light: '#706e6a', dark: '#4b4946', label: 'Dark' },
  blue: { light: '#dee3e6', dark: '#8ca2ad', label: 'Blue' },
  pink: { light: '#f5dbe0', dark: '#c97b8b', label: 'Pink' },
  purple: { light: '#e8e0f5', dark: '#8b72be', label: 'Purple' },
};

const PROMO_PIECES = [
  { key: 'q', label: 'Queen', w: '♕', b: '♛' },
  { key: 'r', label: 'Rook', w: '♖', b: '♜' },
  { key: 'b', label: 'Bishop', w: '♗', b: '♝' },
  { key: 'n', label: 'Knight', w: '♘', b: '♞' },
];

export function GameBoard({
  fen,
  turn = 'w',
  orientation = 'white',
  lastMove = null,
  checkSquare = null,
  hintSquare = null,
  bestMove = null,
  reviewBadge = null,
  readOnly = false,
  canPremove = false,
  premove = null,
  onPremove = null,
  onCancelPremove = null,
  preferences = null,
  getLegalTargets,
  isPromotionMove,
  onMove,
  boardWidth = 480,
}) {
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [pendingPromo, setPendingPromo] = useState(null);
  const stageRef = useRef(null);
  const [measuredWidth, setMeasuredWidth] = useState(boardWidth);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const update = () => {
      const w = Math.floor(el.clientWidth);
      if (w > 0) setMeasuredWidth(w);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const theme = BOARD_THEMES[preferences?.board_theme] || BOARD_THEMES.green;
  const showCoords = (preferences?.coordinates ?? 'inside') !== 'none';
  const showLegal = preferences ? Boolean(preferences.show_legal_moves) : true;
  const highlightLast = preferences ? Boolean(preferences.highlight_last_move) : true;

  const legalTargets = useMemo(() => {
    if (!selectedSquare || readOnly || !getLegalTargets) return [];
    return getLegalTargets(selectedSquare);
  }, [selectedSquare, readOnly, getLegalTargets, fen]);

  const customSquareStyles = useMemo(() => {
    const styles = {};
    if (highlightLast && lastMove) {
      styles[lastMove.from] = { backgroundColor: 'rgba(255, 255, 51, 0.35)' };
      styles[lastMove.to] = { backgroundColor: 'rgba(255, 255, 51, 0.45)' };
    }
    if (checkSquare) {
      styles[checkSquare] = {
        background:
          'radial-gradient(circle, rgba(224,90,71,0.9) 0%, rgba(224,90,71,0.35) 70%, transparent 100%)',
      };
    }
    if (hintSquare) {
      styles[hintSquare] = {
        ...(styles[hintSquare] || {}),
        boxShadow: 'inset 0 0 0 4px rgba(255, 200, 50, 0.95)',
        backgroundColor: 'rgba(255, 200, 50, 0.3)',
      };
    }
    if (premove?.from && premove?.to) {
      styles[premove.from] = {
        ...(styles[premove.from] || {}),
        backgroundColor: 'rgba(220, 60, 60, 0.45)',
      };
      styles[premove.to] = {
        ...(styles[premove.to] || {}),
        backgroundColor: 'rgba(220, 60, 60, 0.55)',
      };
    }
    if (selectedSquare) {
      styles[selectedSquare] = {
        ...(styles[selectedSquare] || {}),
        boxShadow: 'inset 0 0 0 3px rgba(129, 182, 76, 0.9)',
      };
    }
    if (showLegal && selectedSquare) {
      for (const t of legalTargets) {
        styles[t.square] = {
          ...(styles[t.square] || {}),
          background: t.isCapture
            ? 'radial-gradient(circle, transparent 58%, rgba(0, 0, 0, 0.28) 60%)'
            : 'radial-gradient(circle, rgba(0, 0, 0, 0.24) 22%, transparent 25%)',
        };
      }
    }
    return styles;
  }, [highlightLast, lastMove, checkSquare, hintSquare, premove, selectedSquare, showLegal, legalTargets]);

  const attemptMove = (from, to) => {
    if (canPremove && onPremove) {
      onPremove(from, to);
      setSelectedSquare(null);
      return true;
    }
    if (readOnly || !onMove) return false;
    if (isPromotionMove && isPromotionMove(from, to)) {
      if (preferences?.auto_queen) {
        const ok = onMove(from, to, 'q');
        setSelectedSquare(null);
        return ok;
      }
      setPendingPromo({ from, to });
      setSelectedSquare(null);
      return false;
    }
    const ok = onMove(from, to);
    setSelectedSquare(null);
    return ok;
  };

  const handlePieceDrop = (sourceSquare, targetSquare) => {
    if ((readOnly && !canPremove) || sourceSquare === targetSquare) return false;
    return attemptMove(sourceSquare, targetSquare);
  };

  const handleSquareClick = (square) => {
    if (readOnly && !canPremove) return;
    if (canPremove) {
      if (selectedSquare) {
        if (selectedSquare === square) {
          setSelectedSquare(null);
          return;
        }
        attemptMove(selectedSquare, square);
        return;
      }
      setSelectedSquare(square);
      return;
    }
    if (selectedSquare) {
      if (selectedSquare === square) {
        setSelectedSquare(null);
        return;
      }
      const isTarget = legalTargets.some((t) => t.square === square);
      if (isTarget) {
        attemptMove(selectedSquare, square);
        return;
      }
    }
    const targets = getLegalTargets ? getLegalTargets(square) : [];
    setSelectedSquare(targets.length > 0 ? square : null);
  };

  const handlePromoPick = (piece) => {
    if (!pendingPromo) return;
    onMove(pendingPromo.from, pendingPromo.to, piece);
    setPendingPromo(null);
  };

  return (
    <div
      ref={stageRef}
      className="board-stage"
      style={{ position: 'relative' }}
    >
      <Chessboard
        id="chessdb-board"
        position={fen}
        boardOrientation={orientation}
        boardWidth={measuredWidth}
        arePiecesDraggable={!readOnly || canPremove}
        showBoardNotation={showCoords}
        customLightSquareStyle={{ backgroundColor: theme.light }}
        customDarkSquareStyle={{ backgroundColor: theme.dark }}
        customSquareStyles={customSquareStyles}
        customArrows={bestMove && /^[a-h][1-8][a-h][1-8]/.test(bestMove) ? [[bestMove.slice(0, 2), bestMove.slice(2, 4), 'rgba(40, 190, 100, 0.85)']] : []}
        onPieceDrop={handlePieceDrop}
        onSquareClick={handleSquareClick}
        onSquareRightClick={() => {
          if (onCancelPremove) onCancelPremove();
          setSelectedSquare(null);
        }}
        animationDuration={180}
      />
      {reviewBadge && /^[a-h][1-8]$/.test(reviewBadge.square) && (
        <span
          aria-label={reviewBadge.label}
          title={reviewBadge.label}
          style={{
            position: 'absolute',
            left: `${(orientation === 'white' ? reviewBadge.square.charCodeAt(0) - 97 : 104 - reviewBadge.square.charCodeAt(0)) * 12.5 + 11}%`,
            top: `${(orientation === 'white' ? 8 - Number(reviewBadge.square[1]) : Number(reviewBadge.square[1]) - 1) * 12.5}%`,
            transform: 'translate(-50%, -15%)', zIndex: 5, pointerEvents: 'none',
            width: 24, height: 24, borderRadius: '50%', background: reviewBadge.color,
            color: '#fff', border: '2px solid #fff', display: 'grid', placeItems: 'center',
            fontSize: 13, lineHeight: 1, fontWeight: 800, boxShadow: '0 1px 3px #0006',
          }}
        >{reviewBadge.symbol}</span>
      )}

      {pendingPromo && (
        <div
          role="dialog"
          aria-label="Choose promotion piece"
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(0,0,0,0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 20,
          }}
        >
          <div
            className="card"
            style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}
          >
            {PROMO_PIECES.map((p) => (
              <button
                key={p.key}
                type="button"
                className="btn btn-secondary"
                aria-label={`Promote to ${p.label}`}
                style={{ fontSize: '1.6rem', padding: '0.5rem 0.75rem' }}
                onClick={() => handlePromoPick(p.key)}
              >
                {turn === 'w' ? p.w : p.b}
              </button>
            ))}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setPendingPromo(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
