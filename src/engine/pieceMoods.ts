import type { Chess, Square } from 'chess.js';
import type { PieceType, PlayerColor } from '../types/game';
import { PIECE_VALUES } from './chessEngine';

export type PieceMoodType =
  | 'normal'
  | 'taunt'
  | 'angry'
  | 'scared'
  | 'dizzy'
  | 'cool';

export interface PieceMoodState {
  mood: PieceMoodType;
  lookX: -1 | 0 | 1;
  lookY: -1 | 0 | 1;
  bubble?: string;
}

export interface FunnyEvent {
  id: number;
  type: 'capture' | 'move_ok' | 'miss' | 'timeout' | 'check';
  square: Square;
  piece: PieceType;
  color: PlayerColor;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

const TAUNT_QUIPS = [
  'Bleh! 😜',
  'Encara?',
  'Nem vem!',
  'Faz a conta aí!',
  'Tô de olho 👀',
  'Sai pra lá!',
];

const SCARED_QUIPS = [
  'Socorro! 😱',
  'Erra a conta, pfvr!',
  'Calma lá!',
  'Ai meu Deus!',
  'Tô frito! 💦',
];

const CHECK_QUIPS = ['ME AJUDA! 👑', 'RESOLVE LOGO!', 'TÔ EM XEQUE! 😱'];

const MISS_QUIPS = [
  'Buguei! 😵',
  'Deu tela azul!',
  'Cadê a calculadora?',
  '2+2=5?! 🤡',
  'Passou a vez!',
];

const COOL_QUIPS = ['Einstein! 😎', 'Fácil demais!', 'Toma! 💥', 'Gênio! ✨'];

function hashPick(items: string[], seed: number): string {
  return items[Math.abs(seed) % items.length];
}

function squareToCoords(sq: Square): { col: number; row: number } {
  const col = FILES.indexOf(sq[0] as (typeof FILES)[number]);
  const row = 8 - Number.parseInt(sq[1], 10); // row 0 = rank 8, row 7 = rank 1
  return { col, row };
}

function clampDir(delta: number): -1 | 0 | 1 {
  if (delta > 0) return 1;
  if (delta < 0) return -1;
  return 0;
}

/**
 * Computes hilarious, context-aware facial expressions, eye gaze directions,
 * and comic speech bubbles for every piece currently on the board.
 */
export function computeBoardMoods(
  chess: Chess,
  orientation: PlayerColor,
  funnyEvent: FunnyEvent | null
): Map<Square, PieceMoodState> {
  const moods = new Map<Square, PieceMoodState>();
  const board = chess.board();
  const inCheck = chess.inCheck();
  const turn = chess.turn();

  // Map visual look direction taking board flip into account
  const visualDir = (dCol: number, dRow: number): { lookX: -1 | 0 | 1; lookY: -1 | 0 | 1 } => {
    const mult = orientation === 'w' ? 1 : -1;
    return {
      lookX: clampDir(dCol * mult),
      lookY: clampDir(dRow * mult),
    };
  };

  // Track which square gets an automatic proximity speech bubble (max 1 extra so board stays clean)
  let proximityBubbleAssigned = false;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (!cell) continue;

      const sq = cell.square;
      const enemyColor: PlayerColor = cell.color === 'w' ? 'b' : 'w';

      // 1. Check if this square is the target of a recent funny event (highest priority!)
      if (funnyEvent && funnyEvent.square === sq) {
        if (funnyEvent.type === 'miss' || funnyEvent.type === 'timeout') {
          moods.set(sq, {
            mood: 'dizzy',
            lookX: 0,
            lookY: 0,
            bubble:
              funnyEvent.type === 'timeout'
                ? 'Acabou o tempo! ⏰'
                : hashPick(MISS_QUIPS, funnyEvent.id + r * 7 + c),
          });
          continue;
        }
        if (funnyEvent.type === 'capture' || funnyEvent.type === 'move_ok') {
          moods.set(sq, {
            mood: 'cool',
            lookX: 0,
            lookY: 0,
            bubble:
              funnyEvent.type === 'capture'
                ? hashPick(COOL_QUIPS, funnyEvent.id + c)
                : undefined,
          });
          continue;
        }
      }

      // 2. King in check panics!
      if (cell.type === 'k' && inCheck && cell.color === turn) {
        moods.set(sq, {
          mood: 'scared',
          lookX: 0,
          lookY: -1,
          bubble: hashPick(CHECK_QUIPS, chess.moveNumber() + r),
        });
        continue;
      }

      // 3. Find adjacent enemy pieces (distance 1 in any of 8 directions!)
      let nearestEnemy: { r: number; c: number; type: PieceType } | null = null;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
          const neighbor = board[nr][nc];
          if (neighbor && neighbor.color === enemyColor) {
            nearestEnemy = { r: nr, c: nc, type: neighbor.type };
            break;
          }
        }
        if (nearestEnemy) break;
      }

      // 4. Check if this piece is directly under attack by an enemy
      const isAttacked = chess.isAttacked(sq, enemyColor);
      const isDefended = chess.isAttacked(sq, cell.color);

      if (nearestEnemy) {
        const { lookX, lookY } = visualDir(nearestEnemy.c - c, nearestEnemy.r - r);
        const myVal = PIECE_VALUES[cell.type];
        const enemyVal = PIECE_VALUES[nearestEnemy.type];

        // If attacked & higher value or undefended -> scared face looking right at the threat!
        if (isAttacked && (!isDefended || myVal > enemyVal)) {
          const showBubble = !proximityBubbleAssigned && !funnyEvent;
          if (showBubble) proximityBubbleAssigned = true;
          moods.set(sq, {
            mood: 'scared',
            lookX,
            lookY,
            bubble: showBubble
              ? hashPick(SCARED_QUIPS, chess.moveNumber() + r * 3 + c)
              : undefined,
          });
          continue;
        }

        // Checkerboard parity guarantees two orthogonally facing rivals pull
        // contrasting faces (one sticks out its tongue 😜, the other glares 😠)!
        const isTaunting = (r + c) % 2 === 0;
        const showBubble =
          isTaunting &&
          !proximityBubbleAssigned &&
          !funnyEvent &&
          chess.moveNumber() >= 2;
        if (showBubble) proximityBubbleAssigned = true;

        moods.set(sq, {
          mood: isTaunting ? 'taunt' : 'angry',
          lookX,
          lookY,
          bubble: showBubble
            ? hashPick(TAUNT_QUIPS, chess.moveNumber() + r * 5 + c)
            : undefined,
        });
        continue;
      }

      // 5. Piece is attacked from afar (e.g. bishop/rook/queen/knight sniper)
      if (isAttacked && (!isDefended || PIECE_VALUES[cell.type] >= 5)) {
        // Look slightly toward the center or enemy side
        const enemyBackRow = cell.color === 'w' ? 0 : 7;
        const { lookX, lookY } = visualDir(0, enemyBackRow - r);
        moods.set(sq, {
          mood: 'scared',
          lookX,
          lookY,
        });
        continue;
      }

      // 6. Calm idle piece — glances subtly toward the action (funnyEvent square if any)
      let lookX: -1 | 0 | 1 = 0;
      let lookY: -1 | 0 | 1 = 0;
      if (funnyEvent) {
        const target = squareToCoords(funnyEvent.square);
        const dir = visualDir(target.col - c, target.row - r);
        lookX = dir.lookX;
        lookY = dir.lookY;
      }

      moods.set(sq, {
        mood: 'normal',
        lookX,
        lookY,
      });
    }
  }

  return moods;
}
