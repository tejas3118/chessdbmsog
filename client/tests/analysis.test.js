import { describe, expect, it } from 'vitest';
import { normalizeScoreForWhite, parseUciLine } from '../src/engine/parseInfo.js';
import {
  evalBarWhitePercent,
  formatScore,
  getPositionStatus,
  parsePgnOrFen,
  shouldApplyEngineResult,
} from '../src/utils/analysisHelpers.js';

describe('Phase 13a: parseInfo & UCI score normalization', () => {
  it('parses info lines with cp, mate, negative mate, multipv, and ignores lines without pv', () => {
    const cpLine = parseUciLine(
      'info depth 14 seldepth 20 multipv 1 score cp 34 nodes 12000 nps 500000 pv e2e4 e7e5 g1f3'
    );
    expect(cpLine).toEqual({
      type: 'info',
      multipv: 1,
      depth: 14,
      scoreCp: 34,
      mate: null,
      pv: ['e2e4', 'e7e5', 'g1f3'],
    });

    const mateLine = parseUciLine(
      'info depth 12 multipv 2 score mate 1 pv e1e8'
    );
    expect(mateLine).toEqual({
      type: 'info',
      multipv: 2,
      depth: 12,
      scoreCp: null,
      mate: 1,
      pv: ['e1e8'],
    });

    const negMate = parseUciLine(
      'info depth 10 multipv 3 score mate -2 pv g8h8 e1e8'
    );
    expect(negMate).toEqual({
      type: 'info',
      multipv: 3,
      depth: 10,
      scoreCp: null,
      mate: -2,
      pv: ['g8h8', 'e1e8'],
    });

    expect(parseUciLine('info depth 14 currmove e2e4 currmovenumber 1')).toBeNull();
    expect(parseUciLine('bestmove e2e4 ponder e7e5')).toEqual({
      type: 'bestmove',
      bestmove: 'e2e4',
    });
  });

  it('normalizes scores to White perspective when Black is to move', () => {
    const cpInfo = { type: 'info', multipv: 1, depth: 12, scoreCp: 125, mate: null, pv: ['e7e5'] };
    expect(normalizeScoreForWhite(cpInfo, 'w').scoreCp).toBe(125);
    expect(normalizeScoreForWhite(cpInfo, 'b').scoreCp).toBe(-125);

    const mateInfo = { type: 'info', multipv: 1, depth: 10, scoreCp: null, mate: 2, pv: ['d8h4'] };
    expect(normalizeScoreForWhite(mateInfo, 'b').mate).toBe(-2);
  });
});

describe('Phase 13a: PGN / FEN loader validation', () => {
  it('rejects empty and invalid PGN/FEN inputs', () => {
    expect(parsePgnOrFen('').ok).toBe(false);
    expect(parsePgnOrFen('invalid-pgn-xyz').ok).toBe(false);
    expect(parsePgnOrFen('8/8/8/8/8/8/8 w - - 0 1').ok).toBe(false); // only 7 ranks
  });

  it('accepts valid FEN and valid PGN', () => {
    const fenRes = parsePgnOrFen('6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1');
    expect(fenRes.ok).toBe(true);
    expect(fenRes.kind).toBe('fen');

    const pgnRes = parsePgnOrFen('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6');
    expect(pgnRes.ok).toBe(true);
    expect(pgnRes.kind).toBe('pgn');
    expect(pgnRes.moves).toHaveLength(6);
    expect(pgnRes.moves[0].san).toBe('e4');
  });
});

describe('Phase 13a bug fixes: formatScore, finished positions, stale results', () => {
  it('formatScore formats cp, negative cp, M1, -M3, and zero', () => {
    expect(formatScore({ scoreCp: 34, mate: null })).toBe('+0.3');
    expect(formatScore({ scoreCp: -120, mate: null })).toBe('-1.2');
    expect(formatScore({ scoreCp: 0, mate: null })).toBe('0.0');
    expect(formatScore({ scoreCp: null, mate: 1 })).toBe('M1');
    expect(formatScore({ scoreCp: null, mate: -3 })).toBe('-M3');
    expect(evalBarWhitePercent({ scoreCp: null, mate: 1 })).toBe(100);
    expect(evalBarWhitePercent({ scoreCp: null, mate: -3 })).toBe(0);
  });

  it('detects checkmate FEN with full bar and no engine call needed', () => {
    // After 6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1 -> Re8#
    const status = getPositionStatus('4R1k1/5ppp/8/8/8/8/5PPP/6K1 b - - 1 1');
    expect(status.isGameOver).toBe(true);
    expect(status.kind).toBe('checkmate');
    expect(status.label).toBe('Checkmate, 1-0');
    expect(status.whitePercent).toBe(100);
  });

  it('detects stalemate FEN as Draw, 0.0 at 50%', () => {
    const status = getPositionStatus('7k/5K2/6Q1/8/8/8/8/8 b - - 0 1');
    expect(status.isGameOver).toBe(true);
    expect(status.kind).toBe('draw');
    expect(status.label).toBe('Draw, 0.0');
    expect(status.whitePercent).toBe(50);
  });

  it('ignores stale engine results from a previous requestId or FEN', () => {
    expect(shouldApplyEngineResult(1, 'fenA', 2, 'fenB')).toBe(false);
    expect(shouldApplyEngineResult(2, 'fenA', 2, 'fenB')).toBe(false);
    expect(shouldApplyEngineResult(2, 'fenB', 2, 'fenB')).toBe(true);
  });
});
