import { Chess } from 'chess.js';

export function isPromotionMove(fen, from, to) {
  if (!fen || !from || !to) return false;
  try {
    const chess = new Chess(fen);
    const piece = chess.get(from);
    if (!piece || piece.type !== 'p') return false;
    const targetRank = to[1];
    return (piece.color === 'w' && targetRank === '8') || (piece.color === 'b' && targetRank === '1');
  } catch {
    return false;
  }
}

export function validatePremove(fen, premove) {
  if (!fen || !premove?.from || !premove?.to) return null;
  try {
    const chess = new Chess(fen);
    const move = chess.move({
      from: premove.from,
      to: premove.to,
      promotion: premove.promotion || 'q',
    });
    return move ? { from: move.from, to: move.to, promotion: move.promotion } : null;
  } catch {
    return null;
  }
}
