import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import {
  getCapturedPieces,
  passTurnInFen,
  tryPassTurn,
} from './chessEngine';
import {
  checkMathAnswer,
  generateMathProblem,
  getComplexity,
} from './mathGenerator';
import { chooseBotMove } from './chessAI';
import {
  generateRoomCode,
  normalizeRoomCode,
  roomCodeToPeerId,
} from './onlineRoom';
import type { DifficultyLevel, PieceType } from '../types/game';

describe('chessEngine pass-turn mechanics', () => {
  it('swaps turn, clears en passant square, and updates clocks accurately', () => {
    const chess = new Chess();
    chess.move('e4');
    chess.move('a6');
    chess.move('e5');
    chess.move('d5'); // creates genuine en passant square d6, white to move
    expect(chess.fen()).toContain(' w KQkq d6 0 3');

    const passedFen = passTurnInFen(chess.fen());
    expect(passedFen).toBe(
      'rnbqkbnr/1pp1pppp/p7/3pP3/8/8/PPPP1PPP/RNBQKBNR b KQkq - 1 3'
    );

    // Passing from Black to White should increment fullmove number
    const passedBack = passTurnInFen(passedFen);
    expect(passedBack).toBe(
      'rnbqkbnr/1pp1pppp/p7/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq - 2 4'
    );
  });

  it('passes turn on a normal position without error', () => {
    const chess = new Chess();
    const res = tryPassTurn(chess);
    expect(res.ok).toBe(true);
    expect(chess.turn()).toBe('b');
  });

  it('blocks passing turn when active player is in check', () => {
    // Fool's check: White king on e1 attacked by Black queen on h4
    const chess = new Chess();
    chess.move('f3');
    chess.move('e5');
    chess.move('a3');
    chess.move('Qh4+');
    expect(chess.inCheck()).toBe(true);

    const res = tryPassTurn(chess);
    expect(res).toEqual({ ok: false, reason: 'in_check' });
  });

  it('computes captured pieces and material difference', () => {
    const chess = new Chess();
    chess.move('e4');
    chess.move('d5');
    chess.move('exd5');
    const summary = getCapturedPieces(chess);
    expect(summary.capturedByWhite).toEqual(['p']);
    expect(summary.capturedByBlack).toEqual([]);
    expect(summary.materialDiff).toBe(1);
  });
});

describe('mathGenerator piece-scaled challenges', () => {
  it('scales complexity from Pawn up to Queen across difficulties', () => {
    expect(getComplexity('p', 'facil')).toBeLessThan(getComplexity('q', 'facil'));
    expect(getComplexity('p', 'facil')).toBeLessThan(getComplexity('p', 'dificil'));
    expect(getComplexity('q', 'dificil')).toBe(6);
  });

  it('always produces exact integer answers across all pieces and difficulties', () => {
    const pieces: PieceType[] = ['p', 'n', 'b', 'r', 'k', 'q'];
    const difficulties: DifficultyLevel[] = ['facil', 'medio', 'dificil'];

    for (const diff of difficulties) {
      for (const piece of pieces) {
        for (let i = 0; i < 20; i++) {
          const problem = generateMathProblem(piece, diff, 25);
          expect(Number.isInteger(problem.answer)).toBe(true);
          expect(problem.expression.length).toBeGreaterThan(2);
          expect(problem.timeLimitSec).toBeGreaterThanOrEqual(25);
          expect(checkMathAnswer(String(problem.answer), problem.answer)).toBe(
            true
          );
          expect(
            checkMathAnswer(String(problem.answer + 1), problem.answer)
          ).toBe(false);
        }
      }
    }
  });
});

describe('chessAI', () => {
  it('finds a legal opening move', () => {
    const chess = new Chess();
    const move = chooseBotMove(chess.fen(), 'intermediario');
    expect(move).not.toBeNull();
    expect(() => chess.move(move!)).not.toThrow();
  });

  it('finds mate in 1 immediately', () => {
    // White to move: Qh5 -> Qxf7# or similar; let's use classic scholar's mate setup
    const fen = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
    const move = chooseBotMove(fen, 'intermediario');
    expect(move).not.toBeNull();
    expect(move!.san).toBe('Qxf7#');
  });
});

describe('onlineRoom utilities', () => {
  it('generates clean 6-char uppercase room codes without ambiguous chars', () => {
    for (let i = 0; i < 20; i++) {
      const code = generateRoomCode();
      expect(code).toMatch(/^[A-Z2-9]{6}$/);
      expect(code).not.toMatch(/[01OIL]/);
    }
  });

  it('normalizes user-typed codes and namespaces peer IDs', () => {
    expect(normalizeRoomCode('  k7m-9p2  ')).toBe('K7M9P2');
    expect(roomCodeToPeerId('k7m9p2')).toBe('xm-xadrez-matematico-v1-K7M9P2');
  });
});
