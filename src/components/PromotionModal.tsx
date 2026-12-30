import React from 'react';
import type { PieceType, PlayerColor } from '../types/game';
import { PIECE_META } from '../engine/mathGenerator';
import { ChessPiece } from './ChessPiece';

type PromoPiece = Exclude<PieceType, 'p' | 'k'>;

interface PromotionModalProps {
  color: PlayerColor;
  isClassic?: boolean;
  onSelect: (piece: PromoPiece) => void;
  onCancel: () => void;
}

const PROMO_OPTIONS: PromoPiece[] = ['q', 'r', 'b', 'n'];

export const PromotionModal: React.FC<PromotionModalProps> = ({
  color,
  isClassic = false,
  onSelect,
  onCancel,
}) => {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="compact-modal">
        <h3>Promoção de Peão</h3>
        <p className="modal-subtitle">
          {isClassic
            ? 'Escolha a peça para promover seu peão:'
            : 'Escolha a peça promovida (a conta matemática seguirá o nível da peça escolhida):'}
        </p>
        <div className="promo-grid">
          {PROMO_OPTIONS.map((p) => {
            const meta = PIECE_META[p];
            return (
              <button
                key={p}
                type="button"
                className="promo-card"
                onClick={() => onSelect(p)}
              >
                <div className="promo-piece-box">
                  <ChessPiece type={p} color={color} size={52} />
                </div>
                <span className="promo-name">{meta.name}</span>
                {!isClassic && (
                  <span
                    className="promo-tier"
                    style={{ color: meta.badgeColor }}
                  >
                    {meta.tierLabel}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <button type="button" className="btn btn-ghost full-width" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </div>
  );
};
