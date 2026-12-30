import React, { useState } from 'react';
import { Bot, Calculator, Crown, Globe, Sparkles, Users } from 'lucide-react';
import type { ChessVariant, GameMode } from '../types/game';

interface StartModeModalProps {
  onSelect: (variant: ChessVariant, mode: GameMode) => void;
}

export const StartModeModal: React.FC<StartModeModalProps> = ({ onSelect }) => {
  const [selectedMode, setSelectedMode] = useState<GameMode>('bot');

  return (
    <div
      className="modal-backdrop start-screen-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="start-screen-title"
    >
      <div className="start-screen-modal">
        <div className="start-screen-hero">
          <div className="start-logo-ring">
            <Calculator size={28} />
          </div>
          <h2 id="start-screen-title">Como você quer jogar?</h2>
          <p className="modal-subtitle">
            Escolha o estilo da partida para começar agora mesmo
          </p>
        </div>

        {/* Opponent / Mode selector */}
        <div className="start-mode-bar">
          <button
            type="button"
            className={`start-mode-pill ${
              selectedMode === 'bot' ? 'start-mode-active' : ''
            }`}
            onClick={() => setSelectedMode('bot')}
          >
            <Bot size={16} /> Contra IA
          </button>
          <button
            type="button"
            className={`start-mode-pill ${
              selectedMode === 'pvp' ? 'start-mode-active' : ''
            }`}
            onClick={() => setSelectedMode('pvp')}
          >
            <Users size={16} /> 2 Jogadores
          </button>
          <button
            type="button"
            className={`start-mode-pill ${
              selectedMode === 'online' ? 'start-mode-active' : ''
            }`}
            onClick={() => setSelectedMode('online')}
          >
            <Globe size={16} /> Sala Online 1v1
          </button>
        </div>

        {/* Two big variant choice cards */}
        <div className="start-variant-grid">
          <button
            type="button"
            className="start-variant-card variant-card-math"
            onClick={() => onSelect('math', selectedMode)}
          >
            <div className="variant-icon-box icon-math">
              <Calculator size={28} />
            </div>
            <div className="variant-card-body">
              <div className="variant-card-title">
                <strong>Xadrez Matemático</strong>
                <span className="variant-tag tag-math">
                  <Sparkles size={11} /> Desafio
                </span>
              </div>
              <p>
                Resolva a conta matemática para mover cada peça. Errou ou
                estourou o tempo? Passa a vez!
              </p>
            </div>
            <span className="variant-cta">Jogar Matemático →</span>
          </button>

          <button
            type="button"
            className="start-variant-card variant-card-classic"
            onClick={() => onSelect('classic', selectedMode)}
          >
            <div className="variant-icon-box icon-classic">
              <Crown size={28} />
            </div>
            <div className="variant-card-body">
              <div className="variant-card-title">
                <strong>Xadrez Clássico</strong>
                <span className="variant-tag tag-classic">Sem contas</span>
              </div>
              <p>
                Xadrez tradicional com lances imediatos, mantendo todas as
                caretas, golpes de captura e combos!
              </p>
            </div>
            <span className="variant-cta">Jogar Clássico →</span>
          </button>
        </div>
      </div>
    </div>
  );
};
