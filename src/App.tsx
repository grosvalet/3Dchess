import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import {
  AudioWaveform,
  ChevronDown,
  ChevronUp,
  Crown,
  History,
  RotateCcw,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  TRANSLATIONS,
  type BoardTheme,
  type CameraPreset,
  type Difficulty,
  type GameMode,
  type Language,
} from './i18n/translations';
import { computeBestMove } from './chess/aiEngine';
import { chessAudio } from './audio/chessAudio';
import { getLicenseState, type LicenseState } from './license/licenseManager';
import {
  ChessScene3D,
  type BoardPieceEntry,
  type ChessSceneHandle,
} from './scene/ChessScene3D';
import { GrosvaletLogo } from './components/GrosvaletLogo';
import { LicenseModal } from './components/LicenseModal';
import { PromotionModal } from './components/PromotionModal';
import { DockPanelModal, type DockDrawerTab } from './components/DockPanelModal';

function extractPieces(game: Chess): BoardPieceEntry[] {
  const result: BoardPieceEntry[] = [];
  const board = game.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (cell) {
        result.push({
          square: cell.square,
          type: cell.type,
          color: cell.color,
        });
      }
    }
  }
  return result;
}

function findKingSquare(game: Chess, color: Color): Square | null {
  const board = game.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (cell && cell.type === 'k' && cell.color === color) {
        return cell.square;
      }
    }
  }
  return null;
}

export default function App() {
  const gameRef = useRef<Chess>(new Chess());
  const sceneRef = useRef<ChessSceneHandle | null>(null);
  const demoTimersRef = useRef<number[]>([]);

  const [lang, setLang] = useState<Language>(() => {
    try {
      const saved = window.localStorage.getItem('3dchess_lang');
      if (saved === 'en' || saved === 'fr') return saved;
    } catch {
      // ignore
    }
    return 'fr';
  });

  const [license, setLicense] = useState<LicenseState>(() => getLicenseState());
  const [licenseModalOpen, setLicenseModalOpen] = useState(false);

  const [gameMode, setGameMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>(2);
  const [autoFlip, setAutoFlip] = useState(false);
  const [boardTheme, setBoardTheme] = useState<BoardTheme>('walnut');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('white');
  const [cameraPresetTrigger, setCameraPresetTrigger] = useState(0);

  const [muted, setMuted] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DockDrawerTab>(null);

  // Chess state snapshots
  const [fen, setFen] = useState(() => gameRef.current.fen());
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const [history, setHistory] = useState<Move[]>([]);
  const [aiThinking, setAiThinking] = useState(false);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: Square;
    to: Square;
    color: Color;
  } | null>(null);
  const [gameOverDismissed, setGameOverDismissed] = useState(false);

  const t = TRANSLATIONS[lang];
  const isTrialExpired = license.tier === 'expired';

  // Persist language
  useEffect(() => {
    try {
      window.localStorage.setItem('3dchess_lang', lang);
    } catch {
      // ignore
    }
    document.documentElement.lang = lang;
  }, [lang]);

  // Keyboard shortcut 'H' to toggle HUD dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        licenseModalOpen
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [licenseModalOpen]);

  // Clean up demo timers on unmount
  useEffect(() => {
    return () => {
      demoTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const pieces = useMemo(() => {
    // Re-extract whenever fen changes
    void fen;
    return extractPieces(gameRef.current);
  }, [fen]);

  const legalMovesForSelected = useMemo(() => {
    void fen;
    if (!selectedSquare) return [];
    return gameRef.current.moves({ square: selectedSquare, verbose: true });
  }, [fen, selectedSquare]);

  const legalTargets = useMemo(
    () => legalMovesForSelected.map((m) => m.to),
    [legalMovesForSelected]
  );

  const captureTargets = useMemo(
    () => legalMovesForSelected.filter((m) => Boolean(m.captured)).map((m) => m.to),
    [legalMovesForSelected]
  );

  const turn = gameRef.current.turn();
  const inCheck = gameRef.current.inCheck();
  const isCheckmate = gameRef.current.isCheckmate();
  const isStalemate = gameRef.current.isStalemate();
  const isDraw = gameRef.current.isDraw();
  const isGameOver = gameRef.current.isGameOver();

  const checkSquare = useMemo(() => {
    void fen;
    return inCheck ? findKingSquare(gameRef.current, gameRef.current.turn()) : null;
  }, [fen, inCheck]);

  const capturedByWhite = useMemo(
    () =>
      history
        .filter((m) => m.color === 'w' && m.captured)
        .map((m) => m.captured as PieceSymbol),
    [history]
  );

  const capturedByBlack = useMemo(
    () =>
      history
        .filter((m) => m.color === 'b' && m.captured)
        .map((m) => m.captured as PieceSymbol),
    [history]
  );

  const selectCamera = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    setCameraPresetTrigger((n) => n + 1);
  }, []);

  const executeMove = useCallback(
    (moveInput: { from: Square; to: Square; promotion?: Exclude<PieceSymbol, 'p' | 'k'> }) => {
      const game = gameRef.current;
      let executed: Move | null = null;
      try {
        executed = game.move(moveInput);
      } catch {
        return null;
      }
      if (!executed) return null;

      // Notify 3D scene BEFORE state update so it smoothly animates the piece
      sceneRef.current?.animateMove(executed);
      chessAudio.playPieceReaction(executed.piece, 'move');

      if (executed.captured) {
        window.setTimeout(() => chessAudio.playCaptureImpact(), 260);
      }

      if (game.isCheckmate()) {
        window.setTimeout(() => chessAudio.playGameOverFanfare(executed!.color === 'w'), 420);
      } else if (game.inCheck()) {
        window.setTimeout(() => chessAudio.playCheckAlert(), 360);
      }

      setSelectedSquare(null);
      setLastMove({ from: executed.from, to: executed.to });
      setHistory(game.history({ verbose: true }));
      setFen(game.fen());
      setGameOverDismissed(false);

      if (gameMode === 'pvp' && autoFlip && !game.isGameOver()) {
        const nextSide = game.turn() === 'w' ? 'white' : 'black';
        window.setTimeout(() => selectCamera(nextSide), 620);
      }

      return executed;
    },
    [gameMode, autoFlip, selectCamera]
  );

  // Trigger AI response automatically when it is Black's turn in AI mode
  useEffect(() => {
    if (gameMode !== 'ai') return;
    if (isTrialExpired) return;
    const game = gameRef.current;
    if (game.isGameOver() || game.turn() !== 'b') return;

    setAiThinking(true);
    const currentFen = game.fen();
    const timer = window.setTimeout(() => {
      const aiMove = computeBestMove(currentFen, difficulty);
      setAiThinking(false);
      if (aiMove) {
        executeMove({
          from: aiMove.from,
          to: aiMove.to,
          promotion: aiMove.promotion as Exclude<PieceSymbol, 'p' | 'k'> | undefined,
        });
      }
    }, 520);

    return () => {
      window.clearTimeout(timer);
      setAiThinking(false);
    };
  }, [fen, gameMode, difficulty, executeMove, isTrialExpired]);

  const handlePieceTouched = useCallback(
    (square: Square, type: PieceSymbol) => {
      // Only trigger standalone touch reaction if not clicking an enemy square as a capture target
      const isCaptureClick =
        selectedSquare !== null &&
        legalMovesForSelected.some((m) => m.to === square);
      if (isCaptureClick) return;

      sceneRef.current?.triggerPieceReaction(square);
      chessAudio.playPieceReaction(type, 'touch');
    },
    [selectedSquare, legalMovesForSelected]
  );

  const handleSquareClick = useCallback(
    (square: Square) => {
      if (isTrialExpired) {
        setLicenseModalOpen(true);
        return;
      }
      const game = gameRef.current;
      if (aiThinking || game.isGameOver()) return;
      if (gameMode === 'ai' && game.turn() === 'b') return;

      // 1. If a square is selected and user clicks a legal destination
      if (selectedSquare) {
        const matchingMoves = game
          .moves({ square: selectedSquare, verbose: true })
          .filter((m) => m.to === square);

        if (matchingMoves.length > 0) {
          const isPromo = matchingMoves.some((m) => Boolean(m.promotion));
          if (isPromo) {
            setPendingPromotion({
              from: selectedSquare,
              to: square,
              color: game.turn(),
            });
            return;
          }
          executeMove({ from: selectedSquare, to: square });
          return;
        }
      }

      // 2. Otherwise select own piece if present on clicked square
      const piece = game.get(square);
      if (piece && piece.color === game.turn()) {
        if (selectedSquare === square) {
          setSelectedSquare(null);
        } else {
          setSelectedSquare(square);
        }
      } else {
        setSelectedSquare(null);
      }
    },
    [selectedSquare, aiThinking, gameMode, executeMove, isTrialExpired]
  );

  const handlePromotionChoice = useCallback(
    (piece: Exclude<PieceSymbol, 'p' | 'k'>) => {
      if (!pendingPromotion) return;
      executeMove({
        from: pendingPromotion.from,
        to: pendingPromotion.to,
        promotion: piece,
      });
      setPendingPromotion(null);
    },
    [pendingPromotion, executeMove]
  );

  const handleUndo = useCallback(() => {
    if (aiThinking) return;
    const game = gameRef.current;
    if (game.history().length === 0) return;

    game.undo();
    // In AI mode, undo both Black's reply and White's move so it's White's turn again
    if (gameMode === 'ai' && game.turn() === 'b' && game.history().length > 0) {
      game.undo();
    }

    const updatedHistory = game.history({ verbose: true });
    const prev = updatedHistory[updatedHistory.length - 1];
    setSelectedSquare(null);
    setHistory(updatedHistory);
    setLastMove(prev ? { from: prev.from, to: prev.to } : null);
    setFen(game.fen());
    setGameOverDismissed(false);
  }, [aiThinking, gameMode]);

  const handleNewGame = useCallback(() => {
    gameRef.current = new Chess();
    setSelectedSquare(null);
    setLastMove(null);
    setHistory([]);
    setAiThinking(false);
    setPendingPromotion(null);
    setGameOverDismissed(false);
    setFen(gameRef.current.fen());
    selectCamera('white');
  }, [selectCamera]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      chessAudio.setMuted(next);
      return next;
    });
  }, []);

  const handleTriggerPieceDemo = useCallback((type: PieceSymbol) => {
    sceneRef.current?.triggerPieceTypeReaction(type);
    chessAudio.playPieceReaction(type, 'touch');
  }, []);

  const handlePlayAllDemo = useCallback(() => {
    demoTimersRef.current.forEach((id) => window.clearTimeout(id));
    demoTimersRef.current = [];
    const seq: PieceSymbol[] = ['p', 'n', 'r', 'b', 'q', 'k'];
    seq.forEach((type, idx) => {
      const id = window.setTimeout(() => {
        sceneRef.current?.triggerPieceTypeReaction(type);
        chessAudio.playPieceReaction(type, 'touch');
      }, idx * 980);
      demoTimersRef.current.push(id);
    });
  }, []);

  const handleSelectTheme = useCallback(
    (theme: BoardTheme) => {
      if (theme === 'emerald' && license.tier === 'expired') {
        setLicenseModalOpen(true);
        return;
      }
      setBoardTheme(theme);
    },
    [license.tier]
  );

  // Status prose for top center readout (clean unboxed typography)
  const moveNumber = Math.floor(history.length / 2) + 1;
  let statusText = turn === 'w' ? t.whiteTurn : t.blackTurn;
  if (aiThinking) statusText = t.aiThinking;
  else if (isCheckmate) {
    statusText = turn === 'w' ? t.checkmateBlackWins : t.checkmateWhiteWins;
  } else if (isStalemate) statusText = t.stalemate;
  else if (isDraw) statusText = t.draw;

  const licenseLabelFull =
    license.tier === 'vip'
      ? t.vipBadge
      : license.tier === 'personal'
      ? t.licensedBadge
      : license.tier === 'trial'
      ? t.trialBadge(license.daysLeft)
      : t.trialExpiredBadge;

  const licenseLabelShort =
    license.tier === 'vip'
      ? t.vipBadge
      : license.tier === 'personal'
      ? t.licensedBadgeShort
      : license.tier === 'trial'
      ? t.trialBadgeShort(license.daysLeft)
      : t.trialExpiredBadge;

  return (
    <div className="flex flex-col w-full h-full overflow-hidden bg-[#161d2b] text-[#f4eee2]">
      {/* 1. Top Navigation Bar (Clean 3-Zone Header, Solid Surface) */}
      <header className="shrink-0 z-20 flex items-center justify-between gap-2 sm:gap-8 px-2.5 sm:px-6 h-12 sm:h-13 bg-[#0d111a] border-b border-white/8 overflow-hidden">
        {/* Zone 1: grosvalet.com + 3Dchess Wordmark */}
        <div className="flex items-center min-w-0 shrink-0">
          <GrosvaletLogo />
        </div>

        {/* Zone 2: Clean Unboxed Game Status Readout */}
        <div className="hidden md:flex items-center gap-2.5 text-sm min-w-0">
          <span
            className={`font-medium truncate ${
              isCheckmate
                ? 'text-[#e5c57f]'
                : inCheck
                ? 'text-[#f87171]'
                : 'text-[#f4eee2]'
            }`}
          >
            {statusText}
          </span>
          {inCheck && !isCheckmate && (
            <>
              <span className="text-white/25" aria-hidden="true">·</span>
              <span className="font-semibold text-[#f87171] whitespace-nowrap">{t.check}</span>
            </>
          )}
          <span className="text-white/25" aria-hidden="true">·</span>
          <span className="text-xs text-[#9aa5b8] font-mono-tabular whitespace-nowrap">
            {t.moveLabel} {moveNumber}
          </span>
        </div>

        {/* Zone 3: Language Switcher, Audio Toggle, License CTA */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <div
            className="flex items-center p-0.5 rounded-lg bg-[#171d2b] border border-white/10"
            role="group"
            aria-label="Language"
          >
            <button
              type="button"
              onClick={() => setLang('fr')}
              className={`px-1.5 sm:px-2 py-1 text-[11px] sm:text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                lang === 'fr'
                  ? 'bg-[#d9b366] text-[#11151f]'
                  : 'text-[#9aa5b8] hover:text-white'
              }`}
            >
              FR
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-1.5 sm:px-2 py-1 text-[11px] sm:text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                lang === 'en'
                  ? 'bg-[#d9b366] text-[#11151f]'
                  : 'text-[#9aa5b8] hover:text-white'
              }`}
            >
              EN
            </button>
          </div>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? t.soundOff : t.soundOn}
            title={muted ? t.soundOff : t.soundOn}
            className="p-1.5 sm:p-2 rounded-lg bg-[#171d2b] hover:bg-[#222b3e] border border-white/10 text-[#e6d5b2] transition-colors shrink-0 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-[#9aa5b8]" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setLicenseModalOpen(true)}
            className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg bg-[#d9b366]/18 hover:bg-[#d9b366]/28 border border-[#d9b366]/45 text-[11px] sm:text-xs font-semibold text-[#f1d596] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Crown className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">{licenseLabelShort}</span>
            <span className="hidden sm:inline">{licenseLabelFull}</span>
          </button>
        </div>
      </header>

      {/* Mobile Compact Turn Bar */}
      <div className="md:hidden shrink-0 order-1 z-10 flex items-center justify-center gap-2 py-0.5 px-3 bg-[#101520] border-b border-white/6 text-[11px]">
        <span className={inCheck ? 'text-[#f87171] font-semibold' : 'text-[#f4eee2] font-medium'}>
          {statusText}
        </span>
        {inCheck && !isCheckmate && <span className="text-[#f87171]">· {t.check}</span>}
        <span className="text-[#8e99ad] font-mono-tabular">
          · {t.moveLabel} {moveNumber}
        </span>
      </div>

      {/* 2. Dedicated 3D Chessboard Viewport (Strictly fills remaining space) */}
      <main className="relative flex-1 min-h-0 w-full overflow-hidden order-3 lg:order-2">
        <ChessScene3D
          ref={sceneRef}
          pieces={pieces}
          selectedSquare={selectedSquare}
          legalTargets={legalTargets}
          captureTargets={captureTargets}
          lastMove={lastMove}
          checkSquare={checkSquare}
          boardTheme={boardTheme}
          cameraPreset={cameraPreset}
          cameraPresetTrigger={cameraPresetTrigger}
          onSquareClick={handleSquareClick}
          onPieceTouched={handlePieceTouched}
        />

        {/* On-Demand Pieces & Audio Guide / Move History Panel */}
        <DockPanelModal
          tab={drawerTab}
          t={t}
          history={history}
          capturedByWhite={capturedByWhite}
          capturedByBlack={capturedByBlack}
          onTriggerPieceDemo={handleTriggerPieceDemo}
          onPlayAllDemo={handlePlayAllDemo}
          onClose={() => setDrawerTab(null)}
        />

        {/* Game Over Banner */}
        {isGameOver && !gameOverDismissed && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 w-[min(420px,92vw)] rounded-2xl bg-[#121723]/96 border border-[#d9b366]/45 p-5 shadow-2xl text-center space-y-3">
            <h2 className="font-display text-lg font-bold text-[#e5c57f]">{statusText}</h2>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleNewGame}
                className="px-4 py-2 rounded-lg bg-[#d9b366] hover:bg-[#e5c57f] text-[#11151f] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                {t.playAgain}
              </button>
              <button
                type="button"
                onClick={() => setGameOverDismissed(true)}
                className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/16 text-[#f4eee2] text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                {t.reviewBoard}
              </button>
            </div>
          </div>
        )}
      </main>

      {/* 3. Always-Visible Collapsible Controls Dock (Top below header on mobile/tablet so never clipped; bottom dock on desktop) */}
      <footer className="shrink-0 z-20 order-2 lg:order-3 w-full bg-[#0e131e] border-b lg:border-b-0 lg:border-t border-white/10 lg:pb-[env(safe-area-inset-bottom)]">
        {/* Always-Visible "Masquer / Afficher les contrôles" Strip */}
        <div className="flex items-center justify-center py-0.5 border-b border-white/6 bg-[#121826]">
          <button
            type="button"
            onClick={() => {
              setDockCollapsed((prev) => !prev);
              if (!dockCollapsed) setDrawerTab(null);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-0.5 rounded-md text-xs font-semibold text-[#f1d596] hover:text-white hover:bg-white/8 transition-colors whitespace-nowrap cursor-pointer"
          >
            {dockCollapsed ? (
              <>
                <ChevronDown className="w-3.5 h-3.5 lg:rotate-180" />
                <span>{t.showControls}</span>
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5 lg:rotate-180" />
                <span>{t.hideControls}</span>
              </>
            )}
          </button>
        </div>

        {/* Main Horizontal Controls Row (Single-row swipeable on mobile/tablet, centered on desktop) */}
        {!dockCollapsed && (
          <div className="max-w-[980px] mx-auto px-2.5 sm:px-4 py-1.5 flex flex-nowrap lg:flex-wrap items-center lg:justify-between gap-2 sm:gap-2.5 overflow-x-auto chess-scroll">
            {/* Group A: Game Mode & Difficulty */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <div className="flex items-center p-0.5 rounded-lg bg-[#192030] border border-white/8">
                <button
                  type="button"
                  onClick={() => setGameMode('ai')}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    gameMode === 'ai'
                      ? 'bg-[#d9b366] text-[#11151f]'
                      : 'text-[#a3aec2] hover:text-white'
                  }`}
                >
                  {t.modeAi}
                </button>
                <button
                  type="button"
                  onClick={() => setGameMode('pvp')}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    gameMode === 'pvp'
                      ? 'bg-[#d9b366] text-[#11151f]'
                      : 'text-[#a3aec2] hover:text-white'
                  }`}
                >
                  {t.modePvp}
                </button>
              </div>

              {gameMode === 'ai' ? (
                <div className="flex items-center p-0.5 rounded-lg bg-[#192030] border border-white/8">
                  {([1, 2, 3] as Difficulty[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setDifficulty(lvl)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        difficulty === lvl
                          ? 'bg-white/16 text-[#f4eee2]'
                          : 'text-[#8e9ab0] hover:text-white'
                      }`}
                    >
                      {lvl === 1 ? t.diffEasy : lvl === 2 ? t.diffMedium : t.diffHard}
                    </button>
                  ))}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setAutoFlip((v) => !v)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    autoFlip
                      ? 'bg-[#d9b366]/18 border-[#d9b366]/40 text-[#f1d596]'
                      : 'bg-[#192030] border-white/8 text-[#9aa5b8] hover:text-white'
                  }`}
                >
                  {t.autoFlip}
                </button>
              )}
            </div>

            {/* Group B: Camera Presets & Board Finishes */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <div className="flex items-center p-0.5 rounded-lg bg-[#192030] border border-white/8">
                {(
                  [
                    ['white', t.camWhite],
                    ['black', t.camBlack],
                    ['top', t.camTop],
                    ['cinema', t.camCinema],
                  ] as Array<[CameraPreset, string]>
                ).map(([preset, label]) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => selectCamera(preset)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      cameraPreset === preset
                        ? 'bg-white/16 text-[#f4eee2]'
                        : 'text-[#8e9ab0] hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#192030] border border-white/8">
                {(
                  [
                    ['walnut', 'bg-[#7b4f32]', t.themeWalnut],
                    ['marble', 'bg-[#d5d2ca]', t.themeMarble],
                    ['emerald', 'bg-[#1a614e]', t.themeEmerald],
                  ] as Array<[BoardTheme, string, string]>
                ).map(([theme, swatchClass, label]) => (
                  <button
                    key={theme}
                    type="button"
                    onClick={() => handleSelectTheme(theme)}
                    title={label}
                    aria-label={label}
                    className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${swatchClass} ${
                      boardTheme === theme
                        ? 'border-[#f4d793] scale-110'
                        : 'border-white/25 hover:scale-105'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Group C: Actions & Drawers */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setDrawerTab((prev) => (prev === 'pieces' ? null : 'pieces'))}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                  drawerTab === 'pieces'
                    ? 'bg-[#d9b366]/20 border-[#d9b366]/45 text-[#f1d596]'
                    : 'bg-[#192030] border-white/8 text-[#d4dce8] hover:bg-[#232d42]'
                }`}
              >
                <AudioWaveform className="w-3.5 h-3.5" />
                <span>{t.piecesGuide}</span>
              </button>

              <button
                type="button"
                onClick={() => setDrawerTab((prev) => (prev === 'history' ? null : 'history'))}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                  drawerTab === 'history'
                    ? 'bg-[#d9b366]/20 border-[#d9b366]/45 text-[#f1d596]'
                    : 'bg-[#192030] border-white/8 text-[#d4dce8] hover:bg-[#232d42]'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>{t.history}</span>
              </button>

              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length === 0 || aiThinking}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#192030] hover:bg-[#232d42] disabled:opacity-40 border border-white/8 text-xs font-medium text-[#d4dce8] transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>{t.undo}</span>
              </button>

              <button
                type="button"
                onClick={handleNewGame}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#192030] hover:bg-[#232d42] border border-white/8 text-xs font-medium text-[#d4dce8] transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t.newGame}</span>
              </button>
            </div>
          </div>
        )}
      </footer>

      {/* 6. Pawn Promotion Modal */}
      <PromotionModal
        open={Boolean(pendingPromotion)}
        color={pendingPromotion?.color ?? 'w'}
        t={t}
        onSelect={handlePromotionChoice}
      />

      {/* 7. License / Trial / Personal Code / VIP Modal */}
      <LicenseModal
        open={licenseModalOpen || isTrialExpired}
        locked={isTrialExpired}
        lang={lang}
        t={t}
        license={license}
        onLicenseChange={(next) => {
          setLicense(next);
        }}
        onClose={() => setLicenseModalOpen(false)}
      />
    </div>
  );
}
