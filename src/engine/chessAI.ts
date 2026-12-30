import { Chess, type Move } from 'chess.js';
import type { BotStrength, PieceType } from '../types/game';
import { PIECE_META } from './mathGenerator';

const PIECE_CENTIPAWNS: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-square tables from White's perspective (rank 8 at index 0 -> rank 1 at index 7)
const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 25, 25, 10, 5, 5],
  [0, 0, 0, 20, 20, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -20, -20, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 10, 15, 15, 10, 0, -30],
  [-30, 5, 15, 20, 20, 15, 5, -30],
  [-30, 0, 15, 20, 20, 15, 0, -30],
  [-30, 5, 10, 15, 15, 10, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 10, 10, 5, 0, -10],
  [-10, 5, 5, 10, 10, 5, 5, -10],
  [-10, 0, 10, 10, 10, 10, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 5, 0, 0, 0, 0, 5, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const ROOK_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [5, 10, 10, 10, 10, 10, 10, 5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 0, 5, 5, 0, 0, 0],
];

const QUEEN_PST = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 5, 5, 5, 0, -10],
  [-5, 0, 5, 5, 5, 5, 0, -5],
  [0, 0, 5, 5, 5, 5, 0, -5],
  [-10, 5, 5, 5, 5, 5, 0, -10],
  [-10, 0, 5, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const KING_PST = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 30, 10, 0, 0, 10, 30, 20],
];

const PST: Record<PieceType, number[][]> = {
  p: PAWN_PST,
  n: KNIGHT_PST,
  b: BISHOP_PST,
  r: ROOK_PST,
  q: QUEEN_PST,
  k: KING_PST,
};

function evaluateBoard(chess: Chess): number {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -99999 : 99999;
  }
  if (chess.isDraw()) {
    return 0;
  }

  let score = 0;
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (!cell) continue;
      const base = PIECE_CENTIPAWNS[cell.type];
      const tableRow = cell.color === 'w' ? r : 7 - r;
      const posBonus = PST[cell.type][tableRow][c];
      if (cell.color === 'w') {
        score += base + posBonus;
      } else {
        score -= base + posBonus;
      }
    }
  }
  return score;
}

function orderMoves(moves: Move[]): Move[] {
  return [...moves].sort((a, b) => {
    const scoreA =
      (a.captured ? PIECE_CENTIPAWNS[a.captured] * 10 - PIECE_CENTIPAWNS[a.piece] : 0) +
      (a.promotion ? 800 : 0);
    const scoreB =
      (b.captured ? PIECE_CENTIPAWNS[b.captured] * 10 - PIECE_CENTIPAWNS[b.piece] : 0) +
      (b.promotion ? 800 : 0);
    return scoreB - scoreA;
  });
}

function minimax(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizingWhite: boolean
): number {
  if (depth === 0 || chess.isGameOver()) {
    return evaluateBoard(chess);
  }

  const moves = orderMoves(chess.moves({ verbose: true }));
  if (maximizingWhite) {
    let best = -Infinity;
    for (const move of moves) {
      chess.move(move);
      const val = minimax(chess, depth - 1, alpha, beta, false);
      chess.undo();
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const move of moves) {
      chess.move(move);
      const val = minimax(chess, depth - 1, alpha, beta, true);
      chess.undo();
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function chooseBotMove(fen: string, strength: BotStrength): Move | null {
  const chess = new Chess(fen);
  const moves = orderMoves(chess.moves({ verbose: true }));
  if (moves.length === 0) return null;

  const maximizingWhite = chess.turn() === 'w';
  const depth =
    strength === 'iniciante' ? 1 : strength === 'intermediario' ? 2 : 3;

  const scored: { move: Move; score: number }[] = [];

  for (const move of moves) {
    chess.move(move);
    const baseScore = minimax(
      chess,
      depth - 1,
      -Infinity,
      Infinity,
      !maximizingWhite
    );
    chess.undo();

    // Small jitter for variety (larger on beginner)
    const jitter =
      strength === 'iniciante'
        ? (Math.random() - 0.5) * 140
        : strength === 'intermediario'
          ? (Math.random() - 0.5) * 35
          : (Math.random() - 0.5) * 8;

    scored.push({
      move,
      score: baseScore + jitter,
    });
  }

  scored.sort((a, b) =>
    maximizingWhite ? b.score - a.score : a.score - b.score
  );

  return scored[0].move;
}

/**
 * Simulates whether the bot solves its own math challenge.
 * Harder pieces slightly reduce accuracy; being in check boosts focus.
 */
export function simulateBotMathSolve(
  strength: BotStrength,
  piece: PieceType,
  inCheck: boolean,
  expectedAnswer: number
): { solved: boolean; botAnswer: number } {
  const baseAccuracy =
    strength === 'iniciante' ? 0.78 : strength === 'intermediario' ? 0.88 : 0.95;
  const tierPenalty = (PIECE_META[piece].tier - 1) * 0.035;
  const checkFocusBonus = inCheck ? 0.06 : 0;

  const prob = Math.min(0.98, Math.max(0.55, baseAccuracy - tierPenalty + checkFocusBonus));
  const solved = Math.random() < prob;

  if (solved) {
    return { solved: true, botAnswer: expectedAnswer };
  }

  // Generate a plausible wrong answer close to the real one
  const offsets = [-3, -2, -1, 1, 2, 3, -10, 10];
  const delta = offsets[Math.floor(Math.random() * offsets.length)];
  return { solved: false, botAnswer: expectedAnswer + delta };
}
