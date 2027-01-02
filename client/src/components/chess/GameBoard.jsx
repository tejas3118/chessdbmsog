import { useEffect, useMemo, useRef, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import { useBoardStyleProps } from '../../hooks/useBoardStyleProps.js';
import { useBoardAnimations } from '../../hooks/useBoardAnimations.js';
import { useChessSounds } from '../../hooks/useChessSounds.js';
import { getIllegalMoveMessage, notifyIllegalMove } from '../../utils/illegalMove.js';
import { BoardEffectOverlays } from './BoardEffectOverlays.jsx';
import '../../styles/checkmate.css';

function KingSvg({ color }) {
  const isWhite = color === 'w';
  const fill = isWhite ? '#f8f6f0' : '#242220';
  const stroke = isWhite ? '#1b1917' : '#f3f1ed';
  return (
    <svg className="checkmate-king-svg" viewBox="0 0 45 45" aria-hidden="true">
      <g fill="none" fillRule="evenodd" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22.5 11.63V6M20 8h5" strokeLinejoin="miter" />
        <path
          d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"
          fill={fill}
          strokeLinecap="butt"
          strokeLinejoin="miter"
        />
        <path
          d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z"
          fill={fill}
        />
        <path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" stroke={isWhite ? '#1b1917' : '#d6d2ca'} />
      </g>
    </svg>
  );
}

const PROMO_PIECES = [
  { key: 'q', label: 'Queen', w: '♕', b: '♛' },
  { key: 'r', label: 'Rook', w: '♖', b: '♜' },
  { key: 'b', label: 'Bishop', w: '♗', b: '♝' },
  { key: 'n', label: 'Knight', w: '♘', b: '♞' },
];

export function GameBoard({
  fen,
  turn = 'w',
  variant = 'standard',
  orientation = 'white',
  lastMove = null,
  checkSquare = null,
  hintSquare = null,
  bestMove = null,
  reviewBadge = null,
  checkmateOverlay = null,
  readOnly = false,
  canPremove = false,
  premove = null,
  onPremove = null,
  onCancelPremove = null,
  preferences,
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

  const boardStyleProps = useBoardStyleProps(preferences);
  const {
    animationDuration,
    captured,
    promotion,
    illegalFlash,
    triggerIllegalShake,
  } = useBoardAnimations({ fen, containerRef: stageRef, preferences });
  const { playSound } = useChessSounds();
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
    if (checkmateOverlay?.square && /^[a-h][1-8]$/.test(checkmateOverlay.square)) {
      styles[checkmateOverlay.square] = {
        background:
          'radial-gradient(circle, rgba(224,90,71,0.95) 0%, rgba(190,48,32,0.65) 72%, rgba(120,24,18,0.45) 100%)',
        boxShadow: 'inset 0 0 0 3px rgba(255, 198, 186, 0.9)',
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
  }, [highlightLast, lastMove, checkSquare, checkmateOverlay?.square, hintSquare, premove, selectedSquare, showLegal, legalTargets]);

  const attemptMove = (from, to) => {
    if (from === to) {
      setSelectedSquare(null);
      return false;
    }
    if (canPremove && onPremove) {
      onPremove(from, to);
      setSelectedSquare(null);
      return true;
    }
    if (readOnly || !onMove) return false;

    const illegalMsg = getIllegalMoveMessage({
      fen,
      from,
      to,
      variant,
      checkSquare,
      getLegalTargets,
    });
    if (illegalMsg) {
      triggerIllegalShake(from);
      playSound('illegal');
      notifyIllegalMove(illegalMsg);
      setSelectedSquare(null);
      return false;
    }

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
        {...boardStyleProps}
        customSquareStyles={customSquareStyles}
        customArrows={bestMove && /^[a-h][1-8][a-h][1-8]/.test(bestMove) ? [[bestMove.slice(0, 2), bestMove.slice(2, 4), 'rgba(40, 190, 100, 0.85)']] : []}
        onPieceDrop={handlePieceDrop}
        onSquareClick={handleSquareClick}
        onSquareRightClick={() => {
          if (onCancelPremove) onCancelPremove();
          setSelectedSquare(null);
        }}
        animationDuration={animationDuration}
      />
      <BoardEffectOverlays
        orientation={orientation}
        checkSquare={checkSquare}
        captured={captured}
        promotion={promotion}
        illegalFlash={illegalFlash}
        preferences={preferences}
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

      {checkmateOverlay?.active && checkmateOverlay.square && /^[a-h][1-8]$/.test(checkmateOverlay.square) && (
        <>
          <div
            className="checkmate-king-overlay"
            aria-hidden="true"
            style={{
              left: `${(orientation === 'white' ? checkmateOverlay.square.charCodeAt(0) - 97 : 104 - checkmateOverlay.square.charCodeAt(0)) * 12.5}%`,
              top: `${(orientation === 'white' ? 8 - Number(checkmateOverlay.square[1]) : Number(checkmateOverlay.square[1]) - 1) * 12.5}%`,
            }}
          >
            <span className="checkmate-pulse-ring" />
            <KingSvg color={checkmateOverlay.color || 'b'} />
          </div>
          <div className="checkmate-banner-wrap" role="status" aria-live="assertive">
            <div className="checkmate-banner">
              <h2 className="checkmate-banner-title">Checkmate</h2>
              {checkmateOverlay.winnerName && (
                <p className="checkmate-banner-winner">{checkmateOverlay.winnerName} wins!</p>
              )}
              <p className="checkmate-banner-sub">Opening coach review...</p>
            </div>
          </div>
        </>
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
