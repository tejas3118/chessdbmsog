export const PIECE_SETS = [
  { key: 'cburnett', label: 'Cburnett', group: 'standard' },
  { key: 'merida', label: 'Merida', group: 'standard' },
  { key: 'chessnut', label: 'Chessnut', group: 'standard' },
  { key: 'rhosgfx', label: 'RhosGFX', group: 'standard' },
  { key: 'fantasy', label: 'Fantasy', group: 'illustrated' },
  { key: 'spatial', label: 'Spatial', group: 'illustrated' },
  { key: 'celtic', label: 'Celtic', group: 'illustrated' },
  { key: 'shapes', label: 'Shapes', group: 'illustrated' },
  { key: 'kiwen-suwi', label: 'Kiwen Suwi', group: 'illustrated' },
  { key: 'firi', label: 'Firi', group: 'illustrated' },
  { key: 'mpchess', label: 'MP Chess', group: 'illustrated' },
  { key: 'pirouetti', label: 'Pirouetti', group: 'illustrated' },
  { key: 'pixel', label: 'Pixel', group: 'illustrated' },
  { key: 'letter', label: 'Letter', group: 'illustrated' },
];

export const PIECE_CREDITS = [
  { sets: ['Cburnett'], author: 'Colin M. L. Burnett', license: 'GPLv2+', url: 'https://www.gnu.org/licenses/old-licenses/gpl-2.0.html' },
  { sets: ['Merida'], author: 'Armando Hernandez Marroquin', license: 'GPLv2+', url: 'https://www.gnu.org/licenses/old-licenses/gpl-2.0.html' },
  { sets: ['Chessnut'], author: 'Alexis Luengas', license: 'Apache 2.0', url: 'https://www.apache.org/licenses/LICENSE-2.0' },
  { sets: ['Fantasy', 'Spatial', 'Celtic'], author: 'Maurizio Monge', license: 'MIT', url: 'https://github.com/maurimo/chess-art/blob/main/LICENSE' },
  { sets: ['Shapes'], author: 'flugsio', license: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
  { sets: ['RhosGFX'], author: 'RhosGFX', license: 'CC0 1.0', url: 'https://creativecommons.org/publicdomain/zero/1.0/' },
  { sets: ['Kiwen Suwi'], author: 'neverRare', license: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  { sets: ['Firi'], author: 'James Faure', license: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  { sets: ['MP Chess'], author: 'Maxime Chupin', license: 'GPLv3+', url: 'https://www.gnu.org/licenses/gpl-3.0.html' },
  { sets: ['Pirouetti'], author: 'pirouetti', license: 'AGPLv3+', url: 'https://www.gnu.org/licenses/agpl-3.0.html' },
  { sets: ['Pixel'], author: 'therealqtpi', license: 'AGPLv3+', url: 'https://www.gnu.org/licenses/agpl-3.0.html' },
  { sets: ['Letter'], author: 'usolando', license: 'AGPLv3+', url: 'https://www.gnu.org/licenses/agpl-3.0.html' },
];

const LEGACY_KEYS = { neo: 'cburnett', classic: 'chessnut', merida: 'merida' };
const PIECES = ['wP', 'wN', 'wB', 'wR', 'wQ', 'wK', 'bP', 'bN', 'bB', 'bR', 'bQ', 'bK'];

export function resolvePieceSet(key) {
  const resolved = Object.hasOwn(LEGACY_KEYS, key) ? LEGACY_KEYS[key] : key;
  return PIECE_SETS.some((set) => set.key === resolved) ? resolved : null;
}

export function pieceImageUrl(set, piece) {
  return `${import.meta.env.BASE_URL}pieces/${set}/${piece}.svg`;
}

export function createCustomPieces(set, onMissing) {
  if (!set) return undefined;
  return Object.fromEntries(PIECES.map((piece) => [
    piece,
    ({ squareWidth }) => (
      <img
        src={pieceImageUrl(set, piece)}
        alt=""
        draggable={false}
        width={squareWidth}
        height={squareWidth}
        style={{ width: squareWidth, height: squareWidth, display: 'block', pointerEvents: 'none' }}
        onError={() => onMissing(set)}
      />
    ),
  ]));
}
