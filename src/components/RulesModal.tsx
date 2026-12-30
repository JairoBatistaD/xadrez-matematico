import React from 'react';
import { AlertTriangle, BookOpen, Calculator, Clock, Crown, X } from 'lucide-react';
import { PIECE_META } from '../engine/mathGenerator';
import type { PieceType } from '../types/game';
import { ChessPiece } from './ChessPiece';

interface RulesModalProps {
  onClose: () => void;
}

const ORDERED_PIECES: PieceType[] = ['p', 'n', 'b', 'r', 'k', 'q'];

export const RulesModal: React.FC<RulesModalProps> = ({ onClose }) => {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="setup-modal">
        <div className="modal-top-bar">
          <div className="inline-title">
            <BookOpen size={20} />
            <h2>Como Jogar — Xadrez Matemático</h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Fechar"
          >
            <X size={20} />
          </button>
        </div>

        <div className="rules-list">
          <div className="rule-item">
            <Calculator size={18} className="rule-icon accent-blue" />
            <div>
              <strong>Resolva para mover</strong>
              <p>
                Escolha um lance legal clicando ou arrastando uma peça. Uma conta
                matemática será exibida — se acertar, o movimento acontece!
              </p>
            </div>
          </div>

          <div className="rule-item">
            <Clock size={18} className="rule-icon accent-amber" />
            <div>
              <strong>Errou ou acabou o tempo? Passa a vez!</strong>
              <p>
                Se errar a resposta ou estourar o cronômetro, a peça não se move e o
                turno passa imediatamente para o adversário.
              </p>
            </div>
          </div>

          <div className="rule-item">
            <AlertTriangle size={18} className="rule-icon accent-red" />
            <div>
              <strong>Regra de Xeque Fatal</strong>
              <p>
                Se você estiver em <strong>xeque</strong> e errar a conta (ou deixar o
                tempo acabar), não conseguirá defender o Rei e perderá a partida na hora!
              </p>
            </div>
          </div>

          <div className="rule-item">
            <Crown size={18} className="rule-icon accent-emerald" />
            <div>
              <strong>Dificuldade por Peça</strong>
              <p>
                Peças mais poderosas exigem contas mais elaboradas — e concedem alguns
                segundos extras no relógio.
              </p>
            </div>
          </div>
        </div>

        <div className="piece-tier-table">
          {ORDERED_PIECES.map((type) => {
            const meta = PIECE_META[type];
            return (
              <div key={type} className="piece-tier-row">
                <div className="piece-tier-left">
                  <ChessPiece type={type} color="w" size={26} />
                  <span>{meta.name}</span>
                </div>
                <span className="tier-chip" style={{ color: meta.badgeColor }}>
                  {meta.tierLabel} (+{meta.timeBonusSec}s)
                </span>
              </div>
            );
          })}
        </div>

        <button type="button" className="btn btn-primary full-width" onClick={onClose}>
          Entendi, vamos jogar!
        </button>
      </div>
    </div>
  );
};
