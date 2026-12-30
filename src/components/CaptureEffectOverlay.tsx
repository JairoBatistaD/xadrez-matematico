import React from 'react';
import type { Square } from 'chess.js';
import type { PieceType, PlayerColor } from '../types/game';
import { ChessPiece } from './ChessPiece';

export interface CaptureEffect {
  id: number;
  square: Square;
  attacker: PieceType;
  attackerColor: PlayerColor;
  victim: PieceType;
  victimColor: PlayerColor;
}

const ATTACK_META: Record<
  PieceType,
  {
    word: string;
    badgeBg: string;
    badgeText: string;
    victimAnim: string;
  }
> = {
  p: {
    word: 'POW!',
    badgeBg: '#ef4444',
    badgeText: '#fef08a',
    victimAnim: 'victim-punched',
  },
  n: {
    word: 'COICE!',
    badgeBg: '#f97316',
    badgeText: '#ffffff',
    victimAnim: 'victim-kicked',
  },
  b: {
    word: 'ZAP!',
    badgeBg: '#06b6d4',
    badgeText: '#fef08a',
    victimAnim: 'victim-zapped',
  },
  r: {
    word: 'SMASH!',
    badgeBg: '#eab308',
    badgeText: '#0f172a',
    victimAnim: 'victim-squished',
  },
  q: {
    word: 'BOOM!',
    badgeBg: '#ec4899',
    badgeText: '#fef08a',
    victimAnim: 'victim-blasted',
  },
  k: {
    word: 'BONK!',
    badgeBg: '#f59e0b',
    badgeText: '#0f172a',
    victimAnim: 'victim-bonked',
  },
};

export const CaptureEffectOverlay: React.FC<{
  effect: CaptureEffect;
  isTopRow: boolean;
}> = ({ effect, isTopRow }) => {
  const meta = ATTACK_META[effect.attacker];

  return (
    <div
      className={`capture-fx-layer capture-fx-${effect.attacker}`}
      aria-hidden="true"
    >
      {/* Knocked-out victim piece flying / squishing away */}
      <div className={`capture-victim ${meta.victimAnim}`}>
        <ChessPiece
          type={effect.victim}
          color={effect.victimColor}
          moodState={{ mood: 'dizzy', lookX: 0, lookY: 0 }}
        />
      </div>

      {/* Signature cartoon weapon / impact graphic */}
      <svg viewBox="0 0 80 80" className="capture-fx-svg">
        {effect.attacker === 'p' && (
          /* Red cartoon boxing glove punch! */
          <g className="fx-glove-punch">
            {/* Yellow impact starburst */}
            <polygon
              points="52,16 57,28 70,24 62,36 74,44 60,48 64,62 51,54 44,66 41,52 28,54 37,43 26,34 40,32 42,19"
              fill="#fde047"
              stroke="#b45309"
              strokeWidth="2.5"
              opacity="0.95"
            />
            {/* Boxing glove */}
            <path
              d="M 10 38 C 10 24, 24 20, 38 22 C 47 23, 52 30, 50 40 C 48 50, 38 54, 26 52 C 18 51, 10 47, 10 38 Z"
              fill="#ef4444"
              stroke="#7f1d1d"
              strokeWidth="3"
            />
            {/* Thumb */}
            <path
              d="M 28 24 C 35 17, 46 21, 44 30 C 41 33, 33 32, 28 28 Z"
              fill="#dc2626"
              stroke="#7f1d1d"
              strokeWidth="2.5"
            />
            {/* Cuff */}
            <rect
              x="4"
              y="32"
              width="10"
              height="18"
              rx="3"
              fill="#f8fafc"
              stroke="#1e293b"
              strokeWidth="2.2"
            />
            {/* Glove highlight */}
            <path
              d="M 20 30 Q 30 27 38 30"
              fill="none"
              stroke="#fca5a5"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
        )}

        {effect.attacker === 'n' && (
          /* Horse kick: horseshoe + dual speed arcs + stars! */
          <g className="fx-horse-kick">
            {/* Motion swoosh arcs */}
            <path
              d="M 10 56 Q 28 42 52 24"
              fill="none"
              stroke="#fed7aa"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path
              d="M 16 66 Q 38 52 64 34"
              fill="none"
              stroke="#fb923c"
              strokeWidth="4"
              strokeLinecap="round"
            />
            {/* Cartoon steel horseshoe kicking! */}
            <g transform="translate(46, 36) rotate(-28)">
              <path
                d="M -14 -14 C -18 8, -10 18, 0 18 C 10 18, 18 8, 14 -14 L 7 -14 C 10 3, 6 10, 0 10 C -6 10, -10 3, -7 -14 Z"
                fill="#94a3b8"
                stroke="#0f172a"
                strokeWidth="2.8"
              />
              <circle cx="-10" cy="-2" r="1.8" fill="#0f172a" />
              <circle cx="-7" cy="9" r="1.8" fill="#0f172a" />
              <circle cx="10" cy="-2" r="1.8" fill="#0f172a" />
              <circle cx="7" cy="9" r="1.8" fill="#0f172a" />
            </g>
            {/* Impact stars */}
            <polygon
              points="66,10 68,16 74,16 69,20 71,26 66,22 61,26 63,20 58,16 64,16"
              fill="#fde047"
              stroke="#a16207"
              strokeWidth="1.5"
            />
            <polygon
              points="24,14 26,18 30,18 27,21 28,25 24,22 20,25 21,21 18,18 22,18"
              fill="#fde047"
              stroke="#a16207"
              strokeWidth="1.4"
            />
          </g>
        )}

        {effect.attacker === 'b' && (
          /* Bishop lightning bolt ZAP! */
          <g className="fx-bishop-zap">
            <circle
              cx="40"
              cy="42"
              r="26"
              fill="rgba(56, 189, 248, 0.28)"
              stroke="#38bdf8"
              strokeWidth="3"
              strokeDasharray="6 4"
            />
            <polygon
              points="46,4 22,42 38,42 30,76 60,34 43,34"
              fill="#fef08a"
              stroke="#0284c7"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          </g>
        )}

        {effect.attacker === 'r' && (
          /* Rook smash shockwave + dust puffs */
          <g className="fx-rook-smash">
            <ellipse
              cx="40"
              cy="62"
              rx="34"
              ry="12"
              fill="none"
              stroke="#facc15"
              strokeWidth="4"
            />
            <circle cx="14" cy="58" r="9" fill="#e2e8f0" stroke="#475569" strokeWidth="2" />
            <circle cx="66" cy="58" r="9" fill="#e2e8f0" stroke="#475569" strokeWidth="2" />
            <circle cx="24" cy="65" r="7" fill="#f8fafc" stroke="#475569" strokeWidth="2" />
            <circle cx="56" cy="65" r="7" fill="#f8fafc" stroke="#475569" strokeWidth="2" />
            <path
              d="M 40 8 L 40 28 M 22 14 L 30 28 M 58 14 L 50 28"
              stroke="#fde047"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </g>
        )}

        {effect.attacker === 'q' && (
          /* Queen royal starburst explosion! */
          <g className="fx-queen-boom">
            <circle
              cx="40"
              cy="40"
              r="32"
              fill="none"
              stroke="#f472b6"
              strokeWidth="4"
            />
            <polygon
              points="40,4 48,26 72,20 56,38 74,56 50,52 40,76 30,52 6,56 24,38 8,20 32,26"
              fill="#fde047"
              stroke="#be185d"
              strokeWidth="2.8"
            />
          </g>
        )}

        {effect.attacker === 'k' && (
          /* King cartoon mallet BONK! */
          <g className="fx-king-bonk">
            <g transform="translate(46, 36) rotate(-32)">
              <rect
                x="-4"
                y="0"
                width="8"
                height="28"
                rx="3"
                fill="#b45309"
                stroke="#451a03"
                strokeWidth="2.5"
              />
              <rect
                x="-18"
                y="-14"
                width="36"
                height="18"
                rx="5"
                fill="#fbbf24"
                stroke="#78350f"
                strokeWidth="2.8"
              />
            </g>
            <path
              d="M 16 20 L 26 28 M 14 36 L 24 38 M 22 50 L 30 44"
              stroke="#fde047"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </g>
        )}
      </svg>

      {/* Bold Comic-Book Onomatopoeia Burst */}
      <div
        className={`comic-impact-word ${isTopRow ? 'impact-below' : ''}`}
        style={{
          backgroundColor: meta.badgeBg,
          color: meta.badgeText,
        }}
      >
        {meta.word}
      </div>
    </div>
  );
};
