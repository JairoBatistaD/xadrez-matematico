import { Chess, type Square } from 'chess.js';
import type {
  CapturedSummary,
  CheckingAttacker,
  GameOverInfo,
  PieceType,
  PlayerColor,
} from '../types/game';

const STARTING_COUNTS: Record<Exclude<PieceType, 'k'>, number> = {
  q: 1,
  r: 2,
  b: 2,
  n: 2,
  p: 8,
};

export const PIECE_VALUES: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export function opponentColor(color: PlayerColor): PlayerColor {
  return color === 'w' ? 'b' : 'w';
}

export function colorNamePt(color: PlayerColor): string {
  return color === 'w' ? 'Brancas' : 'Pretas';
}

/**
 * Transforms a FEN string to pass the turn to the opponent:
 * - Swaps active color (w <-> b)
 * - Clears en passant square (it expires after a turn passes)
 * - Increments halfmove clock
 * - Increments fullmove number if Black passed to White
 */
export function passTurnInFen(fen: string): string {
  const parts = fen.trim().split(/\s+/);
  if (parts.length !== 6) {
    throw new Error(`FEN inválido: ${fen}`);
  }
  const [placement, activeColor, castling, , halfmoveStr, fullmoveStr] = parts;
  const nextColor = activeColor === 'w' ? 'b' : 'w';
  const nextHalfmove = Number.parseInt(halfmoveStr, 10) + 1;
  const nextFullmove =
    activeColor === 'b'
      ? Number.parseInt(fullmoveStr, 10) + 1
      : Number.parseInt(fullmoveStr, 10);

  return `${placement} ${nextColor} ${castling} - ${nextHalfmove} ${nextFullmove}`;
}

/**
 * Attempts to pass the turn on a Chess instance.
 * If the active player is currently in check, passing leaves their king undefended,
 * so the turn cannot legally continue and the opponent wins.
 */
export function tryPassTurn(
  chess: Chess
): { ok: true; newFen: string } | { ok: false; reason: 'in_check' } {
  if (chess.inCheck()) {
    return { ok: false, reason: 'in_check' };
  }
  const newFen = passTurnInFen(chess.fen());
  chess.load(newFen);
  return { ok: true, newFen };
}

/**
 * Returns the position key (first 4 FEN fields) used to track threefold repetition
 * even across passed turns (since chess.load resets internal history).
 */
export function getPositionKey(fen: string): string {
  return fen.trim().split(/\s+/).slice(0, 4).join(' ');
}

export function isPromotionMove(
  chess: Chess,
  from: Square,
  to: Square
): boolean {
  const piece = chess.get(from);
  if (!piece || piece.type !== 'p') return false;
  const targetRank = to[1];
  return (
    (piece.color === 'w' && targetRank === '8') ||
    (piece.color === 'b' && targetRank === '1')
  );
}

export function getLegalMovesForSquare(chess: Chess, square: Square) {
  return chess.moves({ square, verbose: true });
}

export function getKingSquare(chess: Chess, color: PlayerColor): Square | null {
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (cell && cell.type === 'k' && cell.color === color) {
        return cell.square;
      }
    }
  }
  return null;
}

/**
 * Finds the exact enemy piece(s) currently attacking the given king (supports double checks!).
 */
export function getCheckingAttackers(
  chess: Chess,
  kingColor: PlayerColor
): CheckingAttacker[] {
  const board = chess.board();
  let kr = -1;
  let kc = -1;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (cell && cell.type === 'k' && cell.color === kingColor) {
        kr = r;
        kc = c;
        break;
      }
    }
    if (kr !== -1) break;
  }
  if (kr === -1) return [];

  const enemy = opponentColor(kingColor);
  const attackers: CheckingAttacker[] = [];
  const inBounds = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;

  // 1. Enemy pawns attacking the king
  // White pawns move upward (decreasing row), so they attack from kr + 1;
  // Black pawns move downward (increasing row), so they attack from kr - 1.
  const pawnRow = enemy === 'w' ? kr + 1 : kr - 1;
  for (const dc of [-1, 1]) {
    const pc = kc + dc;
    if (inBounds(pawnRow, pc)) {
      const cell = board[pawnRow][pc];
      if (cell && cell.color === enemy && cell.type === 'p') {
        attackers.push({ square: cell.square, type: 'p', color: enemy });
      }
    }
  }

  // 2. Enemy knights
  const knightOffsets = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightOffsets) {
    const nr = kr + dr;
    const nc = kc + dc;
    if (inBounds(nr, nc)) {
      const cell = board[nr][nc];
      if (cell && cell.color === enemy && cell.type === 'n') {
        attackers.push({ square: cell.square, type: 'n', color: enemy });
      }
    }
  }

  // 3. Sliding orthogonal (Rook / Queen)
  const orthoDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of orthoDirs) {
    let nr = kr + dr;
    let nc = kc + dc;
    while (inBounds(nr, nc)) {
      const cell = board[nr][nc];
      if (cell) {
        if (cell.color === enemy && (cell.type === 'r' || cell.type === 'q')) {
          attackers.push({ square: cell.square, type: cell.type, color: enemy });
        }
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // 4. Sliding diagonal (Bishop / Queen)
  const diagDirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of diagDirs) {
    let nr = kr + dr;
    let nc = kc + dc;
    while (inBounds(nr, nc)) {
      const cell = board[nr][nc];
      if (cell) {
        if (cell.color === enemy && (cell.type === 'b' || cell.type === 'q')) {
          attackers.push({ square: cell.square, type: cell.type, color: enemy });
        }
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return attackers;
}

export function getCapturedPieces(chess: Chess): CapturedSummary {
  const present: Record<PlayerColor, Record<Exclude<PieceType, 'k'>, number>> = {
    w: { q: 0, r: 0, b: 0, n: 0, p: 0 },
    b: { q: 0, r: 0, b: 0, n: 0, p: 0 },
  };

  let whiteMaterial = 0;
  let blackMaterial = 0;

  for (const row of chess.board()) {
    for (const cell of row) {
      if (!cell || cell.type === 'k') continue;
      present[cell.color][cell.type]++;
      if (cell.color === 'w') {
        whiteMaterial += PIECE_VALUES[cell.type];
      } else {
        blackMaterial += PIECE_VALUES[cell.type];
      }
    }
  }

  const order: Exclude<PieceType, 'k'>[] = ['q', 'r', 'b', 'n', 'p'];
  const capturedByWhite: PieceType[] = [];
  const capturedByBlack: PieceType[] = [];

  for (const type of order) {
    const missingBlack = Math.max(0, STARTING_COUNTS[type] - present.b[type]);
    for (let i = 0; i < missingBlack; i++) capturedByWhite.push(type);

    const missingWhite = Math.max(0, STARTING_COUNTS[type] - present.w[type]);
    for (let i = 0; i < missingWhite; i++) capturedByBlack.push(type);
  }

  return {
    capturedByWhite,
    capturedByBlack,
    materialDiff: whiteMaterial - blackMaterial,
  };
}

export function evaluateGameOver(
  chess: Chess,
  positionCounts?: Map<string, number>
): GameOverInfo | null {
  if (chess.isCheckmate()) {
    const loser = chess.turn();
    const winner = opponentColor(loser);
    const attackers = getCheckingAttackers(chess, loser);
    return {
      winner,
      reason: 'checkmate',
      title: `Xeque-mate! ${colorNamePt(winner)} vencem`,
      description: `O Rei das ${colorNamePt(loser)} não tem escapatória.`,
      attackers,
      loserColor: loser,
    };
  }

  if (chess.isStalemate()) {
    const stalemated = chess.turn();
    return {
      winner: 'draw',
      reason: 'stalemate',
      title: 'Empate por Afogamento',
      description: `${colorNamePt(stalemated)} não possuem jogadas legais, mas não estão em xeque.`,
      stalematedColor: stalemated,
    };
  }

  if (chess.isInsufficientMaterial()) {
    return {
      winner: 'draw',
      reason: 'insufficient',
      title: 'Empate por Material Insuficiente',
      description: 'Nenhum dos lados possui peças suficientes para dar xeque-mate.',
    };
  }

  const key = getPositionKey(chess.fen());
  if (chess.isThreefoldRepetition() || (positionCounts && (positionCounts.get(key) ?? 0) >= 3)) {
    return {
      winner: 'draw',
      reason: 'threefold',
      title: 'Empate por Repetição',
      description: 'A mesma posição ocorreu três vezes na partida.',
    };
  }

  const halfmoveClock = Number.parseInt(chess.fen().split(/\s+/)[4], 10);
  if (halfmoveClock >= 100) {
    return {
      winner: 'draw',
      reason: 'fifty_move',
      title: 'Empate pela Regra dos 50 Lances',
      description: '50 jogadas completas se passaram sem captura ou movimento de peão.',
    };
  }

  return null;
}

export function createKingUndefendedGameOver(
  loser: PlayerColor,
  reason: 'miss' | 'timeout',
  attackers: CheckingAttacker[] = []
): GameOverInfo {
  const winner = opponentColor(loser);
  const actionText =
    reason === 'timeout' ? 'estourou o tempo da conta' : 'errou a conta matemática';
  return {
    winner,
    reason: 'king_undefended',
    title: `Xeque Fatal! ${colorNamePt(winner)} vencem`,
    description: `${colorNamePt(loser)} estavam em xeque, ${actionText} e deixaram o Rei indefeso.`,
    attackers,
    loserColor: loser,
  };
}
