import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import {
  evaluateGameOver,
  getCapturedPieces,
  getCheckingAttackers,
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
} from './onlineRoom';
import { computeBoardMoods } from './pieceMoods';
// @ts-expect-error ESM server module
import { createGameServer } from '../../server.mjs';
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

  it('normalizes user-typed codes cleanly', () => {
    expect(normalizeRoomCode('  k7m-9p2  ')).toBe('K7M9P2');
  });

  it('connects host and guest via WebSocket server, relays messages, and blocks 3rd player', async () => {
    const { httpServer, wss } = createGameServer();

    await new Promise<void>((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => resolve());
    });

    const address = httpServer.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    const wsUrl = `ws://127.0.0.1:${port}/ws`;

    const connect = () =>
      new Promise<{ ws: WebSocket; next: () => Promise<Record<string, unknown>> }>(
        (resolve, reject) => {
          const ws = new WebSocket(wsUrl);
          const queue: Record<string, unknown>[] = [];
          const waiters: ((msg: Record<string, unknown>) => void)[] = [];

          ws.addEventListener('message', (event) => {
            const parsed = JSON.parse(String(event.data)) as Record<
              string,
              unknown
            >;
            const waiter = waiters.shift();
            if (waiter) {
              waiter(parsed);
            } else {
              queue.push(parsed);
            }
          });

          const next = () =>
            queue.length > 0
              ? Promise.resolve(queue.shift()!)
              : new Promise<Record<string, unknown>>((r) => waiters.push(r));

          ws.addEventListener('open', () => resolve({ ws, next }), { once: true });
          ws.addEventListener('error', (err) => reject(err), { once: true });
        }
      );

    const host = await connect();
    host.ws.send(JSON.stringify({ type: 'create_room', code: 'ABC234' }));
    expect(await host.next()).toEqual({ type: 'room_created', code: 'ABC234' });

    const guest = await connect();
    guest.ws.send(JSON.stringify({ type: 'join_room', code: 'ABC234' }));
    expect(await guest.next()).toEqual({ type: 'room_joined', code: 'ABC234' });
    expect(await host.next()).toEqual({ type: 'peer_connected' });
    expect(await guest.next()).toEqual({ type: 'peer_connected' });

    // Relay a move message from guest to host
    guest.ws.send(
      JSON.stringify({
        type: 'relay',
        payload: { type: 'hello', name: 'Maria' },
      })
    );
    expect(await host.next()).toEqual({
      type: 'relay',
      payload: { type: 'hello', name: 'Maria' },
    });

    // 3rd player should be rejected because room is full
    const intruder = await connect();
    intruder.ws.send(JSON.stringify({ type: 'join_room', code: 'ABC234' }));
    const intruderErr = await intruder.next();
    expect(intruderErr.type).toBe('room_error');
    expect(intruderErr.code).toBe('room_full');

    // Cleanup
    intruder.ws.close();
    guest.ws.close();
    host.ws.close();
    await new Promise<void>((resolve) =>
      wss.close(() => httpServer.close(() => resolve()))
    );
  });
});

describe('pieceMoods funny proximity reactions', () => {
  it('makes adjacent opposing pieces pull silly/angry faces looking at each other', () => {
    const chess = new Chess();
    chess.move('e4');
    chess.move('e5'); // e4 and e5 face each other vertically
    const moods = computeBoardMoods(chess, 'w', null);
    const e4Mood = moods.get('e4');
    const e5Mood = moods.get('e5');
    expect(e4Mood).toBeDefined();
    expect(e5Mood).toBeDefined();
    expect(['taunt', 'angry']).toContain(e4Mood!.mood);
    expect(['taunt', 'angry']).toContain(e5Mood!.mood);
    expect(e4Mood!.lookY).toBe(-1); // looking up at e5
    expect(e5Mood!.lookY).toBe(1); // looking down at e4
  });

  it('makes king panic when in check and failing piece go dizzy on miss', () => {
    const chess = new Chess();
    chess.move('f3');
    chess.move('e5');
    chess.move('a3');
    chess.move('Qh4+');
    const moods = computeBoardMoods(chess, 'w', {
      id: 1,
      type: 'miss',
      square: 'g2',
      piece: 'p',
      color: 'w',
    });
    expect(moods.get('e1')?.mood).toBe('scared');
    expect(moods.get('g2')?.mood).toBe('dizzy');
  });

  it('identifies the exact checking attackers on checkmate and detects stalemate', () => {
    // Scholar's mate: White Queen on f7 delivers checkmate to Black King on e8
    const mateChess = new Chess();
    mateChess.move('e4');
    mateChess.move('e5');
    mateChess.move('Qh5');
    mateChess.move('Nc6');
    mateChess.move('Bc4');
    mateChess.move('Nf6');
    mateChess.move('Qxf7#');
    const mateOver = evaluateGameOver(mateChess);
    expect(mateOver?.reason).toBe('checkmate');
    expect(mateOver?.attackers).toEqual([
      { square: 'f7', type: 'q', color: 'w' },
    ]);
    expect(getCheckingAttackers(mateChess, 'b')).toHaveLength(1);

    // Classic stalemate: Black King on a8, White Queen on b6, White King on c7 (Black to move)
    const staleChess = new Chess('k7/2K5/1Q6/8/8/8/8/8 b - - 0 1');
    const staleOver = evaluateGameOver(staleChess);
    expect(staleOver?.reason).toBe('stalemate');
    expect(staleOver?.stalematedColor).toBe('b');
  });
});
