export function formatMoveUci(from, to, promotion) {
  return `${from}${to}${promotion || ''}`;
}

export const initialPuzzleState = {
  status: 'loading', // loading | playing | awaiting | correct | solved | failed | error
  puzzle: null,
  fen: '',
  lastMove: null,
  hintSquare: null,
  feedback: '',
  error: '',
  themes: [],
  solution: [],
  solutionSan: [],
  ratingBefore: null,
  ratingAfter: null,
  ratingDelta: null,
};

export function puzzleReducer(state, action) {
  switch (action.type) {
    case 'LOAD_START':
      return {
        ...initialPuzzleState,
        status: 'loading',
      };

    case 'LOAD_SUCCESS':
      return {
        ...initialPuzzleState,
        status: 'playing',
        puzzle: action.puzzle,
        fen: action.puzzle.fen,
        lastMove: action.puzzle.lastMove || null,
        feedback: 'Your turn',
      };

    case 'LOAD_ERROR':
      return {
        ...state,
        status: 'error',
        error: action.error || 'Could not load puzzle.',
        feedback: action.error || 'Could not load puzzle.',
      };

    case 'SET_HINT':
      return {
        ...state,
        hintSquare: action.from,
      };

    case 'SUBMIT_MOVE':
      return {
        ...state,
        status: 'awaiting',
        hintSquare: null,
        error: '',
        feedback: 'Checking move...',
      };

    case 'MOVE_CORRECT_CONTINUE':
      return {
        ...state,
        status: 'correct',
        fen: action.fen,
        lastMove: action.lastMove,
        feedback: 'Correct, keep going',
        error: '',
      };

    case 'OPPONENT_REPLY':
      return {
        ...state,
        status: 'playing',
        fen: action.fen,
        lastMove: action.lastMove,
        feedback: 'Correct, keep going',
      };

    case 'MOVE_SOLVED':
      return {
        ...state,
        status: 'solved',
        fen: action.fen,
        lastMove: action.lastMove,
        feedback: action.usedHint
          ? 'Correct! Puzzle solved (Hint used — half rating credit)'
          : 'Correct! Puzzle solved',
        ratingBefore: action.ratingBefore ?? null,
        ratingAfter: action.ratingAfter ?? null,
        ratingDelta: action.ratingDelta ?? null,
        themes: action.themes || [],
        solution: action.solution || [],
        solutionSan: action.solutionSan || [],
        error: '',
      };

    case 'MOVE_INCORRECT':
      return {
        ...state,
        status: 'failed',
        feedback: 'Incorrect, try again',
        ratingBefore: action.ratingBefore ?? null,
        ratingAfter: action.ratingAfter ?? null,
        ratingDelta: action.ratingDelta ?? null,
        themes: action.themes || [],
        solution: action.solution || [],
        solutionSan: action.solutionSan || [],
        error: '',
      };

    case 'MOVE_REQUEST_ERROR':
      return {
        ...state,
        status: 'playing',
        error: action.error || 'Failed to submit move.',
        feedback: 'Your turn',
      };

    case 'RETRY_LOCAL':
      if (!state.puzzle) return state;
      return {
        ...state,
        status: 'playing',
        fen: state.puzzle.fen,
        lastMove: state.puzzle.lastMove || null,
        hintSquare: null,
        feedback: 'Your turn (practice retry)',
        error: '',
      };

    default:
      return state;
  }
}
