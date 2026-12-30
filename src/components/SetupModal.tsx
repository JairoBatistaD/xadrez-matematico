import React, { useState } from 'react';
import {
  Bot,
  Calculator,
  Clock,
  Crown,
  Globe,
  GraduationCap,
  Play,
  Users,
  X,
} from 'lucide-react';
import type {
  BotStrength,
  ChessVariant,
  DifficultyLevel,
  GameConfig,
  PlayerColor,
  TimerPreset,
} from '../types/game';

interface SetupModalProps {
  currentConfig: GameConfig;
  canClose: boolean;
  onStart: (config: GameConfig) => void;
  onOpenOnline: () => void;
  onClose: () => void;
}

export const SetupModal: React.FC<SetupModalProps> = ({
  currentConfig,
  canClose,
  onStart,
  onOpenOnline,
  onClose,
}) => {
  const [mode, setMode] = useState<'bot' | 'pvp'>(
    currentConfig.mode === 'pvp' ? 'pvp' : 'bot'
  );
  const [variant, setVariant] = useState<ChessVariant>(currentConfig.variant);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(
    currentConfig.difficulty
  );
  const [botStrength, setBotStrength] = useState<BotStrength>(
    currentConfig.botStrength
  );
  const [humanColor, setHumanColor] = useState<PlayerColor>(
    currentConfig.humanColor
  );
  const [timerBaseSec, setTimerBaseSec] = useState<TimerPreset>(
    currentConfig.timerBaseSec
  );
  const [autoFlipPvp, setAutoFlipPvp] = useState<boolean>(
    currentConfig.autoFlipPvp
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStart({
      ...currentConfig,
      mode,
      variant,
      difficulty,
      botStrength,
      humanColor,
      timerBaseSec,
      autoFlipPvp,
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="setup-modal">
        <div className="modal-top-bar">
          <div>
            <h2>Nova Partida</h2>
            <p className="modal-subtitle">
              Configure o modo, o nível das contas e o tempo limite
            </p>
          </div>
          {canClose && (
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="Fechar"
            >
              <X size={20} />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="setup-form">
          {/* Game Mode */}
          <div className="form-section">
            <label className="section-label">Modo de Jogo</label>
            <div className="choice-grid cols-3">
              <button
                type="button"
                className={`choice-card ${mode === 'bot' ? 'choice-active' : ''}`}
                onClick={() => setMode('bot')}
              >
                <Bot size={22} />
                <strong>Contra IA</strong>
                <span>Bot também resolve contas</span>
              </button>
              <button
                type="button"
                className={`choice-card ${mode === 'pvp' ? 'choice-active' : ''}`}
                onClick={() => setMode('pvp')}
              >
                <Users size={22} />
                <strong>2 Jogadores</strong>
                <span>Local no mesmo aparelho</span>
              </button>
              <button
                type="button"
                className="choice-card choice-online-card"
                onClick={onOpenOnline}
              >
                <Globe size={22} className="accent-emerald" />
                <strong>Online 1vs1</strong>
                <span>Criar ou entrar em sala</span>
              </button>
            </div>
          </div>

          {/* Bot-specific options */}
          {mode === 'bot' ? (
            <div className="form-row-split">
              <div className="form-section">
                <label className="section-label">Força da IA</label>
                <div className="segmented-control">
                  {(
                    [
                      ['iniciante', 'Iniciante'],
                      ['intermediario', 'Médio'],
                      ['forte', 'Forte'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      className={`seg-btn ${botStrength === val ? 'seg-active' : ''}`}
                      onClick={() => setBotStrength(val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-section">
                <label className="section-label">Jogar de</label>
                <div className="segmented-control">
                  <button
                    type="button"
                    className={`seg-btn ${humanColor === 'w' ? 'seg-active' : ''}`}
                    onClick={() => setHumanColor('w')}
                  >
                    ♔ Brancas
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${humanColor === 'b' ? 'seg-active' : ''}`}
                    onClick={() => setHumanColor('b')}
                  >
                    ♚ Pretas
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={autoFlipPvp}
                onChange={(e) => setAutoFlipPvp(e.target.checked)}
              />
              <span>Girar tabuleiro automaticamente a cada troca de turno</span>
            </label>
          )}

          {/* Game Variant: Math vs Classic */}
          <div className="form-section">
            <label className="section-label">Estilo de Jogo</label>
            <div className="choice-grid cols-2">
              <button
                type="button"
                className={`choice-card ${variant === 'math' ? 'choice-active' : ''}`}
                onClick={() => setVariant('math')}
              >
                <Calculator size={20} className="accent-blue" />
                <strong>Xadrez Matemático</strong>
                <span>Resolva a conta para mover</span>
              </button>
              <button
                type="button"
                className={`choice-card ${variant === 'classic' ? 'choice-active' : ''}`}
                onClick={() => setVariant('classic')}
              >
                <Crown size={20} className="accent-amber" />
                <strong>Xadrez Clássico</strong>
                <span>Sem contas, regras tradicionais</span>
              </button>
            </div>
          </div>

          {/* Math settings (only shown in Math variant) */}
          {variant === 'math' && (
            <>
              <div className="form-section">
                <label className="section-label">
                  <GraduationCap size={15} /> Dificuldade das Contas (escalada pela peça)
                </label>
                <div className="choice-grid cols-3">
                  <button
                    type="button"
                    className={`choice-card compact ${difficulty === 'facil' ? 'choice-active' : ''}`}
                    onClick={() => setDifficulty('facil')}
                  >
                    <strong>Fácil</strong>
                    <span>Somas, subtrações e tabuada</span>
                  </button>
                  <button
                    type="button"
                    className={`choice-card compact ${difficulty === 'medio' ? 'choice-active' : ''}`}
                    onClick={() => setDifficulty('medio')}
                  >
                    <strong>Médio</strong>
                    <span>Multiplicação, divisão e parênteses</span>
                  </button>
                  <button
                    type="button"
                    className={`choice-card compact ${difficulty === 'dificil' ? 'choice-active' : ''}`}
                    onClick={() => setDifficulty('dificil')}
                  >
                    <strong>Difícil</strong>
                    <span>Potências, raízes e equações de x</span>
                  </button>
                </div>
              </div>

              <div className="form-section">
                <label className="section-label">
                  <Clock size={15} /> Tempo Base por Conta (+ bônus em peças maiores)
                </label>
                <div className="segmented-control">
                  {(
                    [
                      [15, 'Rápido (15s)'],
                      [25, 'Padrão (25s)'],
                      [40, 'Relaxado (40s)'],
                    ] as const
                  ).map(([sec, label]) => (
                    <button
                      key={sec}
                      type="button"
                      className={`seg-btn ${timerBaseSec === sec ? 'seg-active' : ''}`}
                      onClick={() => setTimerBaseSec(sec)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          <button type="submit" className="btn btn-primary btn-lg full-width">
            <Play size={18} /> Começar Partida
          </button>
        </form>
      </div>
    </div>
  );
};
