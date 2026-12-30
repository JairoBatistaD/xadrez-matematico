import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  Bot,
  BookOpen,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Flame,
  Flag,
  Globe,
  HelpCircle,
  History,
  LogOut,
  RefreshCw,
  RotateCw,
  Settings2,
  SkipForward,
  Smile,
  Trophy,
  User,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  XCircle,
  Zap,
} from 'lucide-react';
import type {
  BotThinkingState,
  GameConfig,
  GameOverInfo,
  OnlineMessage,
  OnlineRoomInfo,
  OpponentSolvingState,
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
  getCheckingAttackers,
  getKingSquare,
  getLegalMovesForSquare,
  getPositionKey,
  isPromotionMove,
  opponentColor,
  tryPassTurn,
} from './engine/chessEngine';
import { PIECE_META, generateMathProblem } from './engine/mathGenerator';
import { chooseBotMove, simulateBotMathSolve } from './engine/chessAI';
import {
  OnlineRoomClient,
  buildInviteUrl,
  clearInviteCodeFromUrl,
  generateRoomCode,
  readInviteCodeFromUrl,
} from './engine/onlineRoom';
import { soundFx } from './engine/sound';
import { computeBoardMoods, type FunnyEvent } from './engine/pieceMoods';
import { ChessBoard, type MovingPieceAnim } from './components/ChessBoard';
import { type CaptureEffect } from './components/CaptureEffectOverlay';
import {
  ComboOverlay,
  type ComboBannerState,
} from './components/ComboOverlay';
import { GameOverCutsceneModal } from './components/GameOverCutsceneModal';
import { StartModeModal } from './components/StartModeModal';
import {
  MatchStartOverlay,
  type MatchStartBannerState,
} from './components/MatchStartOverlay';
import { ChessPiece } from './components/ChessPiece';
import { MathChallengeModal } from './components/MathChallengeModal';
import { PromotionModal } from './components/PromotionModal';
import { SetupModal } from './components/SetupModal';
import { RulesModal } from './components/RulesModal';
import {
  OnlineRoomModal,
  type HostRoomRequest,
} from './components/OnlineRoomModal';

const INITIAL_FEN = new Chess().fen();

const EMPTY_STATS = (): Record<PlayerColor, PlayerStats> => ({
  w: { correct: 0, wrong: 0, timeouts: 0, streak: 0, bestStreak: 0 },
  b: { correct: 0, wrong: 0, timeouts: 0, streak: 0, bestStreak: 0 },
});

const DEFAULT_CONFIG: GameConfig = {
  mode: 'bot',
  variant: 'math',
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
  const [opponentSolving, setOpponentSolving] =
    useState<OpponentSolvingState | null>(null);
  const [history, setHistory] = useState<TurnRecord[]>([]);
  const [stats, setStats] = useState<Record<PlayerColor, PlayerStats>>(
    EMPTY_STATS
  );
  const [gameOver, setGameOver] = useState<GameOverInfo | null>(null);
  const [banner, setBanner] = useState<{
    tone: 'info' | 'success' | 'danger';
    text: string;
  } | null>(null);

  // Online 1v1 state
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomInfo | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [initialInviteCode, setInitialInviteCode] = useState<string | null>(
    () => readInviteCodeFromUrl()
  );
  const [showOnlineModal, setShowOnlineModal] = useState<boolean>(
    () => readInviteCodeFromUrl() !== null
  );
  const [copiedRoomLink, setCopiedRoomLink] = useState<boolean>(false);

  const [showStartScreen, setShowStartScreen] = useState<boolean>(
    () => readInviteCodeFromUrl() === null
  );
  const [showSetup, setShowSetup] = useState<boolean>(false);
  const [showRules, setShowRules] = useState<boolean>(false);
  const [showCutscene, setShowCutscene] = useState<boolean>(false);
  const [funnyMode, setFunnyMode] = useState<boolean>(true);
  const [funnyEvent, setFunnyEvent] = useState<FunnyEvent | null>(null);
  const [captureEffect, setCaptureEffect] = useState<CaptureEffect | null>(null);
  const [movingAnims, setMovingAnims] = useState<MovingPieceAnim[]>([]);
  const [captureStreak, setCaptureStreak] = useState<Record<PlayerColor, number>>({
    w: 0,
    b: 0,
  });
  const [comboBanner, setComboBanner] = useState<ComboBannerState | null>(null);
  const [matchStartBanner, setMatchStartBanner] =
    useState<MatchStartBannerState | null>(null);

  const recordIdRef = useRef<number>(1);
  const funnyTimerRef = useRef<number | null>(null);
  const captureTimerRef = useRef<number | null>(null);
  const captureDelayTimerRef = useRef<number | null>(null);
  const moveAnimTimerRef = useRef<number | null>(null);
  const comboTimerRef = useRef<number | null>(null);
  const matchStartTimerRef = useRef<number | null>(null);
  const cutsceneTimerRef = useRef<number | null>(null);
  const captureStreakRef = useRef<Record<PlayerColor, number>>({ w: 0, b: 0 });
  const funnyModeRef = useRef<boolean>(funnyMode);

  useEffect(() => {
    funnyModeRef.current = funnyMode;
  }, [funnyMode]);

  const triggerMoveAnims = useCallback((anims: MovingPieceAnim[]) => {
    if (moveAnimTimerRef.current !== null) {
      window.clearTimeout(moveAnimTimerRef.current);
    }
    setMovingAnims(anims);
    moveAnimTimerRef.current = window.setTimeout(() => {
      setMovingAnims([]);
      moveAnimTimerRef.current = null;
    }, 460);
  }, []);

  const triggerComboBanner = useCallback((combo: Omit<ComboBannerState, 'id'>) => {
    if (comboTimerRef.current !== null) {
      window.clearTimeout(comboTimerRef.current);
    }
    setComboBanner({ ...combo, id: Date.now() });
    comboTimerRef.current = window.setTimeout(() => {
      setComboBanner(null);
      comboTimerRef.current = null;
    }, 2400);
  }, []);

  const triggerMatchStart = useCallback(
    (
      variant: GameConfig['variant'],
      mode: GameConfig['mode'],
      subtitle = 'BRANCAS COMEÇAM!',
      soundOn = configRef.current.soundEnabled
    ) => {
      if (matchStartTimerRef.current !== null) {
        window.clearTimeout(matchStartTimerRef.current);
      }
      setMatchStartBanner({
        id: Date.now(),
        variant,
        mode,
        subtitle,
      });
      soundFx.matchStart(soundOn);
      matchStartTimerRef.current = window.setTimeout(() => {
        setMatchStartBanner(null);
        matchStartTimerRef.current = null;
      }, 2050);
    },
    []
  );

  const triggerCaptureEffect = useCallback(
    (fx: Omit<CaptureEffect, 'id'>) => {
      if (!funnyModeRef.current) return;
      if (captureDelayTimerRef.current !== null) {
        window.clearTimeout(captureDelayTimerRef.current);
      }
      if (captureTimerRef.current !== null) {
        window.clearTimeout(captureTimerRef.current);
      }
      // Small delay so the piece visibly arrives before the punch/kick hits!
      captureDelayTimerRef.current = window.setTimeout(() => {
        setCaptureEffect({ ...fx, id: Date.now() });
        captureTimerRef.current = window.setTimeout(() => {
          setCaptureEffect(null);
          captureTimerRef.current = null;
        }, 1100);
      }, 160);
    },
    []
  );

  const triggerFunnyEvent = useCallback((ev: Omit<FunnyEvent, 'id'>) => {
    if (funnyTimerRef.current !== null) {
      window.clearTimeout(funnyTimerRef.current);
    }
    setFunnyEvent({ ...ev, id: Date.now() });
    funnyTimerRef.current = window.setTimeout(() => {
      setFunnyEvent(null);
      funnyTimerRef.current = null;
    }, 2800);
  }, []);
  const positionCountsRef = useRef<Map<string, number>>(
    new Map([[getPositionKey(INITIAL_FEN), 1]])
  );
  const historyEndRef = useRef<HTMLDivElement>(null);

  // Refs for stable access inside WebRTC callbacks
  const onlineClientRef = useRef<OnlineRoomClient | null>(null);
  const onlineRoomRef = useRef<OnlineRoomInfo | null>(null);
  const fenRef = useRef<string>(fen);
  const configRef = useRef<GameConfig>(config);
  const pendingHostSetupRef = useRef<{
    variant: GameConfig['variant'];
    difficulty: GameConfig['difficulty'];
    timerBaseSec: GameConfig['timerBaseSec'];
  } | null>(null);

  useEffect(() => {
    onlineRoomRef.current = onlineRoom;
  }, [onlineRoom]);

  useEffect(() => {
    fenRef.current = fen;
  }, [fen]);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  // Cleanup WebRTC peer on unmount
  useEffect(() => {
    return () => {
      onlineClientRef.current?.destroy();
      onlineClientRef.current = null;
    };
  }, []);

  const chess = useMemo(() => new Chess(fen), [fen]);
  const isClassic = config.variant === 'classic';
  const turn = chess.turn();
  const inCheck = chess.inCheck();
  const checkSquare = inCheck ? getKingSquare(chess, turn) : null;
  const captured = useMemo(() => getCapturedPieces(chess), [chess]);
  const pieceMoods = useMemo(
    () => (funnyMode ? computeBoardMoods(chess, orientation, funnyEvent) : undefined),
    [chess, funnyEvent, funnyMode, orientation]
  );

  const isBotTurn =
    config.mode === 'bot' && !gameOver && turn !== config.humanColor;

  const isOnlineBlocked =
    config.mode === 'online' &&
    (!onlineRoom ||
      onlineRoom.status !== 'connected' ||
      turn !== onlineRoom.myColor);

  const boardLocked =
    isBotTurn || isOnlineBlocked || Boolean(pendingMove) || Boolean(gameOver);

  const legalMoves = useMemo(() => {
    if (!selectedSquare || boardLocked) return [];
    return getLegalMovesForSquare(chess, selectedSquare);
  }, [chess, selectedSquare, boardLocked]);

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

  const resetBoardState = useCallback((nextOrientation: PlayerColor) => {
    const freshFen = new Chess().fen();
    setFen(freshFen);
    fenRef.current = freshFen;
    setOrientation(nextOrientation);
    setSelectedSquare(null);
    setLastMove(null);
    setPendingPromotion(null);
    setPendingMove(null);
    setBotThinking(null);
    setOpponentSolving(null);
    setFunnyEvent(null);
    setCaptureEffect(null);
    setMovingAnims([]);
    captureStreakRef.current = { w: 0, b: 0 };
    setCaptureStreak({ w: 0, b: 0 });
    setComboBanner(null);
    if (cutsceneTimerRef.current !== null) {
      window.clearTimeout(cutsceneTimerRef.current);
      cutsceneTimerRef.current = null;
    }
    setShowCutscene(false);
    setHistory([]);
    setStats(EMPTY_STATS());
    setGameOver(null);
    recordIdRef.current = 1;
    positionCountsRef.current = new Map([[getPositionKey(freshFen), 1]]);
  }, []);

  const disconnectOnline = useCallback(() => {
    onlineClientRef.current?.destroy();
    onlineClientRef.current = null;
    setOnlineRoom(null);
    onlineRoomRef.current = null;
    setOpponentSolving(null);
    setOnlineError(null);
  }, []);

  const startNewGame = useCallback(
    (newConfig: GameConfig) => {
      if (newConfig.mode !== 'online') {
        disconnectOnline();
      }
      setConfig(newConfig);
      configRef.current = newConfig;
      resetBoardState(newConfig.mode === 'bot' ? newConfig.humanColor : 'w');
      setBanner(null);
      setShowSetup(false);
      triggerMatchStart(
        newConfig.variant,
        newConfig.mode,
        newConfig.mode === 'bot' && newConfig.humanColor === 'b'
          ? 'BOT COMEÇA DE BRANCAS!'
          : 'BRANCAS COMEÇAM!',
        newConfig.soundEnabled
      );
    },
    [disconnectOnline, resetBoardState, triggerMatchStart]
  );

  const commitSuccessfulMove = useCallback(
    (
      from: Square,
      to: Square,
      promotion: Exclude<PieceType, 'p' | 'k'> | undefined,
      piece: PieceType,
      problem?: PendingMove['problem'],
      elapsedSec?: number,
      options?: { isBot?: boolean; isRemote?: boolean }
    ) => {
      const activeConfig = configRef.current;
      const nextChess = new Chess(fenRef.current);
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
      fenRef.current = nextFen;
      setLastMove({ from, to });
      setSelectedSquare(null);
      setPendingMove(null);
      setOpponentSolving(null);

      // Smooth point-to-point slide animation (including castling rook!)
      const animId = Date.now();
      const anims: MovingPieceAnim[] = [
        { id: animId, from, to, isKnight: moveResult.piece === 'n' },
      ];
      if (moveResult.flags.includes('k')) {
        anims.push({
          id: animId + 1,
          from: movingColor === 'w' ? 'h1' : 'h8',
          to: movingColor === 'w' ? 'f1' : 'f8',
          isKnight: false,
        });
      } else if (moveResult.flags.includes('q')) {
        anims.push({
          id: animId + 1,
          from: movingColor === 'w' ? 'a1' : 'a8',
          to: movingColor === 'w' ? 'd1' : 'd8',
          isKnight: false,
        });
      }
      triggerMoveAnims(anims);

      triggerFunnyEvent({
        type: moveResult.captured ? 'capture' : 'move_ok',
        square: to,
        piece,
        color: movingColor,
      });

      if (moveResult.captured) {
        triggerCaptureEffect({
          square: to,
          attacker: moveResult.piece,
          attackerColor: movingColor,
          victim: moveResult.captured,
          victimColor: opponentColor(movingColor),
        });

        // Strict capture combo: 3+ captures in a row WITHOUT losing a piece in between!
        // Losing a piece resets the victim side's streak immediately.
        const victimColor = opponentColor(movingColor);
        const nextStreak = captureStreakRef.current[movingColor] + 1;
        captureStreakRef.current = {
          ...captureStreakRef.current,
          [movingColor]: nextStreak,
          [victimColor]: 0,
        };
        setCaptureStreak({ ...captureStreakRef.current });

        if (nextStreak >= 3) {
          const room = onlineRoomRef.current;
          const playerLabel = options?.isBot
            ? 'BOT IA'
            : activeConfig.mode === 'online' && room
              ? (options?.isRemote ? room.opponentName : room.myName).toUpperCase()
              : colorNamePt(movingColor).toUpperCase();
          window.setTimeout(() => {
            triggerComboBanner({
              count: nextStreak,
              color: movingColor,
              playerLabel,
            });
            soundFx.combo(activeConfig.soundEnabled, nextStreak);
          }, 190);
        }
      } else if (captureStreakRef.current[movingColor] !== 0) {
        captureStreakRef.current = {
          ...captureStreakRef.current,
          [movingColor]: 0,
        };
        setCaptureStreak({ ...captureStreakRef.current });
      }

      // Broadcast to online opponent if this was our local move
      if (activeConfig.mode === 'online' && !options?.isRemote) {
        onlineClientRef.current?.send({
          type: 'move_committed',
          from,
          to,
          piece,
          promotion,
          problem,
          elapsedSec,
        });
      }

      if (problem) {
        updatePlayerStats(movingColor, 'correct');
      }

      setHistory((prev) => [
        ...prev,
        {
          id: recordIdRef.current++,
          moveNumber: fullmoveNum,
          color: movingColor,
          type: 'move',
          san: moveResult.san,
          piece,
          expression: problem?.expression,
          promptLabel: problem?.promptLabel,
          answer: problem?.answer,
          elapsedSec,
          isBot: options?.isBot,
        },
      ]);

      const over = evaluateGameOver(nextChess, positionCountsRef.current);
      if (over) {
        setGameOver(over);
        // Play move/capture sound immediately so the final move is clearly seen & heard first
        if (moveResult.captured) {
          if (funnyModeRef.current) {
            soundFx.captureAttack(activeConfig.soundEnabled, moveResult.piece);
          } else {
            soundFx.capture(activeConfig.soundEnabled);
          }
        } else {
          soundFx.move(activeConfig.soundEnabled);
        }

        if (over.reason === 'stalemate' || over.reason === 'checkmate') {
          const delayMs =
            moveResult.captured && funnyModeRef.current ? 1200 : 850;
          if (cutsceneTimerRef.current !== null) {
            window.clearTimeout(cutsceneTimerRef.current);
          }
          cutsceneTimerRef.current = window.setTimeout(() => {
            setShowCutscene(true);
            if (over.reason === 'stalemate') {
              soundFx.drown(activeConfig.soundEnabled);
            } else {
              soundFx.checkmateKO(activeConfig.soundEnabled);
            }
            cutsceneTimerRef.current = null;
          }, delayMs);
        } else {
          soundFx.gameOver(activeConfig.soundEnabled);
        }
        setBanner({ tone: 'success', text: over.title });
      } else {
        if (nextChess.inCheck()) {
          soundFx.check(activeConfig.soundEnabled);
          setBanner({
            tone: 'danger',
            text:
              activeConfig.variant === 'classic'
                ? `Xeque em ${colorNamePt(nextChess.turn())}!`
                : `Xeque em ${colorNamePt(nextChess.turn())}! Acerte a próxima conta para salvar o Rei.`,
          });
        } else {
          if (moveResult.captured) {
            if (funnyModeRef.current) {
              soundFx.captureAttack(activeConfig.soundEnabled, moveResult.piece);
            } else {
              soundFx.capture(activeConfig.soundEnabled);
            }
          } else {
            soundFx.move(activeConfig.soundEnabled);
          }
          setBanner(null);
        }

        if (activeConfig.mode === 'pvp' && activeConfig.autoFlipPvp) {
          setOrientation(nextChess.turn());
        }
      }
    },
    [recordPosition, updatePlayerStats]
  );

  const commitFailedAttempt = useCallback(
    (
      from: Square,
      to: Square,
      problem: PendingMove['problem'],
      reason: 'miss' | 'timeout',
      givenAnswer?: string,
      options?: { isBot?: boolean; isRemote?: boolean }
    ) => {
      const activeConfig = configRef.current;
      const nextChess = new Chess(fenRef.current);
      const failingColor = nextChess.turn();
      const fullmoveNum = nextChess.moveNumber();
      const passResult = tryPassTurn(nextChess);

      setSelectedSquare(null);
      setPendingMove(null);
      setOpponentSolving(null);

      triggerFunnyEvent({
        type: reason,
        square: from,
        piece: problem.piece,
        color: failingColor,
      });

      // Missing a math challenge breaks that player's capture combo streak
      if (captureStreakRef.current[failingColor] !== 0) {
        captureStreakRef.current = {
          ...captureStreakRef.current,
          [failingColor]: 0,
        };
        setCaptureStreak({ ...captureStreakRef.current });
      }

      // Broadcast to online opponent if this was our local miss/timeout
      if (activeConfig.mode === 'online' && !options?.isRemote) {
        onlineClientRef.current?.send({
          type: 'turn_failed',
          from,
          to,
          problem,
          reason,
          givenAnswer,
        });
      }

      updatePlayerStats(failingColor, reason === 'timeout' ? 'timeout' : 'wrong');

      if (!passResult.ok) {
        const attackers = getCheckingAttackers(nextChess, failingColor);
        const over = createKingUndefendedGameOver(
          failingColor,
          reason,
          attackers
        );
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
            isBot: options?.isBot,
            causedKingLoss: true,
          },
        ]);
        setGameOver(over);
        if (cutsceneTimerRef.current !== null) {
          window.clearTimeout(cutsceneTimerRef.current);
        }
        cutsceneTimerRef.current = window.setTimeout(() => {
          setShowCutscene(true);
          soundFx.checkmateKO(activeConfig.soundEnabled);
          cutsceneTimerRef.current = null;
        }, 800);
        setBanner({ tone: 'danger', text: over.title });
        return;
      }

      recordPosition(passResult.newFen);
      setFen(passResult.newFen);
      fenRef.current = passResult.newFen;

      if (options?.isRemote) {
        soundFx.wrong(activeConfig.soundEnabled, funnyModeRef.current);
      }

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
          isBot: options?.isBot,
        },
      ]);

      const over = evaluateGameOver(nextChess, positionCountsRef.current);
      if (over) {
        setGameOver(over);
        soundFx.gameOver(activeConfig.soundEnabled);
        setBanner({ tone: 'info', text: over.title });
      } else {
        const room = onlineRoomRef.current;
        const who = options?.isBot
          ? 'O Bot'
          : activeConfig.mode === 'online' && room
            ? options?.isRemote
              ? room.opponentName
              : room.myName
            : colorNamePt(failingColor);
        const why =
          reason === 'timeout' ? 'estourou o tempo' : 'errou a conta';
        setBanner({
          tone: 'danger',
          text: `${who} ${why} (${problem.expression} = ${problem.answer}) e passou a vez!`,
        });

        if (activeConfig.mode === 'pvp' && activeConfig.autoFlipPvp) {
          setOrientation(nextChess.turn());
        }
      }
    },
    [recordPosition, updatePlayerStats]
  );

  // Incoming WebRTC message handler
  const handleOnlineMessage = useCallback(
    (msg: OnlineMessage) => {
      const room = onlineRoomRef.current;
      const activeConfig = configRef.current;

      switch (msg.type) {
        case 'hello': {
          // Host receives guest greeting -> send welcome & start match
          if (!room || room.role !== 'host') return;
          const setup = pendingHostSetupRef.current ?? {
            variant: activeConfig.variant,
            difficulty: activeConfig.difficulty,
            timerBaseSec: activeConfig.timerBaseSec,
          };
          const guestColor = opponentColor(room.myColor);

          onlineClientRef.current?.send({
            type: 'welcome',
            hostName: room.myName,
            guestColor,
            variant: setup.variant,
            difficulty: setup.difficulty,
            timerBaseSec: setup.timerBaseSec,
          });

          const connectedRoom: OnlineRoomInfo = {
            ...room,
            status: 'connected',
            opponentName: msg.name || 'Desafiante',
            rematchState: 'none',
          };
          setOnlineRoom(connectedRoom);
          onlineRoomRef.current = connectedRoom;

          const nextConfig: GameConfig = {
            ...activeConfig,
            mode: 'online',
            variant: setup.variant,
            difficulty: setup.difficulty,
            timerBaseSec: setup.timerBaseSec,
            humanColor: room.myColor,
          };
          setConfig(nextConfig);
          configRef.current = nextConfig;
          resetBoardState(room.myColor);
          setShowOnlineModal(false);
          setShowSetup(false);
          setBanner({
            tone: 'success',
            text: `${connectedRoom.opponentName} entrou na sala ${room.code}! Partida iniciada.`,
          });
          triggerMatchStart(
            nextConfig.variant,
            'online',
            `${room.myName.toUpperCase()} VS ${connectedRoom.opponentName.toUpperCase()}`,
            activeConfig.soundEnabled
          );
          break;
        }

        case 'welcome': {
          // Guest receives host config -> start match
          if (!room || room.role !== 'guest') return;
          clearInviteCodeFromUrl();
          setInitialInviteCode(null);

          const connectedRoom: OnlineRoomInfo = {
            ...room,
            status: 'connected',
            myColor: msg.guestColor,
            opponentName: msg.hostName || 'Anfitrião',
            rematchState: 'none',
          };
          setOnlineRoom(connectedRoom);
          onlineRoomRef.current = connectedRoom;

          const nextConfig: GameConfig = {
            ...activeConfig,
            mode: 'online',
            variant: msg.variant ?? 'math',
            difficulty: msg.difficulty,
            timerBaseSec: msg.timerBaseSec,
            humanColor: msg.guestColor,
          };
          setConfig(nextConfig);
          configRef.current = nextConfig;
          resetBoardState(msg.guestColor);
          setShowOnlineModal(false);
          setShowSetup(false);
          setBanner({
            tone: 'success',
            text: `Conectado à sala ${room.code} contra ${connectedRoom.opponentName}! Você joga de ${colorNamePt(msg.guestColor)}.`,
          });
          triggerMatchStart(
            nextConfig.variant,
            'online',
            `${connectedRoom.opponentName.toUpperCase()} VS ${room.myName.toUpperCase()}`,
            activeConfig.soundEnabled
          );
          break;
        }

        case 'room_full': {
          disconnectOnline();
          setOnlineError('Esta sala já está cheia (2 jogadores conectados).');
          setShowOnlineModal(true);
          break;
        }

        case 'solving_start': {
          setOpponentSolving({
            piece: msg.piece,
            from: msg.from,
            to: msg.to,
            expression: msg.expression,
            promptLabel: msg.promptLabel,
          });
          break;
        }

        case 'move_committed': {
          commitSuccessfulMove(
            msg.from,
            msg.to,
            msg.promotion,
            msg.piece,
            msg.problem,
            msg.elapsedSec,
            { isRemote: true }
          );
          break;
        }

        case 'turn_failed': {
          commitFailedAttempt(
            msg.from,
            msg.to,
            msg.problem,
            msg.reason,
            msg.givenAnswer,
            { isRemote: true }
          );
          break;
        }

        case 'resign': {
          const winner = opponentColor(msg.color);
          setOpponentSolving(null);
          setGameOver({
            winner,
            reason: 'resign',
            title: `${colorNamePt(winner)} vencem por desistência`,
            description: `${room?.opponentName ?? colorNamePt(msg.color)} abandonou a partida.`,
          });
          soundFx.gameOver(activeConfig.soundEnabled);
          break;
        }

        case 'rematch_request': {
          setOnlineRoom((prev) =>
            prev ? { ...prev, rematchState: 'received' } : prev
          );
          setBanner({
            tone: 'info',
            text: `${room?.opponentName ?? 'Seu oponente'} pediu revanche!`,
          });
          break;
        }

        case 'rematch_accept': {
          if (!room) return;
          const nextMyColor =
            room.role === 'host'
              ? msg.newHostColor
              : opponentColor(msg.newHostColor);
          const updatedRoom: OnlineRoomInfo = {
            ...room,
            myColor: nextMyColor,
            rematchState: 'none',
          };
          setOnlineRoom(updatedRoom);
          onlineRoomRef.current = updatedRoom;
          resetBoardState(nextMyColor);
          setBanner({
            tone: 'success',
            text: `Revanche iniciada! Agora você joga de ${colorNamePt(nextMyColor)}.`,
          });
          triggerMatchStart(
            activeConfig.variant,
            'online',
            `REVANCHE! VOCÊ É ${colorNamePt(nextMyColor).toUpperCase()}`,
            activeConfig.soundEnabled
          );
          break;
        }
      }
    },
    [
      commitFailedAttempt,
      commitSuccessfulMove,
      disconnectOnline,
      resetBoardState,
    ]
  );

  const createOnlineClient = useCallback(
    (onConnected?: () => void) => {
      onlineClientRef.current?.destroy();
      const client = new OnlineRoomClient({
        onMessage: handleOnlineMessage,
        onPeerConnected: () => {
          onConnected?.();
        },
        onPeerDisconnected: (reason) => {
          setOpponentSolving(null);
          setOnlineRoom((prev) =>
            prev ? { ...prev, status: 'disconnected' } : prev
          );
          setBanner({
            tone: 'danger',
            text: reason || 'Conexão com o oponente encerrada.',
          });
        },
        onError: (msg) => {
          setOnlineError(msg);
        },
      });
      onlineClientRef.current = client;
      return client;
    },
    [handleOnlineMessage]
  );

  const handleCreateRoom = useCallback(
    async (req: HostRoomRequest) => {
      setOnlineError(null);
      const chosenColor: PlayerColor =
        req.colorChoice === 'random'
          ? Math.random() < 0.5
            ? 'w'
            : 'b'
          : req.colorChoice;

      pendingHostSetupRef.current = {
        variant: req.variant,
        difficulty: req.difficulty,
        timerBaseSec: req.timerBaseSec,
      };

      const initialCode = generateRoomCode();
      const creatingRoom: OnlineRoomInfo = {
        code: initialCode,
        role: 'host',
        status: 'creating',
        myColor: chosenColor,
        myName: req.playerName,
        opponentName: 'Aguardando...',
        rematchState: 'none',
      };
      setOnlineRoom(creatingRoom);
      onlineRoomRef.current = creatingRoom;

      const client = createOnlineClient();
      try {
        let finalCode: string;
        try {
          finalCode = await client.hostRoom(initialCode);
        } catch {
          const retryCode = generateRoomCode();
          finalCode = await client.hostRoom(retryCode);
        }

        const waitingRoom: OnlineRoomInfo = {
          ...creatingRoom,
          code: finalCode,
          status: 'waiting',
        };
        setOnlineRoom(waitingRoom);
        onlineRoomRef.current = waitingRoom;
      } catch (err) {
        disconnectOnline();
        setOnlineError(
          err instanceof Error ? err.message : 'Erro ao criar a sala.'
        );
      }
    },
    [createOnlineClient, disconnectOnline]
  );

  const handleJoinRoom = useCallback(
    async (code: string, playerName: string) => {
      setOnlineError(null);
      const joiningRoom: OnlineRoomInfo = {
        code,
        role: 'guest',
        status: 'joining',
        myColor: 'b',
        myName: playerName,
        opponentName: 'Anfitrião',
        rematchState: 'none',
      };
      setOnlineRoom(joiningRoom);
      onlineRoomRef.current = joiningRoom;

      const client = createOnlineClient(() => {
        client.send({ type: 'hello', name: playerName });
      });

      try {
        await client.joinRoom(code);
      } catch (err) {
        disconnectOnline();
        setOnlineError(
          err instanceof Error ? err.message : 'Não foi possível entrar na sala.'
        );
      }
    },
    [createOnlineClient, disconnectOnline]
  );

  const handleLeaveOnlineRoom = useCallback(() => {
    disconnectOnline();
    startNewGame({ ...configRef.current, mode: 'bot' });
    setBanner({ tone: 'info', text: 'Você saiu da sala online.' });
  }, [disconnectOnline, startNewGame]);

  const handleRequestRematch = useCallback(() => {
    if (!onlineRoom || onlineRoom.status !== 'connected') return;
    if (onlineRoom.rematchState === 'received') {
      // Accept opponent's rematch request & swap colors
      const currentHostColor =
        onlineRoom.role === 'host'
          ? onlineRoom.myColor
          : opponentColor(onlineRoom.myColor);
      const newHostColor = opponentColor(currentHostColor);
      onlineClientRef.current?.send({
        type: 'rematch_accept',
        newHostColor,
      });
      const nextMyColor =
        onlineRoom.role === 'host'
          ? newHostColor
          : opponentColor(newHostColor);
      const updated: OnlineRoomInfo = {
        ...onlineRoom,
        myColor: nextMyColor,
        rematchState: 'none',
      };
      setOnlineRoom(updated);
      onlineRoomRef.current = updated;
      resetBoardState(nextMyColor);
      setBanner({
        tone: 'success',
        text: `Revanche iniciada! Agora você joga de ${colorNamePt(nextMyColor)}.`,
      });
      triggerMatchStart(
        configRef.current.variant,
        'online',
        `REVANCHE! VOCÊ É ${colorNamePt(nextMyColor).toUpperCase()}`,
        configRef.current.soundEnabled
      );
      return;
    }

    onlineClientRef.current?.send({ type: 'rematch_request' });
    setOnlineRoom((prev) => (prev ? { ...prev, rematchState: 'sent' } : prev));
  }, [onlineRoom, resetBoardState]);

  const handleCopyActiveLink = async () => {
    if (!onlineRoom) return;
    const link = buildInviteUrl(onlineRoom.code);
    try {
      await navigator.clipboard.writeText(link);
      setCopiedRoomLink(true);
      window.setTimeout(() => setCopiedRoomLink(false), 1800);
    } catch {
      // ignore
    }
  };

  // Trigger a human move attempt -> immediate in Classic mode, math challenge in Math mode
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

      // Classic Chess mode: execute move immediately without math!
      if (config.variant === 'classic') {
        setPendingPromotion(null);
        setSelectedSquare(null);
        commitSuccessfulMove(from, to, promotion, challengePiece);
        return;
      }

      const problem = generateMathProblem(
        challengePiece,
        config.difficulty,
        config.timerBaseSec
      );

      if (config.mode === 'online' && onlineRoom?.status === 'connected') {
        onlineClientRef.current?.send({
          type: 'solving_start',
          piece: challengePiece,
          from,
          to,
          expression: problem.expression,
          promptLabel: problem.promptLabel,
        });
      }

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
    [
      chess,
      commitSuccessfulMove,
      config.difficulty,
      config.mode,
      config.timerBaseSec,
      config.variant,
      onlineRoom?.status,
    ]
  );

  const attemptMove = useCallback(
    (from: Square, to: Square) => {
      if (boardLocked) return;
      const moves = getLegalMovesForSquare(chess, from);
      const isLegal = moves.some((m) => m.to === to);
      if (!isLegal) return;

      if (isPromotionMove(chess, from, to)) {
        setPendingPromotion({ from, to });
        return;
      }

      initiateMoveChallenge(from, to);
    },
    [boardLocked, chess, initiateMoveChallenge]
  );

  const handleSquareClick = useCallback(
    (square: Square) => {
      if (boardLocked || pendingPromotion) return;

      const clickedPiece = chess.get(square);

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

      if (clickedPiece && clickedPiece.color === chess.turn()) {
        setSelectedSquare(square);
      } else {
        setSelectedSquare(null);
      }
    },
    [
      attemptMove,
      boardLocked,
      chess,
      legalMoves,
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

      // In Classic mode, Bot plays directly without solving math!
      if (config.variant === 'classic') {
        setBotThinking(null);
        commitSuccessfulMove(
          chosen.from,
          chosen.to,
          promo,
          challengePiece,
          undefined,
          undefined,
          { isBot: true }
        );
        return;
      }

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
              challengePiece,
              problem,
              1.1,
              { isBot: true }
            );
          } else {
            soundFx.wrong(config.soundEnabled, funnyModeRef.current);
            commitFailedAttempt(
              chosen.from,
              chosen.to,
              problem,
              'miss',
              String(result.botAnswer),
              { isBot: true }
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
    config.variant,
    fen,
    gameOver,
    isBotTurn,
    pendingMove,
    pendingPromotion,
  ]);

  const handleResign = () => {
    if (gameOver) return;
    if (config.mode === 'online' && onlineRoom) {
      const loser = onlineRoom.myColor;
      const winner = opponentColor(loser);
      onlineClientRef.current?.send({ type: 'resign', color: loser });
      setGameOver({
        winner,
        reason: 'resign',
        title: `${colorNamePt(winner)} vencem por desistência`,
        description: `${onlineRoom.myName} abandonou a partida.`,
      });
      soundFx.gameOver(config.soundEnabled);
      return;
    }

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
    const isOnline = config.mode === 'online' && onlineRoom !== null;
    const isOnlineMe = isOnline && onlineRoom.myColor === color;
    const isActive = !gameOver && turn === color;
    const pStats = stats[color];
    const capStreak = captureStreak[color];
    const totalAttempts = pStats.correct + pStats.wrong + pStats.timeouts;
    const accuracy =
      totalAttempts > 0 ? Math.round((pStats.correct / totalAttempts) * 100) : null;

    const capturedPieces =
      color === 'w' ? captured.capturedByWhite : captured.capturedByBlack;
    const advantage =
      color === 'w' ? captured.materialDiff : -captured.materialDiff;

    let displayName: string;
    if (isOnline && onlineRoom) {
      displayName = isOnlineMe
        ? `${onlineRoom.myName} (Você • ${colorNamePt(color)})`
        : `${onlineRoom.opponentName} (${colorNamePt(color)})`;
    } else if (isBot) {
      displayName = `Bot IA (${BOT_LABELS[config.botStrength]})`;
    } else if (config.mode === 'bot') {
      displayName = `Você (${colorNamePt(color)})`;
    } else {
      displayName = `Jogador ${colorNamePt(color)}`;
    }

    const activeLabel = isBot
      ? 'Pensando...'
      : isOnline
        ? isOnlineMe
          ? 'Sua vez'
          : opponentSolving
            ? 'Calculando...'
            : 'Vez do oponente'
        : 'Sua vez';

    return (
      <div className={`player-strip ${isActive ? 'player-strip-active' : ''}`}>
        <div className="player-strip-left">
          <div className={`player-avatar avatar-${color}`}>
            {isBot ? <Bot size={18} /> : <User size={18} />}
          </div>
          <div>
            <div className="player-name-row">
              <strong>{displayName}</strong>
              {isActive && <span className="turn-pill">{activeLabel}</span>}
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
          {capStreak >= 2 && (
            <span
              className="stat-chip stat-combo-hot"
              title="Capturas seguidas (3 seguidas ativa COMBO!)"
            >
              <Flame size={13} /> x{capStreak}
            </span>
          )}
          {!isClassic && (
            <>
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
            </>
          )}
        </div>
      </div>
    );
  };

  const pendingHighlight = pendingMove
    ? { from: pendingMove.from, to: pendingMove.to }
    : botThinking?.from && botThinking?.to
      ? { from: botThinking.from, to: botThinking.to }
      : opponentSolving
        ? { from: opponentSolving.from, to: opponentSolving.to }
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
            <h1>{isClassic ? 'Xadrez Clássico' : 'Xadrez Matemático'}</h1>
            <span className="brand-sub">
              {isClassic
                ? 'Regras tradicionais • Sem contas matemáticas'
                : 'Acerte a conta para mover • Errou, passa a vez'}
            </span>
          </div>
        </div>

        <div className="topbar-actions">
          {config.mode === 'online' && onlineRoom ? (
            <div className="online-room-pill">
              {onlineRoom.status === 'connected' ? (
                <Wifi size={14} className="accent-emerald" />
              ) : (
                <WifiOff size={14} className="accent-red" />
              )}
              <span>
                Sala <strong>{onlineRoom.code}</strong>
              </span>
              <button
                type="button"
                className="pill-mini-btn"
                onClick={handleCopyActiveLink}
                title="Copiar link de convite"
              >
                {copiedRoomLink ? <Check size={13} /> : <Copy size={13} />}
              </button>
              <button
                type="button"
                className="pill-mini-btn pill-mini-danger"
                onClick={handleLeaveOnlineRoom}
                title="Sair da sala online"
              >
                <LogOut size={13} />
              </button>
            </div>
          ) : (
            <span className="mode-pill">
              {config.mode === 'bot'
                ? `IA ${BOT_LABELS[config.botStrength]}`
                : '2 Jogadores'}{' '}
              •{' '}
              {isClassic
                ? 'Clássico'
                : `${DIFFICULTY_LABELS[config.difficulty]} • ${config.timerBaseSec}s`}
            </span>
          )}

          <button
            type="button"
            className={`btn btn-sm ${funnyMode ? 'btn-funny-on' : 'btn-ghost'}`}
            onClick={() => setFunnyMode((f) => !f)}
            title="Ativar ou desativar caretas e balões nas peças"
          >
            <Smile size={16} /> Caretas
          </button>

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
            className="btn btn-online btn-sm"
            onClick={() => {
              setOnlineError(null);
              setShowOnlineModal(true);
            }}
          >
            <Globe size={16} /> Sala 1v1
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

          {/* Live Online Opponent Solving Banner */}
          {opponentSolving && onlineRoom && (
            <div className="bot-live-bar">
              <Zap size={18} className="accent-amber" />
              <span>
                <strong>{onlineRoom.opponentName}</strong> está resolvendo uma
                conta para mover{' '}
                <strong>
                  {PIECE_META[opponentSolving.piece].name} ({opponentSolving.from}
                  →{opponentSolving.to})
                </strong>
                ...
              </span>
            </div>
          )}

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
          {banner && !botThinking && !opponentSolving && (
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
            pieceMoods={pieceMoods}
            captureEffect={funnyMode ? captureEffect : null}
            movingAnims={movingAnims}
            isClassic={isClassic}
            disabled={boardLocked}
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
                {config.mode === 'online' && onlineRoom ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={handleRequestRematch}
                      disabled={
                        onlineRoom.status !== 'connected' ||
                        onlineRoom.rematchState === 'sent'
                      }
                    >
                      <RefreshCw size={16} />
                      {onlineRoom.rematchState === 'received'
                        ? 'Aceitar Revanche'
                        : onlineRoom.rematchState === 'sent'
                          ? 'Aguardando oponente...'
                          : 'Pedir Revanche'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={handleLeaveOnlineRoom}
                    >
                      Sair da Sala
                    </button>
                  </>
                ) : (
                  <>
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
                  </>
                )}
              </div>
            </div>
          )}

          {/* Piece Difficulty Quick Guide (Math) or Classic Mode Card */}
          {isClassic ? (
            <div className="panel-card">
              <div className="panel-header">
                <span className="panel-title">
                  <Crown size={16} /> Modo Clássico
                </span>
                <span className="panel-badge">Sem contas</span>
              </div>
              <p className="modal-subtitle" style={{ marginBottom: 10 }}>
                Jogue xadrez tradicional livremente — com caretas e golpes de
                captura opcionais.
              </p>
              {config.mode !== 'online' && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm full-width"
                  onClick={() => startNewGame({ ...config, variant: 'math' })}
                >
                  <Calculator size={15} /> Alternar para Xadrez Matemático
                </button>
              )}
            </div>
          ) : (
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
              {config.mode !== 'online' && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm full-width"
                  style={{ marginTop: 10 }}
                  onClick={() =>
                    startNewGame({ ...config, variant: 'classic' })
                  }
                >
                  <Crown size={15} /> Jogar Xadrez Clássico (sem contas)
                </button>
              )}
            </div>
          )}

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
                    {isClassic
                      ? 'Clique ou arraste uma peça no tabuleiro para fazer o primeiro lance.'
                      : 'Clique ou arraste uma peça no tabuleiro para iniciar o primeiro desafio matemático.'}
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
                            {item.elapsedSec !== undefined && (
                              <span className="hist-time">{item.elapsedSec}s</span>
                            )}
                          </div>
                          {item.expression !== undefined && (
                            <div className="hist-math">
                              {item.promptLabel ? `${item.promptLabel} ` : ''}
                              {item.expression} = <strong>{item.answer}</strong>
                            </div>
                          )}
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
            {config.mode === 'online' ? (
              <button
                type="button"
                className="btn btn-ghost full-width"
                onClick={handleLeaveOnlineRoom}
              >
                <LogOut size={15} /> Sair da Sala
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-ghost full-width"
                onClick={() => startNewGame(config)}
              >
                <RefreshCw size={15} /> Reiniciar
              </button>
            )}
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
          isClassic={isClassic}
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
          funnyMode={funnyMode}
          onSuccess={(elapsedSec) =>
            commitSuccessfulMove(
              pendingMove.from,
              pendingMove.to,
              pendingMove.promotion,
              pendingMove.piece,
              pendingMove.problem,
              elapsedSec
            )
          }
          onFail={(reason, givenAnswer) =>
            commitFailedAttempt(
              pendingMove.from,
              pendingMove.to,
              pendingMove.problem,
              reason,
              givenAnswer
            )
          }
        />
      )}

      {showSetup && (
        <SetupModal
          currentConfig={config}
          canClose={true}
          onStart={startNewGame}
          onOpenOnline={() => {
            setShowSetup(false);
            setOnlineError(null);
            setShowOnlineModal(true);
          }}
          onClose={() => setShowSetup(false)}
        />
      )}

      {showOnlineModal && (
        <OnlineRoomModal
          initialJoinCode={initialInviteCode}
          defaultVariant={config.variant}
          defaultDifficulty={config.difficulty}
          defaultTimer={config.timerBaseSec}
          roomInfo={onlineRoom}
          error={onlineError}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onCancelWaiting={() => {
            disconnectOnline();
            setShowOnlineModal(false);
          }}
          onClose={() => {
            setShowOnlineModal(false);
            setOnlineError(null);
          }}
        />
      )}

      {showRules && <RulesModal onClose={() => setShowRules(false)} />}

      {showStartScreen && (
        <StartModeModal
          onSelect={(variant, mode) => {
            setShowStartScreen(false);
            if (mode === 'online') {
              const nextCfg = { ...config, variant };
              setConfig(nextCfg);
              configRef.current = nextCfg;
              setOnlineError(null);
              setShowOnlineModal(true);
            } else {
              startNewGame({ ...config, variant, mode });
            }
          }}
        />
      )}

      {comboBanner && <ComboOverlay key={comboBanner.id} combo={comboBanner} />}

      {matchStartBanner && (
        <MatchStartOverlay key={matchStartBanner.id} start={matchStartBanner} />
      )}

      {gameOver && showCutscene && (
        <GameOverCutsceneModal
          gameOver={gameOver}
          isOnline={config.mode === 'online' && onlineRoom !== null}
          rematchState={onlineRoom?.rematchState}
          onlineConnected={onlineRoom?.status === 'connected'}
          onRematch={() => {
            setShowCutscene(false);
            if (config.mode === 'online' && onlineRoom) {
              handleRequestRematch();
            } else {
              startNewGame(config);
            }
          }}
          onDismiss={() => setShowCutscene(false)}
        />
      )}
    </div>
  );
}

export default App;
