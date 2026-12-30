import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  Bot,
  BookOpen,
  Calculator,
  CheckCircle2,
  Crown,
  Flame,
  Flag,
  HelpCircle,
  History,
  RefreshCw,
  RotateCw,
  Settings2,
  SkipForward,
  Trophy,
  User,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import type {
  BotThinkingState,
  GameConfig,
  GameOverInfo,
  PendingMove,
  PieceType,
  PlayerColor,
  PlayerStats,
  TurnRecord,
} from './types/game';
import {
  colorNamePt,
  createKingUndefendedGameOver,
  evaluateGameOver,
  getCapturedPieces,
  getKingSquare,
  getLegalMovesForSquare,
  getPositionKey,
  isPromotionMove,
  opponentColor,
  tryPassTurn,
} from './engine/chessEngine';
import { PIECE_META, generateMathProblem } from './engine/mathGenerator';
import { chooseBotMove, simulateBotMathSolve } from './engine/chessAI';
import { soundFx } from './engine/sound';
import { ChessBoard } from './components/ChessBoard';
import { ChessPiece } from './components/ChessPiece';
import { MathChallengeModal } from './components/MathChallengeModal';
import { PromotionModal } from './components/PromotionModal';
import { SetupModal } from './components/SetupModal';
import { RulesModal } from './components/RulesModal';

const INITIAL_FEN = new Chess().fen();

const EMPTY_STATS = (): Record<PlayerColor, PlayerStats> => ({
  w: { correct: 0, wrong: 0, timeouts: 0, streak: 0, bestStreak: 0 },
  b: { correct: 0, wrong: 0, timeouts: 0, streak: 0, bestStreak: 0 },
});

const DEFAULT_CONFIG: GameConfig = {
  mode: 'bot',
  difficulty: 'medio',
  botStrength: 'intermediario',
  humanColor: 'w',
  timerBaseSec: 25,
  autoFlipPvp: false,
  soundEnabled: true,
};

const DIFFICULTY_LABELS = {
  facil: 'Fácil',
  medio: 'Médio',
  dificil: 'Difícil',
} as const;

const BOT_LABELS = {
  iniciante: 'Iniciante',
  intermediario: 'Intermediário',
  forte: 'Forte',
} as const;

export function App() {
  const [config, setConfig] = useState<GameConfig>(DEFAULT_CONFIG);
  const [fen, setFen] = useState<string>(INITIAL_FEN);
  const [orientation, setOrientation] = useState<PlayerColor>('w');
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(
    null
  );
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: Square;
    to: Square;
  } | null>(null);
  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null);
  const [botThinking, setBotThinking] = useState<BotThinkingState | null>(null);
  const [history, setHistory] = useState<TurnRecord[]>([]);
  const [stats, setStats] = useState<Record<PlayerColor, PlayerStats>>(
    EMPTY_STATS
  );
  const [gameOver, setGameOver] = useState<GameOverInfo | null>(null);
  const [banner, setBanner] = useState<{
    tone: 'info' | 'success' | 'danger';
    text: string;
  } | null>(null);

  const [showSetup, setShowSetup] = useState<boolean>(false);
  const [showRules, setShowRules] = useState<boolean>(false);

  const recordIdRef = useRef<number>(1);
  const positionCountsRef = useRef<Map<string, number>>(
    new Map([[getPositionKey(INITIAL_FEN), 1]])
  );
  const historyEndRef = useRef<HTMLDivElement>(null);

  const chess = useMemo(() => new Chess(fen), [fen]);
  const turn = chess.turn();
  const inCheck = chess.inCheck();
  const checkSquare = inCheck ? getKingSquare(chess, turn) : null;
  const captured = useMemo(() => getCapturedPieces(chess), [chess]);

  const isBotTurn =
    config.mode === 'bot' && !gameOver && turn !== config.humanColor;

  const legalMoves = useMemo(() => {
    if (!selectedSquare || isBotTurn || pendingMove || gameOver) return [];
    return getLegalMovesForSquare(chess, selectedSquare);
  }, [chess, selectedSquare, isBotTurn, pendingMove, gameOver]);

  // Auto-scroll move history
  useEffect(() => {
    historyEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [history.length]);

  const recordPosition = useCallback((nextFen: string) => {
    const key = getPositionKey(nextFen);
    const prev = positionCountsRef.current.get(key) ?? 0;
    positionCountsRef.current.set(key, prev + 1);
  }, []);

  const updatePlayerStats = useCallback(
    (color: PlayerColor, outcome: 'correct' | 'wrong' | 'timeout') => {
      setStats((prev) => {
        const cur = prev[color];
        if (outcome === 'correct') {
          const nextStreak = cur.streak + 1;
          return {
            ...prev,
            [color]: {
              ...cur,
              correct: cur.correct + 1,
              streak: nextStreak,
              bestStreak: Math.max(cur.bestStreak, nextStreak),
            },
          };
        }
        return {
          ...prev,
          [color]: {
            ...cur,
            wrong: cur.wrong + (outcome === 'wrong' ? 1 : 0),
            timeouts: cur.timeouts + (outcome === 'timeout' ? 1 : 0),
            streak: 0,
          },
        };
      });
    },
    []
  );

  const startNewGame = useCallback((newConfig: GameConfig) => {
    const freshFen = new Chess().fen();
    setConfig(newConfig);
    setFen(freshFen);
    setOrientation(newConfig.mode === 'bot' ? newConfig.humanColor : 'w');
    setSelectedSquare(null);
    setLastMove(null);
    setPendingPromotion(null);
    setPendingMove(null);
    setBotThinking(null);
    setHistory([]);
    setStats(EMPTY_STATS());
    setGameOver(null);
    setBanner(null);
    setShowSetup(false);
    recordIdRef.current = 1;
    positionCountsRef.current = new Map([[getPositionKey(freshFen), 1]]);
  }, []);

  const commitSuccessfulMove = useCallback(
    (
      from: Square,
      to: Square,
      promotion: Exclude<PieceType, 'p' | 'k'> | undefined,
      problem: PendingMove['problem'],
      elapsedSec: number,
      isBot = false
    ) => {
      const nextChess = new Chess(fen);
      const movingColor = nextChess.turn();
      const fullmoveNum = nextChess.moveNumber();
      const moveResult = nextChess.move({
        from,
        to,
        promotion: promotion ?? 'q',
      });

      if (!moveResult) return;

      const nextFen = nextChess.fen();
      recordPosition(nextFen);
      setFen(nextFen);
      setLastMove({ from, to });
      setSelectedSquare(null);
      setPendingMove(null);

      updatePlayerStats(movingColor, 'correct');

      setHistory((prev) => [
        ...prev,
        {
          id: recordIdRef.current++,
          moveNumber: fullmoveNum,
          color: movingColor,
          type: 'move',
          san: moveResult.san,
          piece: problem.piece,
          expression: problem.expression,
          promptLabel: problem.promptLabel,
          answer: problem.answer,
          elapsedSec,
          isBot,
        },
      ]);

      const over = evaluateGameOver(nextChess, positionCountsRef.current);
      if (over) {
        setGameOver(over);
        soundFx.gameOver(config.soundEnabled);
        setBanner({ tone: 'success', text: over.title });
      } else {
        if (nextChess.inCheck()) {
          soundFx.check(config.soundEnabled);
          setBanner({
            tone: 'danger',
            text: `Xeque em ${colorNamePt(nextChess.turn())}! Acerte a próxima conta para salvar o Rei.`,
          });
        } else {
          if (moveResult.captured) {
            soundFx.capture(config.soundEnabled);
          } else {
            soundFx.move(config.soundEnabled);
          }
          setBanner(null);
        }

        if (config.mode === 'pvp' && config.autoFlipPvp) {
          setOrientation(nextChess.turn());
        }
      }
    },
    [
      config.autoFlipPvp,
      config.mode,
      config.soundEnabled,
      fen,
      recordPosition,
      updatePlayerStats,
    ]
  );

  const commitFailedAttempt = useCallback(
    (
      from: Square,
      to: Square,
      problem: PendingMove['problem'],
      reason: 'miss' | 'timeout',
      givenAnswer?: string,
      isBot = false
    ) => {
      const nextChess = new Chess(fen);
      const failingColor = nextChess.turn();
      const fullmoveNum = nextChess.moveNumber();
      const passResult = tryPassTurn(nextChess);

      setSelectedSquare(null);
      setPendingMove(null);
      updatePlayerStats(failingColor, reason === 'timeout' ? 'timeout' : 'wrong');

      if (!passResult.ok) {
        // Player was in check and missed -> King undefended, opponent wins!
        const over = createKingUndefendedGameOver(failingColor, reason);
        setHistory((prev) => [
          ...prev,
          {
            id: recordIdRef.current++,
            moveNumber: fullmoveNum,
            color: failingColor,
            type: reason,
            attemptedFrom: from,
            attemptedTo: to,
            piece: problem.piece,
            expression: problem.expression,
            promptLabel: problem.promptLabel,
            expectedAnswer: problem.answer,
            givenAnswer,
            isBot,
            causedKingLoss: true,
          },
        ]);
        setGameOver(over);
        soundFx.gameOver(config.soundEnabled);
        setBanner({ tone: 'danger', text: over.title });
        return;
      }

      // Valid pass-turn!
      recordPosition(passResult.newFen);
      setFen(passResult.newFen);

      setHistory((prev) => [
        ...prev,
        {
          id: recordIdRef.current++,
          moveNumber: fullmoveNum,
          color: failingColor,
          type: reason,
          attemptedFrom: from,
          attemptedTo: to,
          piece: problem.piece,
          expression: problem.expression,
          promptLabel: problem.promptLabel,
          expectedAnswer: problem.answer,
          givenAnswer,
          isBot,
        },
      ]);

      const over = evaluateGameOver(nextChess, positionCountsRef.current);
      if (over) {
        setGameOver(over);
        soundFx.gameOver(config.soundEnabled);
        setBanner({ tone: 'info', text: over.title });
      } else {
        const who = isBot ? 'O Bot' : colorNamePt(failingColor);
        const why =
          reason === 'timeout' ? 'estourou o tempo' : 'errou a conta';
        setBanner({
          tone: 'danger',
          text: `${who} ${why} (${problem.expression} = ${problem.answer}) e passou a vez!`,
        });

        if (config.mode === 'pvp' && config.autoFlipPvp) {
          setOrientation(nextChess.turn());
        }
      }
    },
    [
      config.autoFlipPvp,
      config.mode,
      config.soundEnabled,
      fen,
      recordPosition,
      updatePlayerStats,
    ]
  );

  // Trigger a human move attempt -> opens math challenge modal
  const initiateMoveChallenge = useCallback(
    (
      from: Square,
      to: Square,
      promotion?: Exclude<PieceType, 'p' | 'k'>
    ) => {
      const piece = chess.get(from);
      if (!piece || piece.color !== chess.turn()) return;

      const moves = getLegalMovesForSquare(chess, from);
      const matching = moves.find(
        (m) => m.to === to && (!promotion || m.promotion === promotion)
      );
      if (!matching) return;

      const challengePiece: PieceType = promotion ?? piece.type;
      const problem = generateMathProblem(
        challengePiece,
        config.difficulty,
        config.timerBaseSec
      );

      setPendingPromotion(null);
      setSelectedSquare(null);
      setPendingMove({
        from,
        to,
        piece: challengePiece,
        color: piece.color,
        promotion,
        isCapture: Boolean(matching.captured),
        wasInCheck: chess.inCheck(),
        problem,
      });
    },
    [chess, config.difficulty, config.timerBaseSec]
  );

  const attemptMove = useCallback(
    (from: Square, to: Square) => {
      if (isBotTurn || pendingMove || gameOver) return;
      const moves = getLegalMovesForSquare(chess, from);
      const isLegal = moves.some((m) => m.to === to);
      if (!isLegal) return;

      if (isPromotionMove(chess, from, to)) {
        setPendingPromotion({ from, to });
        return;
      }

      initiateMoveChallenge(from, to);
    },
    [chess, gameOver, initiateMoveChallenge, isBotTurn, pendingMove]
  );

  const handleSquareClick = useCallback(
    (square: Square) => {
      if (isBotTurn || pendingMove || pendingPromotion || gameOver) return;

      const clickedPiece = chess.get(square);

      // If we already have a piece selected, try moving to clicked square
      if (selectedSquare) {
        if (selectedSquare === square) {
          setSelectedSquare(null);
          return;
        }
        const isLegalTarget = legalMoves.some((m) => m.to === square);
        if (isLegalTarget) {
          attemptMove(selectedSquare, square);
          return;
        }
      }

      // Otherwise select own piece
      if (clickedPiece && clickedPiece.color === chess.turn()) {
        setSelectedSquare(square);
      } else {
        setSelectedSquare(null);
      }
    },
    [
      attemptMove,
      chess,
      gameOver,
      isBotTurn,
      legalMoves,
      pendingMove,
      pendingPromotion,
      selectedSquare,
    ]
  );

  // Bot turn orchestration
  useEffect(() => {
    if (!isBotTurn || pendingMove || pendingPromotion || gameOver) {
      return;
    }

    let cancelled = false;
    const timers: number[] = [];

    setBotThinking({ phase: 'choosing' });

    const t1 = window.setTimeout(() => {
      if (cancelled) return;
      const chosen = chooseBotMove(fen, config.botStrength);
      if (!chosen) {
        setBotThinking(null);
        return;
      }

      const promo = chosen.promotion as Exclude<PieceType, 'p' | 'k'> | undefined;
      const challengePiece: PieceType = promo ?? chosen.piece;
      const problem = generateMathProblem(
        challengePiece,
        config.difficulty,
        config.timerBaseSec
      );

      setBotThinking({
        phase: 'solving',
        piece: challengePiece,
        from: chosen.from,
        to: chosen.to,
        problem,
      });

      const t2 = window.setTimeout(() => {
        if (cancelled) return;
        const currentChess = new Chess(fen);
        const result = simulateBotMathSolve(
          config.botStrength,
          challengePiece,
          currentChess.inCheck(),
          problem.answer
        );

        setBotThinking({
          phase: result.solved ? 'solved' : 'missed',
          piece: challengePiece,
          from: chosen.from,
          to: chosen.to,
          problem,
          botAnswer: result.botAnswer,
        });

        const t3 = window.setTimeout(() => {
          if (cancelled) return;
          setBotThinking(null);
          if (result.solved) {
            commitSuccessfulMove(
              chosen.from,
              chosen.to,
              promo,
              problem,
              1.1,
              true
            );
          } else {
            soundFx.wrong(config.soundEnabled);
            commitFailedAttempt(
              chosen.from,
              chosen.to,
              problem,
              'miss',
              String(result.botAnswer),
              true
            );
          }
        }, 850);
        timers.push(t3);
      }, 950);
      timers.push(t2);
    }, 450);
    timers.push(t1);

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [
    commitFailedAttempt,
    commitSuccessfulMove,
    config.botStrength,
    config.difficulty,
    config.soundEnabled,
    config.timerBaseSec,
    fen,
    gameOver,
    isBotTurn,
    pendingMove,
    pendingPromotion,
  ]);

  const handleResign = () => {
    if (gameOver) return;
    const loser = config.mode === 'bot' ? config.humanColor : turn;
    const winner = opponentColor(loser);
    setGameOver({
      winner,
      reason: 'resign',
      title: `${colorNamePt(winner)} vencem por desistência`,
      description: `${colorNamePt(loser)} abandonaram a partida.`,
    });
    soundFx.gameOver(config.soundEnabled);
  };

  const topColor: PlayerColor = orientation === 'w' ? 'b' : 'w';
  const bottomColor: PlayerColor = orientation;

  const renderPlayerStrip = (color: PlayerColor) => {
    const isBot = config.mode === 'bot' && color !== config.humanColor;
    const isActive = !gameOver && turn === color;
    const pStats = stats[color];
    const totalAttempts = pStats.correct + pStats.wrong + pStats.timeouts;
    const accuracy =
      totalAttempts > 0 ? Math.round((pStats.correct / totalAttempts) * 100) : null;

    const capturedPieces =
      color === 'w' ? captured.capturedByWhite : captured.capturedByBlack;
    const advantage =
      color === 'w' ? captured.materialDiff : -captured.materialDiff;

    return (
      <div className={`player-strip ${isActive ? 'player-strip-active' : ''}`}>
        <div className="player-strip-left">
          <div className={`player-avatar avatar-${color}`}>
            {isBot ? <Bot size={18} /> : <User size={18} />}
          </div>
          <div>
            <div className="player-name-row">
              <strong>
                {isBot
                  ? `Bot IA (${BOT_LABELS[config.botStrength]})`
                  : config.mode === 'bot'
                    ? `Você (${colorNamePt(color)})`
                    : `Jogador ${colorNamePt(color)}`}
              </strong>
              {isActive && (
                <span className="turn-pill">
                  {isBot ? 'Pensando...' : 'Sua vez'}
                </span>
              )}
            </div>
            <div className="captured-row">
              {capturedPieces.length > 0 ? (
                <>
                  <div className="captured-icons">
                    {capturedPieces.map((p, idx) => (
                      <span key={`${p}-${idx}`} className="captured-mini">
                        <ChessPiece
                          type={p}
                          color={opponentColor(color)}
                          size={18}
                        />
                      </span>
                    ))}
                  </div>
                  {advantage > 0 && (
                    <span className="material-adv">+{advantage}</span>
                  )}
                </>
              ) : (
                <span className="muted-tiny">Nenhuma captura ainda</span>
              )}
            </div>
          </div>
        </div>

        <div className="player-strip-stats">
          <span className="stat-chip stat-ok" title="Contas corretas">
            <CheckCircle2 size={13} /> {pStats.correct}
          </span>
          <span className="stat-chip stat-bad" title="Erros e tempos esgotados">
            <XCircle size={13} /> {pStats.wrong + pStats.timeouts}
          </span>
          {pStats.streak >= 2 && (
            <span className="stat-chip stat-streak" title="Sequência de acertos">
              <Flame size={13} /> {pStats.streak}
            </span>
          )}
          {accuracy !== null && (
            <span className="stat-acc" title="Taxa de acerto">
              {accuracy}%
            </span>
          )}
        </div>
      </div>
    );
  };

  const pendingHighlight = pendingMove
    ? { from: pendingMove.from, to: pendingMove.to }
    : botThinking?.from && botThinking?.to
      ? { from: botThinking.from, to: botThinking.to }
      : null;

  return (
    <div className="app-root">
      {/* Top Navbar */}
      <header className="topbar">
        <div className="brand">
          <div className="brand-logo">
            <Calculator size={20} />
          </div>
          <div>
            <h1>Xadrez Matemático</h1>
            <span className="brand-sub">
              Acerte a conta para mover • Errou, passa a vez
            </span>
          </div>
        </div>

        <div className="topbar-actions">
          <span className="mode-pill">
            {config.mode === 'bot'
              ? `IA ${BOT_LABELS[config.botStrength]}`
              : '2 Jogadores'}{' '}
            • {DIFFICULTY_LABELS[config.difficulty]} • {config.timerBaseSec}s
          </span>

          <button
            type="button"
            className="icon-btn"
            onClick={() =>
              setConfig((c) => ({ ...c, soundEnabled: !c.soundEnabled }))
            }
            title={config.soundEnabled ? 'Silenciar sons' : 'Ativar sons'}
            aria-label="Alternar som"
          >
            {config.soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
            title="Girar tabuleiro"
            aria-label="Girar tabuleiro"
          >
            <RotateCw size={18} />
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setShowRules(true)}
          >
            <HelpCircle size={16} /> Regras
          </button>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setShowSetup(true)}
          >
            <Settings2 size={16} /> Nova Partida
          </button>
        </div>
      </header>

      {/* Main Layout */}
      <main className="main-grid">
        {/* Left: Board Column */}
        <section className="board-column">
          {renderPlayerStrip(topColor)}

          {/* Live Bot Solving Banner */}
          {botThinking && (
            <div className={`bot-live-bar bot-phase-${botThinking.phase}`}>
              <Bot size={18} />
              {botThinking.phase === 'choosing' && (
                <span>Bot está escolhendo a jogada...</span>
              )}
              {botThinking.phase === 'solving' && botThinking.problem && (
                <span>
                  Bot tenta mover{' '}
                  <strong>
                    {PIECE_META[botThinking.piece!].name} ({botThinking.from}→
                    {botThinking.to})
                  </strong>{' '}
                  — resolvendo:{' '}
                  <code className="inline-expr">
                    {botThinking.problem.promptLabel
                      ? `${botThinking.problem.promptLabel} `
                      : ''}
                    {botThinking.problem.expression}
                  </code>
                </span>
              )}
              {botThinking.phase === 'solved' && botThinking.problem && (
                <span>
                  Bot acertou ({botThinking.botAnswer})! Movendo{' '}
                  <strong>{PIECE_META[botThinking.piece!].name}</strong>...
                </span>
              )}
              {botThinking.phase === 'missed' && botThinking.problem && (
                <span>
                  Bot errou! Respondeu <strong>{botThinking.botAnswer}</strong>{' '}
                  (era {botThinking.problem.answer}) — <strong>passou a vez!</strong>
                </span>
              )}
            </div>
          )}

          {/* Transient Status Banner */}
          {banner && !botThinking && (
            <div className={`status-banner banner-${banner.tone}`}>
              <span>{banner.text}</span>
            </div>
          )}

          <ChessBoard
            chess={chess}
            orientation={orientation}
            selectedSquare={selectedSquare}
            legalMoves={legalMoves}
            lastMove={lastMove}
            pendingHighlight={pendingHighlight}
            checkSquare={checkSquare}
            disabled={isBotTurn || Boolean(pendingMove) || Boolean(gameOver)}
            onSquareClick={handleSquareClick}
            onDropMove={attemptMove}
          />

          {renderPlayerStrip(bottomColor)}
        </section>

        {/* Right: Info & History Sidebar */}
        <aside className="sidebar">
          {/* Game Over Card */}
          {gameOver && (
            <div className="gameover-card">
              <div className="gameover-icon">
                <Trophy size={26} />
              </div>
              <h2>{gameOver.title}</h2>
              <p>{gameOver.description}</p>
              <div className="gameover-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => startNewGame(config)}
                >
                  <RefreshCw size={16} /> Revanche
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setShowSetup(true)}
                >
                  Configurar
                </button>
              </div>
            </div>
          )}

          {/* Piece Difficulty Quick Guide */}
          <div className="panel-card">
            <div className="panel-header">
              <span className="panel-title">
                <Crown size={16} /> Escala por Peça
              </span>
              <span className="panel-badge">
                {DIFFICULTY_LABELS[config.difficulty]}
              </span>
            </div>
            <div className="tier-mini-grid">
              {(['p', 'n', 'b', 'r', 'k', 'q'] as PieceType[]).map((type) => {
                const meta = PIECE_META[type];
                return (
                  <div key={type} className="tier-mini-item">
                    <ChessPiece type={type} color="w" size={22} />
                    <div className="tier-mini-info">
                      <span className="tier-mini-name">{meta.name}</span>
                      <span
                        className="tier-mini-lvl"
                        style={{ color: meta.badgeColor }}
                      >
                        {meta.tierLabel} • {config.timerBaseSec + meta.timeBonusSec}s
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* History Log */}
          <div className="panel-card history-card">
            <div className="panel-header">
              <span className="panel-title">
                <History size={16} /> Histórico da Partida
              </span>
              <span className="panel-count">{history.length} turnos</span>
            </div>

            <div className="history-list">
              {history.length === 0 ? (
                <div className="history-empty">
                  <BookOpen size={24} />
                  <p>
                    Clique ou arraste uma peça no tabuleiro para iniciar o
                    primeiro desafio matemático.
                  </p>
                </div>
              ) : (
                history.map((item) => (
                  <div
                    key={item.id}
                    className={`history-row ${
                      item.type === 'move' ? 'hist-ok' : 'hist-fail'
                    }`}
                  >
                    <span className="hist-num">#{item.moveNumber}</span>
                    <span className={`hist-color-dot dot-${item.color}`} />
                    <div className="hist-body">
                      {item.type === 'move' ? (
                        <>
                          <div className="hist-main">
                            <strong>{item.san}</strong>
                            <span className="hist-piece">
                              {PIECE_META[item.piece].name}
                              {item.isBot ? ' (Bot)' : ''}
                            </span>
                            <span className="hist-time">{item.elapsedSec}s</span>
                          </div>
                          <div className="hist-math">
                            {item.promptLabel ? `${item.promptLabel} ` : ''}
                            {item.expression} = <strong>{item.answer}</strong>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="hist-main hist-miss-title">
                            <SkipForward size={13} />
                            <strong>
                              {item.causedKingLoss
                                ? 'Xeque Fatal!'
                                : item.type === 'timeout'
                                  ? 'Tempo esgotado'
                                  : 'Passou a vez'}
                            </strong>
                            <span className="hist-piece">
                              {PIECE_META[item.piece].name}{' '}
                              {item.attemptedFrom}→{item.attemptedTo}
                            </span>
                          </div>
                          <div className="hist-math">
                            {item.expression} ={' '}
                            <strong>{item.expectedAnswer}</strong>
                            {item.givenAnswer
                              ? ` (resp: ${item.givenAnswer})`
                              : ''}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
              <div ref={historyEndRef} />
            </div>
          </div>

          {/* Quick Controls */}
          <div className="sidebar-footer-actions">
            <button
              type="button"
              className="btn btn-ghost full-width"
              onClick={() => startNewGame(config)}
            >
              <RefreshCw size={15} /> Reiniciar
            </button>
            <button
              type="button"
              className="btn btn-danger-outline full-width"
              onClick={handleResign}
              disabled={Boolean(gameOver)}
            >
              <Flag size={15} /> Desistir
            </button>
          </div>
        </aside>
      </main>

      {/* Modals */}
      {pendingPromotion && (
        <PromotionModal
          color={turn}
          onSelect={(promoPiece) =>
            initiateMoveChallenge(
              pendingPromotion.from,
              pendingPromotion.to,
              promoPiece
            )
          }
          onCancel={() => setPendingPromotion(null)}
        />
      )}

      {pendingMove && (
        <MathChallengeModal
          pending={pendingMove}
          soundEnabled={config.soundEnabled}
          onSuccess={(elapsedSec) =>
            commitSuccessfulMove(
              pendingMove.from,
              pendingMove.to,
              pendingMove.promotion,
              pendingMove.problem,
              elapsedSec,
              false
            )
          }
          onFail={(reason, givenAnswer) =>
            commitFailedAttempt(
              pendingMove.from,
              pendingMove.to,
              pendingMove.problem,
              reason,
              givenAnswer,
              false
            )
          }
        />
      )}

      {showSetup && (
        <SetupModal
          currentConfig={config}
          canClose={true}
          onStart={startNewGame}
          onClose={() => setShowSetup(false)}
        />
      )}

      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
    </div>
  );
}

export default App;
