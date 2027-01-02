import { describe, expect, it } from 'vitest';
import {
  initialPuzzleState,
  puzzleReducer,
  formatMoveUci,
} from '../src/utils/puzzleStateMachine.js';
import { evaluatePuzzleMove } from '../src/components/chess/PuzzleBoardRunner.jsx';

describe('puzzleStateMachine', () => {
  it('formats UCI moves with optional promotion suffix', () => {
    expect(formatMoveUci('e2', 'e4')).toBe('e2e4');
    expect(formatMoveUci('e7', 'e8', 'q')).toBe('e7e8q');
    expect(formatMoveUci('a7', 'a8', 'n')).toBe('a7a8n');
  });

  it('transitions playing -> awaiting -> correct -> playing (after opponent reply)', () => {
    const startFen = '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1';
    let state = puzzleReducer(initialPuzzleState, {
      type: 'LOAD_SUCCESS',
      puzzle: { id: 'p1', fen: startFen, sideToMove: 'w', rating: 1200 },
    });
    expect(state.status).toBe('playing');
    expect(state.fen).toBe(startFen);

    // Submitting move locks board in 'awaiting' WITHOUT mutating fen yet
    state = puzzleReducer(state, { type: 'SUBMIT_MOVE' });
    expect(state.status).toBe('awaiting');
    expect(state.fen).toBe(startFen);

    // Server says correct + not done
    const afterUserFen = '4R1k1/5ppp/8/8/8/8/5PPP/6K1 b - - 1 1';
    state = puzzleReducer(state, {
      type: 'MOVE_CORRECT_CONTINUE',
      fen: afterUserFen,
      lastMove: { from: 'e1', to: 'e8' },
    });
    expect(state.status).toBe('correct');
    expect(state.fen).toBe(afterUserFen);

    // Opponent reply arrives -> unlocks back to 'playing'
    const afterOppFen = '4R3/5ppk/8/8/8/8/5PPP/6K1 w - - 0 2';
    state = puzzleReducer(state, {
      type: 'OPPONENT_REPLY',
      fen: afterOppFen,
      lastMove: { from: 'g8', to: 'h7' },
    });
    expect(state.status).toBe('playing');
    expect(state.fen).toBe(afterOppFen);
  });

  it('transitions awaiting -> solved on final move and preserves final position + ratingBefore->ratingAfter', () => {
    let state = puzzleReducer(initialPuzzleState, {
      type: 'LOAD_SUCCESS',
      puzzle: { id: 'p1', fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1', sideToMove: 'w', rating: 1200 },
    });
    state = puzzleReducer(state, { type: 'SUBMIT_MOVE' });
    const finalFen = '4R1k1/5ppp/8/8/8/8/5PPP/6K1 b - - 1 1';
    state = puzzleReducer(state, {
      type: 'MOVE_SOLVED',
      fen: finalFen,
      lastMove: { from: 'e1', to: 'e8' },
      usedHint: false,
      ratingBefore: 1200,
      ratingAfter: 1212,
      ratingDelta: 12,
      themes: ['backRankMate'],
      solution: ['e1e8'],
      solutionSan: ['Re8#'],
    });
    expect(state.status).toBe('solved');
    expect(state.fen).toBe(finalFen);
    expect(state.ratingBefore).toBe(1200);
    expect(state.ratingAfter).toBe(1212);
    expect(state.ratingDelta).toBe(12);
    expect(state.themes).toEqual(['backRankMate']);
    expect(state.solutionSan).toEqual(['Re8#']);
  });

  it('transitions awaiting -> incorrect, keeps pre-move FEN (snaps back), and locks board', () => {
    const startFen = '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1';
    let state = puzzleReducer(initialPuzzleState, {
      type: 'LOAD_SUCCESS',
      puzzle: { id: 'p1', fen: startFen, sideToMove: 'w', rating: 1200 },
    });
    state = puzzleReducer(state, { type: 'SUBMIT_MOVE' });
    state = puzzleReducer(state, {
      type: 'MOVE_INCORRECT',
      ratingBefore: 1200,
      ratingAfter: 1188,
      ratingDelta: -12,
      themes: ['backRankMate'],
      solution: ['e1e8'],
      solutionSan: ['Re8#'],
    });
    expect(state.status).toBe('failed');
    expect(state.status !== 'playing').toBe(true); // board locked
    expect(state.fen).toBe(startFen); // snapped back
    expect(state.ratingBefore).toBe(1200);
    expect(state.ratingAfter).toBe(1188);
    expect(state.ratingDelta).toBe(-12);
  });

  it('recovers to playing with error banner on network/API failure', () => {
    const startFen = '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1';
    let state = puzzleReducer(initialPuzzleState, {
      type: 'LOAD_SUCCESS',
      puzzle: { id: 'p1', fen: startFen, sideToMove: 'w', rating: 1200 },
    });
    state = puzzleReducer(state, { type: 'SUBMIT_MOVE' });
    state = puzzleReducer(state, {
      type: 'MOVE_REQUEST_ERROR',
      error: 'Network error',
    });
    expect(state.status).toBe('playing');
    expect(state.fen).toBe(startFen);
    expect(state.error).toBe('Network error');
  });

  it('uses updated puzzle feedback messages across reducer transitions', () => {
    const startFen = '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1';
    let state = puzzleReducer(initialPuzzleState, {
      type: 'LOAD_SUCCESS',
      puzzle: { id: 'p1', fen: startFen, sideToMove: 'w', rating: 1200 },
    });
    state = puzzleReducer(state, { type: 'SUBMIT_MOVE' });
    state = puzzleReducer(state, {
      type: 'MOVE_CORRECT_CONTINUE',
      fen: '4R1k1/5ppp/8/8/8/8/5PPP/6K1 b - - 1 1',
      lastMove: { from: 'e1', to: 'e8' },
    });
    expect(state.feedback).toBe('Correct, keep going');

    state = puzzleReducer(state, {
      type: 'MOVE_SOLVED',
      fen: '4R1k1/5ppp/8/8/8/8/5PPP/6K1 b - - 1 1',
      lastMove: { from: 'e1', to: 'e8' },
    });
    expect(state.feedback).toBe('Correct! Puzzle solved');

    state = puzzleReducer(state, { type: 'MOVE_INCORRECT' });
    expect(state.feedback).toBe('Incorrect, try again');
  });
});

describe('evaluatePuzzleMove', () => {
  it('returns Incorrect, try again without revealing the answer on wrong move', () => {
    const fen = '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1';
    const res = evaluatePuzzleMove({
      fen,
      sourceSquare: 'e1',
      targetSquare: 'e2',
      moves: ['d7d6', 'e1e8'],
      moveIdx: 1,
    });
    expect(res.valid).toBe(true);
    expect(res.outcome).toBe('incorrect');
    expect(res.message).toBe('Incorrect, try again');
    expect(res.message).not.toContain('e8');
  });

  it('returns Correct, keep going on non-final correct move', () => {
    const fen = '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1';
    const res = evaluatePuzzleMove({
      fen,
      sourceSquare: 'e1',
      targetSquare: 'e2',
      moves: ['a7a6', 'e1e2', 'g8f8', 'e2e8'],
      moveIdx: 1,
    });
    expect(res.valid).toBe(true);
    expect(res.outcome).toBe('continue');
    expect(res.message).toBe('Correct, keep going');
    expect(res.nextIdx).toBe(2);
  });

  it('returns Correct! Puzzle solved on final move and for any alternate checkmate', () => {
    // Expected move Re8# (mate)
    const mateFen = '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1';
    const exact = evaluatePuzzleMove({
      fen: mateFen,
      sourceSquare: 'e1',
      targetSquare: 'e8',
      moves: ['a7a6', 'e1e8'],
      moveIdx: 1,
    });
    expect(exact.valid).toBe(true);
    expect(exact.outcome).toBe('solved');
    expect(exact.message).toBe('Correct! Puzzle solved');

    // Alternate checkmate move (Qd8# instead of expected Ra8#)
    const altMateFen = '6k1/5ppp/8/8/8/8/3Q1PPP/R5K1 w - - 0 1';
    const alt = evaluatePuzzleMove({
      fen: altMateFen,
      sourceSquare: 'd2',
      targetSquare: 'd8',
      moves: ['a7a6', 'a1a8'],
      moveIdx: 1,
    });
    expect(alt.valid).toBe(true);
    expect(alt.outcome).toBe('solved');
    expect(alt.message).toBe('Correct! Puzzle solved');
  });
});
