import { useAuth } from '../../context/AuthContext.jsx';
import { pieceImageUrl, resolvePieceSet } from '../../chess/pieceSets.jsx';
import { getPieceUnicode, isValidSquare, squareToPercent } from '../../utils/boardAnimations.js';
import '../../styles/boardAnimations.css';

export function BoardEffectOverlays({
  orientation = 'white',
  checkSquare = null,
  captured = null,
  promotion = null,
  illegalFlash = null,
  preferences,
}) {
  const { preferences: authPrefs } = useAuth();
  const activePrefs = preferences === undefined ? authPrefs : preferences;
  const pieceSet = resolvePieceSet(activePrefs?.piece_set ?? 'neo');

  const posStyle = (sq) => {
    const { left, top } = squareToPercent(sq, orientation);
    return { left: `${left}%`, top: `${top}%` };
  };

  return (
    <>
      {checkSquare && isValidSquare(checkSquare) && (
        <span
          aria-hidden="true"
          className="board-fx-square board-check-pulse"
          style={posStyle(checkSquare)}
        />
      )}

      {captured && isValidSquare(captured.square) && (
        <span
          key={`cap-${captured.key}`}
          aria-hidden="true"
          className="board-fx-square board-captured-ghost"
          style={posStyle(captured.square)}
        >
          {pieceSet ? (
            <img src={pieceImageUrl(pieceSet, captured.piece)} alt="" draggable={false} />
          ) : (
            <span className="board-captured-glyph">{getPieceUnicode(captured.piece)}</span>
          )}
        </span>
      )}

      {promotion && isValidSquare(promotion.square) && (
        <span
          key={`promo-${promotion.key}`}
          aria-hidden="true"
          className="board-fx-square board-promo-glow"
          style={posStyle(promotion.square)}
        />
      )}

      {illegalFlash && isValidSquare(illegalFlash.square) && (
        <span
          key={`ill-${illegalFlash.key}`}
          aria-hidden="true"
          className="board-fx-square board-illegal-flash"
          style={posStyle(illegalFlash.square)}
        />
      )}
    </>
  );
}
