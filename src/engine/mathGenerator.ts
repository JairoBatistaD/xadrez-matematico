import type {
  DifficultyLevel,
  MathProblem,
  PieceType,
  TimerPreset,
} from '../types/game';

export interface PieceMeta {
  name: string;
  tier: 1 | 2 | 3 | 4;
  tierLabel: string;
  timeBonusSec: number;
  badgeColor: string;
}

export const PIECE_META: Record<PieceType, PieceMeta> = {
  p: {
    name: 'Peão',
    tier: 1,
    tierLabel: 'Nível 1',
    timeBonusSec: 0,
    badgeColor: '#22c55e',
  },
  n: {
    name: 'Cavalo',
    tier: 2,
    tierLabel: 'Nível 2',
    timeBonusSec: 3,
    badgeColor: '#38bdf8',
  },
  b: {
    name: 'Bispo',
    tier: 2,
    tierLabel: 'Nível 2',
    timeBonusSec: 3,
    badgeColor: '#38bdf8',
  },
  r: {
    name: 'Torre',
    tier: 3,
    tierLabel: 'Nível 3',
    timeBonusSec: 6,
    badgeColor: '#f59e0b',
  },
  k: {
    name: 'Rei',
    tier: 3,
    tierLabel: 'Nível 3',
    timeBonusSec: 6,
    badgeColor: '#f59e0b',
  },
  q: {
    name: 'Dama',
    tier: 4,
    tierLabel: 'Nível 4',
    timeBonusSec: 10,
    badgeColor: '#f43f5e',
  },
};

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(items: T[]): T {
  return items[randInt(0, items.length - 1)];
}

/**
 * Computes effective complexity (1 to 6) combining piece tier (1..4)
 * and selected global difficulty ('facil' = +0, 'medio' = +1, 'dificil' = +2).
 */
export function getComplexity(
  piece: PieceType,
  difficulty: DifficultyLevel
): number {
  const tier = PIECE_META[piece].tier;
  const offset = difficulty === 'facil' ? 0 : difficulty === 'medio' ? 1 : 2;
  return Math.min(6, Math.max(1, tier + offset));
}

export function generateMathProblem(
  piece: PieceType,
  difficulty: DifficultyLevel,
  timerBaseSec: TimerPreset
): MathProblem {
  const meta = PIECE_META[piece];
  const complexity = getComplexity(piece, difficulty);
  const timeLimitSec = timerBaseSec + meta.timeBonusSec;

  const { expression, answer, promptLabel } = buildByComplexity(complexity);

  return {
    promptLabel,
    expression,
    answer,
    piece,
    pieceTier: meta.tier,
    complexity,
    timeLimitSec,
  };
}

function buildByComplexity(complexity: number): {
  promptLabel?: string;
  expression: string;
  answer: number;
} {
  switch (complexity) {
    case 1: {
      // Simple single-step addition or subtraction (positive integer result)
      const op = pick(['+', '-'] as const);
      if (op === '+') {
        const a = randInt(4, 18);
        const b = randInt(3, 15);
        return { expression: `${a} + ${b}`, answer: a + b };
      }
      const a = randInt(10, 26);
      const b = randInt(3, a - 2);
      return { expression: `${a} − ${b}`, answer: a - b };
    }

    case 2: {
      // Two-digit +/- or basic multiplication tables
      const variant = randInt(0, 2);
      if (variant === 0) {
        const a = randInt(16, 48);
        const b = randInt(12, 39);
        return { expression: `${a} + ${b}`, answer: a + b };
      }
      if (variant === 1) {
        const a = randInt(32, 75);
        const b = randInt(11, a - 7);
        return { expression: `${a} − ${b}`, answer: a - b };
      }
      const a = randInt(3, 9);
      const b = randInt(3, 9);
      return { expression: `${a} × ${b}`, answer: a * b };
    }

    case 3: {
      // Larger multiplication, exact division, or 3-term +/-
      const variant = randInt(0, 2);
      if (variant === 0) {
        const a = randInt(6, 13);
        const b = randInt(4, 12);
        return { expression: `${a} × ${b}`, answer: a * b };
      }
      if (variant === 1) {
        const divisor = randInt(3, 12);
        const quotient = randInt(4, 12);
        const dividend = divisor * quotient;
        return { expression: `${dividend} ÷ ${divisor}`, answer: quotient };
      }
      const a = randInt(18, 45);
      const b = randInt(12, 34);
      const c = randInt(7, Math.min(28, a + b - 5));
      return { expression: `${a} + ${b} − ${c}`, answer: a + b - c };
    }

    case 4: {
      // Precedence, parentheses, exact division + add, or squares
      const variant = randInt(0, 3);
      if (variant === 0) {
        const a = randInt(4, 11);
        const b = randInt(3, 9);
        const c = randInt(3, 7);
        return {
          expression: `(${a} + ${b}) × ${c}`,
          answer: (a + b) * c,
        };
      }
      if (variant === 1) {
        const a = randInt(5, 12);
        const b = randInt(4, 11);
        const c = randInt(6, 25);
        const add = Math.random() < 0.5;
        if (add) {
          return { expression: `${a} × ${b} + ${c}`, answer: a * b + c };
        }
        const sub = randInt(5, Math.min(24, a * b - 4));
        return { expression: `${a} × ${b} − ${sub}`, answer: a * b - sub };
      }
      if (variant === 2) {
        const divisor = randInt(4, 11);
        const quotient = randInt(5, 14);
        const dividend = divisor * quotient;
        const extra = randInt(6, 22);
        return {
          expression: `${dividend} ÷ ${divisor} + ${extra}`,
          answer: quotient + extra,
        };
      }
      const base = randInt(5, 12);
      const extra = randInt(6, 24);
      return {
        expression: `${base}² − ${extra}`,
        answer: base * base - extra,
      };
    }

    case 5: {
      // Multi-step expressions, exact square roots, or linear equations
      const variant = randInt(0, 3);
      if (variant === 0) {
        const a = randInt(12, 24);
        const b = randInt(4, a - 4);
        const c = randInt(4, 9);
        const d = randInt(8, 25);
        return {
          expression: `(${a} − ${b}) × ${c} + ${d}`,
          answer: (a - b) * c + d,
        };
      }
      if (variant === 1) {
        const root = randInt(6, 15);
        const mult = randInt(3, 8);
        const sub = randInt(5, root * mult - 4);
        return {
          expression: `√${root * root} × ${mult} − ${sub}`,
          answer: root * mult - sub,
        };
      }
      if (variant === 2) {
        // Linear equation: a·x + b = result
        const a = randInt(2, 7);
        const x = randInt(3, 14);
        const b = randInt(4, 21);
        const isPlus = Math.random() < 0.5;
        const rhs = isPlus ? a * x + b : a * x - b;
        const sign = isPlus ? '+' : '−';
        return {
          promptLabel: 'Encontre o valor de x:',
          expression: `${a}x ${sign} ${b} = ${rhs}`,
          answer: x,
        };
      }
      const base = randInt(7, 15);
      const a = randInt(4, 9);
      const b = randInt(3, 8);
      return {
        expression: `${base}² − ${a} × ${b}`,
        answer: base * base - a * b,
      };
    }

    default: {
      // Complexity 6: Queen on Hard — crisp, satisfying challenge
      const variant = randInt(0, 3);
      if (variant === 0) {
        const a = randInt(11, 19);
        const b = randInt(7, 15);
        const sq = randInt(4, 9);
        return {
          expression: `${a} × ${b} − ${sq}²`,
          answer: a * b - sq * sq,
        };
      }
      if (variant === 1) {
        const root = randInt(9, 18);
        const mult = randInt(4, 11);
        const extra = randInt(12, 38);
        return {
          expression: `√${root * root} × ${mult} + ${extra}`,
          answer: root * mult + extra,
        };
      }
      if (variant === 2) {
        // Linear equation with larger coefficients: a·x - b = c
        const a = randInt(3, 9);
        const x = randInt(5, 19);
        const b = randInt(7, 35);
        const isPlus = Math.random() < 0.5;
        const rhs = isPlus ? a * x + b : a * x - b;
        const sign = isPlus ? '+' : '−';
        return {
          promptLabel: 'Encontre o valor de x:',
          expression: `${a}x ${sign} ${b} = ${rhs}`,
          answer: x,
        };
      }
      const divisor = randInt(4, 9);
      const k = randInt(5, 12);
      const sum = divisor * k;
      const p1 = randInt(Math.floor(sum * 0.35), Math.floor(sum * 0.65));
      const p2 = sum - p1;
      const mult = randInt(6, 13);
      return {
        expression: `(${p1} + ${p2}) ÷ ${divisor} × ${mult}`,
        answer: k * mult,
      };
    }
  }
}

export function checkMathAnswer(input: string, expected: number): boolean {
  const cleaned = input.trim().replace(',', '.');
  if (!/^-?\d+$/.test(cleaned)) return false;
  return Number.parseInt(cleaned, 10) === expected;
}
