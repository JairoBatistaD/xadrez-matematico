import React from 'react';
import { Eye, RefreshCw, X } from 'lucide-react';
import type { GameOverInfo, PlayerColor } from '../types/game';
import { PIECE_META } from '../engine/mathGenerator';
import { opponentColor } from '../engine/chessEngine';
import { ChessPiece } from './ChessPiece';

interface GameOverCutsceneModalProps {
  gameOver: GameOverInfo;
  isOnline: boolean;
  rematchState?: 'none' | 'sent' | 'received';
  onlineConnected?: boolean;
  onRematch: () => void;
  onDismiss: () => void;
}

const CartoonBlasterSvg: React.FC = () => (
  <svg viewBox="0 0 70 40" className="cutscene-weapon-svg" aria-hidden="true">
    {/* Cartoon arcade blaster pointing right */}
    <rect
      x="6"
      y="14"
      width="36"
      height="13"
      rx="5"
      fill="#334155"
      stroke="#0f172a"
      strokeWidth="2.5"
    />
    <rect
      x="38"
      y="16"
      width="16"
      height="9"
      rx="3"
      fill="#f59e0b"
      stroke="#0f172a"
      strokeWidth="2.2"
    />
    <rect
      x="12"
      y="24"
      width="10"
      height="13"
      rx="3"
      fill="#475569"
      stroke="#0f172a"
      strokeWidth="2.2"
      transform="rotate(14 17 30)"
    />
    <circle cx="24" cy="20" r="3" fill="#38bdf8" />
    {/* Muzzle flash */}
    <polygon
      points="54,20 62,10 60,18 70,20 60,22 62,30"
      fill="#fde047"
      stroke="#ef4444"
      strokeWidth="1.5"
      className="muzzle-flash"
    />
  </svg>
);

export const GameOverCutsceneModal: React.FC<GameOverCutsceneModalProps> = ({
  gameOver,
  isOnline,
  rematchState = 'none',
  onlineConnected = false,
  onRematch,
  onDismiss,
}) => {
  const isStalemate = gameOver.reason === 'stalemate';
  const isCheckmateScene =
    gameOver.reason === 'checkmate' || gameOver.reason === 'king_undefended';

  if (!isStalemate && !isCheckmateScene) return null;

  const stalematedColor: PlayerColor = gameOver.stalematedColor ?? 'w';
  const loserColor: PlayerColor =
    gameOver.loserColor ??
    (gameOver.winner === 'w' ? 'b' : 'w');
  const winnerColor: PlayerColor = opponentColor(loserColor);

  const attackers =
    gameOver.attackers && gameOver.attackers.length > 0
      ? gameOver.attackers
      : [{ square: 'd1' as const, type: 'q' as const, color: winnerColor }];

  return (
    <div className="modal-backdrop cutscene-backdrop" role="dialog" aria-modal="true">
      <div
        className={`cutscene-modal ${
          isStalemate ? 'cutscene-water-theme' : 'cutscene-ko-theme'
        }`}
      >
        <button
          type="button"
          className="icon-btn cutscene-close-btn"
          onClick={onDismiss}
          aria-label="Ver tabuleiro"
        >
          <X size={18} />
        </button>

        {isStalemate ? (
          /* ================= STALEMATE: KING DROWNING IN WATER ================= */
          <div className="drown-stage">
            <div className="cutscene-badge badge-water">EMPATE POR AFOGAMENTO!</div>

            <div className="water-tank">
              {/* Rising bubbles */}
              <span className="water-bubble wb-1" />
              <span className="water-bubble wb-2" />
              <span className="water-bubble wb-3" />
              <span className="water-bubble wb-4" />
              <span className="water-bubble wb-5" />

              {/* Panic bubble above the drowning king */}
              <div className="drown-speech">GLUB... GLUB... SOCORRO! 🫧</div>

              {/* Back wave */}
              <svg
                viewBox="0 0 600 140"
                preserveAspectRatio="none"
                className="water-wave wave-back"
                aria-hidden="true"
              >
                <path
                  d="M0,50 C80,10 160,90 240,50 C320,10 400,90 480,50 C540,20 580,45 600,50 L600,140 L0,140 Z"
                  fill="rgba(2, 132, 199, 0.72)"
                />
              </svg>

              {/* Drowning King bobbing & sinking in the water */}
              <div className="drowning-king">
                <ChessPiece
                  type="k"
                  color={stalematedColor}
                  size={104}
                  moodState={{ mood: 'scared', lookX: 0, lookY: -1 }}
                />
              </div>

              {/* Front wave covering the king's lower half */}
              <svg
                viewBox="0 0 600 140"
                preserveAspectRatio="none"
                className="water-wave wave-front"
                aria-hidden="true"
              >
                <path
                  d="M0,64 C90,98 180,26 270,64 C360,102 450,28 540,64 C570,76 588,70 600,64 L600,140 L0,140 Z"
                  fill="rgba(14, 165, 233, 0.85)"
                />
              </svg>
            </div>

            <h2 className="cutscene-title">{gameOver.title}</h2>
            <p className="cutscene-desc">
              {gameOver.description} O Rei ficou sem saída e acabou no fundo do
              mar!
            </p>
          </div>
        ) : (
          /* ================= CHECKMATE: ARMED CHECKING PIECES VS KING ================= */
          <div className="ko-stage">
            <div className="cutscene-badge badge-ko">
              {gameOver.reason === 'king_undefended'
                ? 'XEQUE FATAL! K.O.!'
                : 'XEQUE-MATE! K.O.!'}
            </div>

            <div className="ko-arena">
              {/* Attacking piece(s) that delivered checkmate with cartoon blasters */}
              <div className="ko-attackers">
                {attackers.map((atk, idx) => (
                  <div
                    key={`${atk.square}-${idx}`}
                    className="ko-attacker-unit"
                  >
                    <div className="ko-attacker-piece">
                      <ChessPiece
                        type={atk.type}
                        color={atk.color}
                        size={attackers.length > 1 ? 76 : 94}
                        moodState={{ mood: 'angry', lookX: 1, lookY: 0 }}
                      />
                    </div>
                    <CartoonBlasterSvg />
                    <span className="ko-attacker-tag">
                      {PIECE_META[atk.type].name} ({atk.square})
                    </span>
                  </div>
                ))}
              </div>

              {/* Cartoon comic blaster bolts flying across the arena */}
              <div className="ko-shots" aria-hidden="true">
                <span className="ko-laser-bolt bolt-1" />
                <span className="ko-laser-bolt bolt-2" />
                <span className="ko-laser-bolt bolt-3" />
                <span className="ko-pew-tag">PEW! PEW!</span>
              </div>

              {/* Defeated King getting K.O.'d with crown flying off! */}
              <div className="ko-victim-zone">
                <div className="ko-burst-badge">K.O.! 💥</div>
                <div className="flying-crown" aria-hidden="true">
                  👑
                </div>
                <div className="ko-king-fallen">
                  <ChessPiece
                    type="k"
                    color={loserColor}
                    size={96}
                    moodState={{ mood: 'dizzy', lookX: 0, lookY: 0 }}
                  />
                </div>
              </div>
            </div>

            <h2 className="cutscene-title">{gameOver.title}</h2>
            <p className="cutscene-desc">{gameOver.description}</p>
          </div>
        )}

        <div className="cutscene-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={onRematch}
            disabled={
              isOnline && (!onlineConnected || rematchState === 'sent')
            }
          >
            <RefreshCw size={16} />
            {isOnline
              ? rematchState === 'received'
                ? 'Aceitar Revanche'
                : rematchState === 'sent'
                  ? 'Aguardando oponente...'
                  : 'Pedir Revanche'
              : 'Jogar Revanche'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onDismiss}>
            <Eye size={16} /> Ver Tabuleiro
          </button>
        </div>
      </div>
    </div>
  );
};
