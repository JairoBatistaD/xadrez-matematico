import React, { useEffect, useState } from 'react';
import type { ChessVariant, GameMode } from '../types/game';

export interface MatchStartBannerState {
  id: number;
  variant: ChessVariant;
  mode: GameMode;
  subtitle: string;
}

export const MatchStartOverlay: React.FC<{ start: MatchStartBannerState }> = ({
  start,
}) => {
  const [phase, setPhase] = useState<'ready' | 'fight'>('ready');

  useEffect(() => {
    setPhase('ready');
    const t = window.setTimeout(() => {
      setPhase('fight');
    }, 780);
    return () => window.clearTimeout(t);
  }, [start.id]);

  const modeBadge =
    start.mode === 'online'
      ? 'SALA ONLINE 1VS1'
      : start.mode === 'pvp'
        ? '2 JOGADORES'
        : 'CONTRA BOT IA';

  const variantBadge =
    start.variant === 'classic' ? 'XADREZ CLÁSSICO' : 'XADREZ MATEMÁTICO';

  return (
    <div className="combo-overlay match-start-overlay" aria-live="polite">
      <div
        className={`match-start-ribbon ${
          phase === 'fight' ? 'ribbon-fight' : 'ribbon-ready'
        }`}
      />
      <div
        key={phase}
        className={`match-start-card ${
          phase === 'fight' ? 'card-fight' : 'card-ready'
        }`}
      >
        <div className="match-start-kicker">
          {variantBadge} • {modeBadge}
        </div>
        <div className="match-start-headline">
          {phase === 'ready' ? (
            <span className="start-word-ready">PREPARAR...</span>
          ) : (
            <span className="start-word-fight">VALENDO! ⚔️</span>
          )}
        </div>
        <div className="match-start-subtitle">{start.subtitle}</div>
      </div>
    </div>
  );
};
