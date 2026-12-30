import React from 'react';
import type { PlayerColor } from '../types/game';

export interface ComboBannerState {
  id: number;
  count: number;
  color: PlayerColor;
  playerLabel: string;
}

function getComboTitle(count: number): string {
  if (count >= 6) return 'DEUS DO XADREZ! 👑💥';
  if (count === 5) return 'MONSTRUOSO! 💀🔥';
  if (count === 4) return 'DOMINANDO! ⚡🔥';
  return 'IMPARÁVEL! 🔥';
}

export const ComboOverlay: React.FC<{ combo: ComboBannerState }> = ({
  combo,
}) => {
  return (
    <div className="combo-overlay" aria-live="polite">
      <div className="combo-slash-ribbon" />
      <div className={`combo-card combo-tier-${Math.min(combo.count, 5)}`}>
        <div className="combo-kicker">{combo.playerLabel}</div>
        <div className="combo-headline">
          <span className="combo-word">COMBO</span>
          <span className="combo-multiplier">x{combo.count}</span>
        </div>
        <div className="combo-subtitle">{getComboTitle(combo.count)}</div>
      </div>
    </div>
  );
};
