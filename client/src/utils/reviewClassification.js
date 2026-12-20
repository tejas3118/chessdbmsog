const classifications = {
  brilliant: { symbol: '!!', color: '#1b9c9b' },
  great: { symbol: '✦', color: '#4598c7' },
  tricky: { symbol: '‼', color: '#9568bb' },
  book: { symbol: '▤', color: '#8d7860' },
  best: { symbol: '★', color: '#438b35' },
  excellent: { symbol: '!', color: '#579c48' },
  good: { symbol: '✓', color: '#718e45' },
  inaccuracy: { symbol: '?!', color: '#a87916' },
  mistake: { symbol: '?', color: '#b76821' },
  miss: { symbol: '×', color: '#b64a61' },
  blunder: { symbol: '??', color: '#c13d35' },
};

export function classificationStyle(label) {
  return Object.hasOwn(classifications, label) ? classifications[label] : null;
}

export const classificationLabels = Object.keys(classifications);
