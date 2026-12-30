import type { PieceSymbol, Square } from 'chess.js';

export type PlayerColor = 'w' | 'b';
export type PieceType = PieceSymbol; // 'p' | 'n' | 'b' | 'r' | 'q' | 'k'
export type GameMode = 'pvp' | 'bot' | 'online';
export type ChessVariant = 'math' | 'classic';
export type DifficultyLevel = 'facil' | 'medio' | 'dificil';
export type BotStrength = 'iniciante' | 'intermediario' | 'forte';
export type TimerPreset = 15 | 25 | 40;
export type OnlineRole = 'host' | 'guest';
export type OnlineStatus =
  | 'idle'
  | 'creating'
  | 'waiting'
  | 'joining'
  | 'connected'
  | 'disconnected';

export interface OnlineRoomInfo {
  code: string;
  role: OnlineRole;
  status: OnlineStatus;
  myColor: PlayerColor;
  myName: string;
  opponentName: string;
  rematchState: 'none' | 'sent' | 'received';
}

export interface OpponentSolvingState {
  piece: PieceType;
  from: Square;
  to: Square;
  expression: string;
  promptLabel?: string;
}

export type OnlineMessage =
  | {
      type: 'hello';
      name: string;
    }
  | {
      type: 'welcome';
      hostName: string;
      guestColor: PlayerColor;
      variant: ChessVariant;
      difficulty: DifficultyLevel;
      timerBaseSec: TimerPreset;
    }
  | {
      type: 'room_full';
    }
  | {
      type: 'solving_start';
      piece: PieceType;
      from: Square;
      to: Square;
      expression: string;
      promptLabel?: string;
    }
  | {
      type: 'move_committed';
      from: Square;
      to: Square;
      piece: PieceType;
      promotion?: Exclude<PieceType, 'p' | 'k'>;
      problem?: MathProblem;
      elapsedSec?: number;
    }
  | {
      type: 'turn_failed';
      from: Square;
      to: Square;
      problem: MathProblem;
      reason: 'miss' | 'timeout';
      givenAnswer?: string;
    }
  | {
      type: 'resign';
      color: PlayerColor;
    }
  | {
      type: 'rematch_request';
    }
  | {
      type: 'rematch_accept';
      newHostColor: PlayerColor;
    };

export interface GameConfig {
  mode: GameMode;
  variant: ChessVariant;
  difficulty: DifficultyLevel;
  botStrength: BotStrength;
  humanColor: PlayerColor;
  timerBaseSec: TimerPreset;
  autoFlipPvp: boolean;
  soundEnabled: boolean;
}

export interface MathProblem {
  promptLabel?: string;
  expression: string;
  answer: number;
  piece: PieceType;
  pieceTier: 1 | 2 | 3 | 4;
  complexity: number; // 1..6
  timeLimitSec: number;
}

export interface PendingMove {
  from: Square;
  to: Square;
  piece: PieceType;
  color: PlayerColor;
  promotion?: Exclude<PieceType, 'p' | 'k'>;
  isCapture: boolean;
  wasInCheck: boolean;
  problem: MathProblem;
}

export interface BotThinkingState {
  phase: 'choosing' | 'solving' | 'missed' | 'solved';
  piece?: PieceType;
  from?: Square;
  to?: Square;
  problem?: MathProblem;
  botAnswer?: number;
}

export type TurnRecord =
  | {
      id: number;
      moveNumber: number;
      color: PlayerColor;
      type: 'move';
      san: string;
      piece: PieceType;
      expression?: string;
      promptLabel?: string;
      answer?: number;
      elapsedSec?: number;
      isBot?: boolean;
    }
  | {
      id: number;
      moveNumber: number;
      color: PlayerColor;
      type: 'miss' | 'timeout';
      attemptedFrom: Square;
      attemptedTo: Square;
      piece: PieceType;
      expression: string;
      promptLabel?: string;
      expectedAnswer: number;
      givenAnswer?: string;
      isBot?: boolean;
      causedKingLoss?: boolean;
    };

export interface PlayerStats {
  correct: number;
  wrong: number;
  timeouts: number;
  streak: number;
  bestStreak: number;
}

export type GameOverReason =
  | 'checkmate'
  | 'king_undefended'
  | 'stalemate'
  | 'threefold'
  | 'insufficient'
  | 'fifty_move'
  | 'resign';

export interface CheckingAttacker {
  square: Square;
  type: PieceType;
  color: PlayerColor;
}

export interface GameOverInfo {
  winner: PlayerColor | 'draw';
  reason: GameOverReason;
  title: string;
  description: string;
  attackers?: CheckingAttacker[];
  loserColor?: PlayerColor;
  stalematedColor?: PlayerColor;
}

export interface CapturedSummary {
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
  materialDiff: number; // positive = White leads, negative = Black leads
}
