import React, { useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Globe,
  GraduationCap,
  Link2,
  Loader2,
  LogIn,
  PlusCircle,
  User,
  X,
} from 'lucide-react';
import type {
  ChessVariant,
  DifficultyLevel,
  OnlineRoomInfo,
  PlayerColor,
  TimerPreset,
} from '../types/game';
import { buildInviteUrl, normalizeRoomCode } from '../engine/onlineRoom';

export interface HostRoomRequest {
  playerName: string;
  colorChoice: PlayerColor | 'random';
  variant: ChessVariant;
  difficulty: DifficultyLevel;
  timerBaseSec: TimerPreset;
}

interface OnlineRoomModalProps {
  initialJoinCode: string | null;
  defaultVariant: ChessVariant;
  defaultDifficulty: DifficultyLevel;
  defaultTimer: TimerPreset;
  roomInfo: OnlineRoomInfo | null;
  error: string | null;
  onCreateRoom: (req: HostRoomRequest) => void;
  onJoinRoom: (code: string, playerName: string) => void;
  onCancelWaiting: () => void;
  onClose: () => void;
}

export const OnlineRoomModal: React.FC<OnlineRoomModalProps> = ({
  initialJoinCode,
  defaultVariant,
  defaultDifficulty,
  defaultTimer,
  roomInfo,
  error,
  onCreateRoom,
  onJoinRoom,
  onCancelWaiting,
  onClose,
}) => {
  const [tab, setTab] = useState<'create' | 'join'>(
    initialJoinCode ? 'join' : 'create'
  );
  const [playerName, setPlayerName] = useState('');
  const [colorChoice, setColorChoice] = useState<PlayerColor | 'random'>('w');
  const [variant, setVariant] = useState<ChessVariant>(defaultVariant);
  const [difficulty, setDifficulty] =
    useState<DifficultyLevel>(defaultDifficulty);
  const [timerBaseSec, setTimerBaseSec] = useState<TimerPreset>(defaultTimer);
  const [joinCode, setJoinCode] = useState(initialJoinCode ?? '');
  const [copiedField, setCopiedField] = useState<'code' | 'link' | null>(null);

  const isWaiting =
    roomInfo !== null &&
    (roomInfo.status === 'creating' || roomInfo.status === 'waiting');
  const isJoining = roomInfo !== null && roomInfo.status === 'joining';

  const copyText = async (text: string, field: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Fallback for older browsers
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 2000);
    }
  };

  const handleHostSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateRoom({
      playerName: playerName.trim() || 'Anfitrião',
      colorChoice,
      variant,
      difficulty,
      timerBaseSec,
    });
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeRoomCode(joinCode);
    if (cleaned.length < 4) return;
    onJoinRoom(cleaned, playerName.trim() || 'Desafiante');
  };

  const inviteUrl = roomInfo ? buildInviteUrl(roomInfo.code) : '';

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="setup-modal">
        <div className="modal-top-bar">
          <div className="inline-title">
            <Globe size={20} className="accent-blue" />
            <div>
              <h2>Sala Online 1vs1</h2>
              <p className="modal-subtitle">
                Jogue em tempo real com um amigo usando código ou link de convite
              </p>
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={isWaiting || isJoining ? onCancelWaiting : onClose}
            aria-label="Fechar"
          >
            <X size={20} />
          </button>
        </div>

        {error && <div className="status-banner banner-danger">{error}</div>}

        {/* Waiting Room View (Host created room and waiting for guest) */}
        {isWaiting && roomInfo ? (
          <div className="waiting-room-box">
            {roomInfo.status === 'creating' ? (
              <div className="waiting-spinner-row">
                <Loader2 size={22} className="spin" />
                <span>Abrindo sala online...</span>
              </div>
            ) : (
              <>
                <span className="waiting-label">Código da sua sala</span>
                <div className="room-code-display">{roomInfo.code}</div>

                <div className="share-actions">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => copyText(roomInfo.code, 'code')}
                  >
                    {copiedField === 'code' ? (
                      <>
                        <Check size={16} /> Código copiado!
                      </>
                    ) : (
                      <>
                        <Copy size={16} /> Copiar Código
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => copyText(inviteUrl, 'link')}
                  >
                    {copiedField === 'link' ? (
                      <>
                        <Check size={16} /> Link copiado!
                      </>
                    ) : (
                      <>
                        <Link2 size={16} /> Copiar Link de Convite
                      </>
                    )}
                  </button>
                </div>

                <div className="invite-url-preview">{inviteUrl}</div>

                <div className="waiting-spinner-row">
                  <Loader2 size={18} className="spin accent-blue" />
                  <span>
                    Aguardando seu oponente entrar... mantenha esta aba aberta.
                  </span>
                </div>

                <button
                  type="button"
                  className="btn btn-danger-outline full-width"
                  onClick={onCancelWaiting}
                >
                  Cancelar Sala
                </button>
              </>
            )}
          </div>
        ) : (
          <>
            {/* Tab Switcher */}
            <div className="segmented-control">
              <button
                type="button"
                className={`seg-btn ${tab === 'create' ? 'seg-active' : ''}`}
                onClick={() => setTab('create')}
                disabled={isJoining}
              >
                <PlusCircle size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                Criar Sala
              </button>
              <button
                type="button"
                className={`seg-btn ${tab === 'join' ? 'seg-active' : ''}`}
                onClick={() => setTab('join')}
                disabled={isJoining}
              >
                <LogIn size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                Entrar em Sala
              </button>
            </div>

            {tab === 'create' ? (
              <form onSubmit={handleHostSubmit} className="setup-form">
                <div className="form-section">
                  <label className="section-label">
                    <User size={15} /> Seu Nome (opcional)
                  </label>
                  <input
                    type="text"
                    maxLength={22}
                    placeholder="Ex: Jairo"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    className="text-input"
                  />
                </div>

                <div className="form-section">
                  <label className="section-label">Sua Cor na Partida</label>
                  <div className="segmented-control">
                    <button
                      type="button"
                      className={`seg-btn ${colorChoice === 'w' ? 'seg-active' : ''}`}
                      onClick={() => setColorChoice('w')}
                    >
                      ♔ Brancas
                    </button>
                    <button
                      type="button"
                      className={`seg-btn ${colorChoice === 'b' ? 'seg-active' : ''}`}
                      onClick={() => setColorChoice('b')}
                    >
                      ♚ Pretas
                    </button>
                    <button
                      type="button"
                      className={`seg-btn ${colorChoice === 'random' ? 'seg-active' : ''}`}
                      onClick={() => setColorChoice('random')}
                    >
                      🎲 Aleatória
                    </button>
                  </div>
                </div>

                <div className="form-section">
                  <label className="section-label">Estilo de Jogo</label>
                  <div className="segmented-control">
                    <button
                      type="button"
                      className={`seg-btn ${variant === 'math' ? 'seg-active' : ''}`}
                      onClick={() => setVariant('math')}
                    >
                      🧮 Matemático
                    </button>
                    <button
                      type="button"
                      className={`seg-btn ${variant === 'classic' ? 'seg-active' : ''}`}
                      onClick={() => setVariant('classic')}
                    >
                      ♟️ Clássico
                    </button>
                  </div>
                </div>

                {variant === 'math' && (
                  <>
                    <div className="form-section">
                      <label className="section-label">
                        <GraduationCap size={15} /> Dificuldade das Contas
                      </label>
                      <div className="segmented-control">
                        {(
                          [
                            ['facil', 'Fácil'],
                            ['medio', 'Médio'],
                            ['dificil', 'Difícil'],
                          ] as const
                        ).map(([val, label]) => (
                          <button
                            key={val}
                            type="button"
                            className={`seg-btn ${difficulty === val ? 'seg-active' : ''}`}
                            onClick={() => setDifficulty(val)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="form-section">
                      <label className="section-label">
                        <Clock size={15} /> Tempo Base por Conta
                      </label>
                      <div className="segmented-control">
                        {(
                          [
                            [15, '15s'],
                            [25, '25s'],
                            [40, '40s'],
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
                  <Globe size={18} /> Criar Sala e Gerar Link
                </button>
              </form>
            ) : (
              <form onSubmit={handleJoinSubmit} className="setup-form">
                <div className="form-section">
                  <label className="section-label">
                    <User size={15} /> Seu Nome (opcional)
                  </label>
                  <input
                    type="text"
                    maxLength={22}
                    placeholder="Ex: Maria"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    className="text-input"
                    disabled={isJoining}
                  />
                </div>

                <div className="form-section">
                  <label className="section-label">Código da Sala</label>
                  <input
                    type="text"
                    maxLength={8}
                    placeholder="EX: K7M9P2"
                    value={joinCode}
                    onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                    className="text-input code-input"
                    disabled={isJoining}
                    autoFocus
                  />
                </div>

                <button
                  type="submit"
                  className="btn btn-primary btn-lg full-width"
                  disabled={normalizeRoomCode(joinCode).length < 4 || isJoining}
                >
                  {isJoining ? (
                    <>
                      <Loader2 size={18} className="spin" /> Conectando à sala...
                    </>
                  ) : (
                    <>
                      <LogIn size={18} /> Entrar na Sala
                    </>
                  )}
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
};
