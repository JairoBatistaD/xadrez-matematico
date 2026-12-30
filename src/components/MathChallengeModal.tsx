import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Clock,
  SkipForward,
  Swords,
  XCircle,
} from 'lucide-react';
import type { PendingMove } from '../types/game';
import { PIECE_META, checkMathAnswer } from '../engine/mathGenerator';
import { colorNamePt } from '../engine/chessEngine';
import { soundFx } from '../engine/sound';
import { ChessPiece } from './ChessPiece';

interface MathChallengeModalProps {
  pending: PendingMove;
  soundEnabled: boolean;
  funnyMode?: boolean;
  onSuccess: (elapsedSec: number) => void;
  onFail: (reason: 'miss' | 'timeout', givenAnswer?: string) => void;
}

type FeedbackState =
  | { status: 'idle' }
  | { status: 'correct' }
  | { status: 'wrong'; given: string }
  | { status: 'timeout' };

export const MathChallengeModal: React.FC<MathChallengeModalProps> = ({
  pending,
  soundEnabled,
  funnyMode = true,
  onSuccess,
  onFail,
}) => {
  const { problem, piece, color, from, to, isCapture, wasInCheck } = pending;
  const meta = PIECE_META[piece];

  const [input, setInput] = useState('');
  const [msLeft, setMsLeft] = useState(problem.timeLimitSec * 1000);
  const [feedback, setFeedback] = useState<FeedbackState>({ status: 'idle' });

  const inputRef = useRef<HTMLInputElement>(null);
  const startedAtRef = useRef<number>(Date.now());
  const resolvedRef = useRef<boolean>(false);
  const lastTickSecRef = useRef<number>(problem.timeLimitSec);

  useEffect(() => {
    inputRef.current?.focus();
    startedAtRef.current = Date.now();
    resolvedRef.current = false;
    lastTickSecRef.current = problem.timeLimitSec;
  }, [pending]);

  useEffect(() => {
    if (feedback.status !== 'idle') return;

    const totalMs = problem.timeLimitSec * 1000;
    const interval = window.setInterval(() => {
      const elapsed = Date.now() - startedAtRef.current;
      const remaining = Math.max(0, totalMs - elapsed);
      setMsLeft(remaining);

      const secLeft = Math.ceil(remaining / 1000);
      if (secLeft <= 5 && secLeft > 0 && secLeft !== lastTickSecRef.current) {
        lastTickSecRef.current = secLeft;
        soundFx.tick(soundEnabled);
      }

      if (remaining <= 0 && !resolvedRef.current) {
        resolvedRef.current = true;
        window.clearInterval(interval);
        soundFx.wrong(soundEnabled, funnyMode);
        setFeedback({ status: 'timeout' });
        window.setTimeout(() => {
          onFail('timeout');
        }, 1250);
      }
    }, 80);

    return () => window.clearInterval(interval);
  }, [feedback.status, funnyMode, onFail, problem.timeLimitSec, soundEnabled]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (resolvedRef.current || feedback.status !== 'idle') return;
    if (input.trim() === '') return;

    resolvedRef.current = true;
    const elapsedSec = Math.max(
      0.1,
      Math.round(((Date.now() - startedAtRef.current) / 1000) * 10) / 10
    );

    if (checkMathAnswer(input, problem.answer)) {
      soundFx.correct(soundEnabled);
      setFeedback({ status: 'correct' });
      window.setTimeout(() => {
        onSuccess(elapsedSec);
      }, 650);
    } else {
      soundFx.wrong(soundEnabled, funnyMode);
      setFeedback({ status: 'wrong', given: input.trim() });
      window.setTimeout(() => {
        onFail('miss', input.trim());
      }, 1250);
    }
  };

  const handleGiveUp = () => {
    if (resolvedRef.current || feedback.status !== 'idle') return;
    resolvedRef.current = true;
    soundFx.wrong(soundEnabled, funnyMode);
    setFeedback({ status: 'wrong', given: 'Desistiu' });
    window.setTimeout(() => {
      onFail('miss', 'Desistiu');
    }, 1050);
  };

  const pct = Math.max(0, Math.min(100, (msLeft / (problem.timeLimitSec * 1000)) * 100));
  const secondsDisplay = Math.ceil(msLeft / 1000);
  const timerState = pct <= 25 ? 'danger' : pct <= 50 ? 'warning' : 'safe';

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="math-modal-title">
      <div
        className={`math-modal ${
          feedback.status === 'correct'
            ? 'math-modal-correct'
            : feedback.status === 'wrong' || feedback.status === 'timeout'
              ? 'math-modal-wrong'
              : ''
        }`}
      >
        {/* Header with piece & move info */}
        <div className="math-modal-header">
          <div className="math-piece-badge">
            <div className="math-piece-icon">
              <ChessPiece type={piece} color={color} size={36} />
            </div>
            <div>
              <div className="math-piece-title" id="math-modal-title">
                {meta.name} • {colorNamePt(color)}
              </div>
              <div className="math-move-meta">
                <span className="square-pill">{from}</span>
                <ArrowRight size={13} />
                <span className="square-pill">{to}</span>
                {isCapture && (
                  <span className="capture-tag">
                    <Swords size={12} /> Captura
                  </span>
                )}
              </div>
            </div>
          </div>

          <span
            className="tier-pill"
            style={{
              borderColor: meta.badgeColor,
              color: meta.badgeColor,
            }}
          >
            <Calculator size={13} />
            {meta.tierLabel}
          </span>
        </div>

        {/* Warning if player is in check */}
        {wasInCheck && (
          <div className="check-warning-banner">
            <AlertTriangle size={16} />
            <span>
              <strong>Você está em XEQUE!</strong> Se errar ou o tempo acabar, seu
              Rei ficará indefeso e você perderá a partida.
            </span>
          </div>
        )}

        {/* Timer bar */}
        <div className="timer-block">
          <div className="timer-label-row">
            <span className="timer-caption">
              <Clock size={14} /> Tempo para resolver
            </span>
            <span className={`timer-seconds timer-${timerState}`}>
              {secondsDisplay}s
            </span>
          </div>
          <div className="timer-track">
            <div
              className={`timer-fill timer-fill-${timerState}`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Expression display */}
        <div className="expression-card">
          {problem.promptLabel && (
            <div className="expression-prompt">{problem.promptLabel}</div>
          )}
          <div className="expression-text">{problem.expression}</div>
        </div>

        {/* Answer form or feedback */}
        {feedback.status === 'idle' ? (
          <form onSubmit={handleSubmit} className="math-form">
            <div className="math-input-row">
              <input
                ref={inputRef}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder={problem.promptLabel ? 'Valor de x...' : 'Sua resposta...'}
                value={input}
                onChange={(e) => {
                  const val = e.target.value;
                  if (/^-?\d*$/.test(val)) {
                    setInput(val);
                  }
                }}
                className="math-input"
              />
              <button
                type="submit"
                className="btn btn-primary btn-lg"
                disabled={input.trim() === '' || input.trim() === '-'}
              >
                Responder
              </button>
            </div>
            <div className="math-form-footer">
              <span className="hint-text">Pressione Enter para confirmar</span>
              <button
                type="button"
                className="btn-link-muted"
                onClick={handleGiveUp}
              >
                <SkipForward size={14} /> Passar a vez
              </button>
            </div>
          </form>
        ) : feedback.status === 'correct' ? (
          <div className="feedback-banner feedback-correct">
            <CheckCircle2 size={24} />
            <div>
              <strong>Resposta correta! ({problem.answer})</strong>
              <p>Executando o lance no tabuleiro...</p>
            </div>
          </div>
        ) : (
          <div className="feedback-banner feedback-wrong">
            <XCircle size={24} />
            <div>
              <strong>
                {feedback.status === 'timeout'
                  ? 'Tempo esgotado!'
                  : `Resposta incorreta (${feedback.given})`}
              </strong>
              <p>
                A resposta certa era <strong>{problem.answer}</strong>.{' '}
                {wasInCheck
                  ? 'O Rei não foi defendido!'
                  : 'Você perdeu a vez!'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
