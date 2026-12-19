import {
  ArrowRight,
  Coins,
  Film,
  Heart,
  Home,
  Pause,
  Play,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { arcadeAudio } from '../game/audio';
import { ARENA_HEIGHT, ARENA_WIDTH, GAME_MODES } from '../game/constants';
import { crazyGames } from '../game/crazygames';
import { BrickBreakerEngine } from '../game/engine';
import { GameModeId, GameSettings, HudSnapshot } from '../game/types';

interface GameViewProps {
  initialLevel: number;
  mode: GameModeId;
  bestScore: number;
  coinsTotal: number;
  equippedSkin: string;
  settings: GameSettings;
  platformMuted: boolean;
  onToggleMute: () => void;
  onCoinsEarned: (amount: number) => void;
  onLevelComplete: (data: {
    level: number;
    score: number;
    stars: number;
    bonusCoins: number;
    bricksBroken: number;
  }) => void;
  onGameOver: (data: {
    level: number;
    score: number;
    bricksBroken: number;
  }) => void;
  onExitToMenu: () => void;
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'READY',
  score: 0,
  bestScore: 0,
  level: 1,
  levelName: 'Classic Wall',
  isBossLevel: false,
  mode: 'CLASSIC',
  lives: 3,
  maxLives: 5,
  coinsRun: 0,
  coinsTotal: 0,
  bricksRemaining: 0,
  bricksTotal: 0,
  combo: 0,
  maxCombo: 0,
  shieldActive: false,
  catchReady: false,
  activePowerUps: [],
  starsEarned: 0,
  levelBonus: 0,
};

export function GameView({
  initialLevel,
  mode,
  bestScore,
  coinsTotal,
  equippedSkin,
  settings,
  platformMuted,
  onToggleMute,
  onCoinsEarned,
  onLevelComplete,
  onGameOver,
  onExitToMenu,
}: GameViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BrickBreakerEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>({
    ...INITIAL_HUD,
    level: initialLevel,
    mode,
    bestScore,
    coinsTotal,
  });
  const [revivedThisRun, setRevivedThisRun] = useState(false);
  const [adPending, setAdPending] = useState(false);
  const [adFeedback, setAdFeedback] = useState<string | null>(null);

  const callbacksRef = useRef({
    onCoinsEarned,
    onLevelComplete,
    onGameOver,
  });
  callbacksRef.current = { onCoinsEarned, onLevelComplete, onGameOver };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new BrickBreakerEngine(
      canvas,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onCoinsEarned: (amount) => callbacksRef.current.onCoinsEarned(amount),
        onLevelComplete: (data) => {
          crazyGames.gameplayStop();
          crazyGames.happytime();
          callbacksRef.current.onLevelComplete(data);
        },
        onGameOver: (data) => {
          crazyGames.gameplayStop();
          callbacksRef.current.onGameOver(data);
        },
      },
      bestScore,
      coinsTotal,
      settings,
      equippedSkin,
    );
    engineRef.current = engine;
    arcadeAudio.setMusicPlaying(true);
    engine.startNewRun(initialLevel, mode);
    crazyGames.gameplayStart();

    return () => {
      crazyGames.gameplayStop();
      arcadeAudio.setMusicPlaying(false);
      engine.destroy();
      engineRef.current = null;
    };
    // Intentionally mount engine once per active play session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLevel, mode]);

  // Sync CrazyGames gameplayStart/gameplayStop when phase changes (e.g. pause / resume)
  useEffect(() => {
    if (hud.phase === 'ACTIVE' || hud.phase === 'READY') {
      crazyGames.gameplayStart();
    } else {
      crazyGames.gameplayStop();
    }
  }, [hud.phase]);

  useEffect(() => {
    engineRef.current?.updateSettings(settings);
  }, [settings]);

  useEffect(() => {
    engineRef.current?.setPaddleSkin(equippedSkin);
  }, [equippedSkin]);

  useEffect(() => {
    engineRef.current?.updateBestScore(bestScore);
  }, [bestScore]);

  useEffect(() => {
    engineRef.current?.syncTotalCoins(coinsTotal);
  }, [coinsTotal]);

  const handleNextLevel = async () => {
    if (adPending) return;
    setAdFeedback(null);
    // Natural break midgame ad every 2 cleared levels
    if (hud.level % 2 === 0) {
      setAdPending(true);
      await crazyGames.requestAd('midgame', {
        onPauseForAd: () => engineRef.current?.pauseForAd(),
        onResumeAfterAd: () => engineRef.current?.resumeAfterAd(),
      });
      setAdPending(false);
    }
    engineRef.current?.nextLevel();
  };

  const handlePlayAgain = async () => {
    if (adPending) return;
    setAdFeedback(null);
    setAdPending(true);
    await crazyGames.requestAd('midgame', {
      onPauseForAd: () => engineRef.current?.pauseForAd(),
      onResumeAfterAd: () => engineRef.current?.resumeAfterAd(),
    });
    setAdPending(false);
    setRevivedThisRun(false);
    engineRef.current?.restartLevel();
  };

  const handleRewardedRevive = async () => {
    if (adPending || revivedThisRun) return;
    setAdPending(true);
    setAdFeedback(null);
    const rewarded = await crazyGames.requestAd('rewarded', {
      onPauseForAd: () => engineRef.current?.pauseForAd(),
      onResumeAfterAd: () => engineRef.current?.resumeAfterAd(),
    });
    setAdPending(false);
    if (rewarded) {
      setRevivedThisRun(true);
      engineRef.current?.reviveFromAd();
    } else {
      setAdFeedback('Ad unavailable right now. Use Play Again to start fresh.');
    }
  };

  const audioMuted = platformMuted || (!settings.sfxEnabled && !settings.musicEnabled);
  const modeCfg = GAME_MODES[hud.mode];

  return (
    <div
      className="relative flex h-dvh w-full flex-col items-center justify-between overflow-hidden bg-[#0E1117] px-3 py-2.5 sm:px-6 sm:py-3.5"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Unobtrusive Top Arcade HUD */}
      <header className="flex w-full max-w-[960px] items-center justify-between gap-3 border-b border-white/10 pb-2">
        {/* Left: Score & Best */}
        <div className="flex items-center gap-4 text-xs sm:text-sm">
          <div>
            <span className="block text-[10px] font-medium tracking-wider text-[#8D99AE] uppercase">
              Score
            </span>
            <span className="font-tabular text-base font-bold text-[#F2F4F8] sm:text-lg">
              {hud.score.toLocaleString()}
            </span>
          </div>
          <div className="hidden sm:block">
            <span className="block text-[10px] font-medium tracking-wider text-[#8D99AE] uppercase">
              Best
            </span>
            <span className="font-tabular text-base font-bold text-[#C5CEDE]">
              {hud.bestScore.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Center: Level & Lives */}
        <div className="flex flex-col items-center text-center">
          <div className="flex items-center gap-2 text-xs sm:text-sm">
            <span className="font-pixel font-bold text-[#F5B731]">
              LVL {String(hud.level).padStart(2, '0')}
            </span>
            <span aria-hidden="true" className="text-[#4B5568]">·</span>
            <span className="hidden max-w-[160px] truncate text-[#C5CEDE] sm:inline">
              {hud.levelName}
            </span>
            <span className="hidden text-[#4B5568] md:inline" aria-hidden="true">·</span>
            <span className="hidden text-xs text-[#8D99AE] md:inline">{modeCfg.name}</span>
          </div>

          <div className="mt-1 flex items-center gap-3 text-xs">
            {modeCfg.endlessRetryOnMiss ? (
              <span className="text-[11px] font-medium text-[#36B37E]">Zen · Free Launch</span>
            ) : (
              <div className="flex items-center gap-1" aria-label={`Lives: ${hud.lives}`}>
                {Array.from({ length: Math.max(hud.lives, modeCfg.lives) }, (_, idx) => (
                  <Heart
                    key={idx}
                    className={`h-3.5 w-3.5 ${
                      idx < hud.lives ? 'fill-[#E04F45] text-[#E04F45]' : 'text-[#394254]'
                    }`}
                  />
                ))}
              </div>
            )}
            <span className="inline-flex items-center gap-1 font-tabular font-bold text-[#F5B731]">
              <Coins className="h-3.5 w-3.5" aria-hidden="true" />
              {hud.coinsTotal.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Right: Quick Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={platformMuted}
            onClick={onToggleMute}
            aria-label={audioMuted ? 'Unmute audio' : 'Mute audio'}
            title={platformMuted ? 'Muted by platform' : audioMuted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[4px] border border-white/12 bg-[#161B25] text-[#C5CEDE] transition-colors hover:border-[#F5B731] hover:text-[#F5B731] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {audioMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => engineRef.current?.togglePause()}
            aria-label={hud.phase === 'PAUSED' ? 'Resume game' : 'Pause game'}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[4px] border border-white/12 bg-[#161B25] text-[#C5CEDE] transition-colors hover:border-[#F5B731] hover:text-[#F5B731]"
          >
            {hud.phase === 'PAUSED' ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onExitToMenu}
            aria-label="Return to main menu"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[4px] border border-white/12 bg-[#161B25] text-[#C5CEDE] transition-colors hover:border-[#F5B731] hover:text-[#F5B731]"
          >
            <Home className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Game Canvas Frame */}
      <main className="relative my-auto flex min-h-0 w-full max-w-[960px] flex-1 items-center justify-center py-2">
        <div className="relative flex max-h-full w-full items-center justify-center overflow-hidden rounded-[6px] border border-white/14 bg-[#0B0F17] shadow-[0_18px_50px_rgba(0,0,0,0.65)]">
          <canvas
            ref={canvasRef}
            width={ARENA_WIDTH}
            height={ARENA_HEIGHT}
            className="block aspect-[3/2] max-h-[75dvh] w-full touch-none select-none cursor-crosshair"
            aria-label="Fun2PlayGo Brick Breaker Arena"
          />

          {/* Subtle CRT overlay inside cabinet */}
          <div className="pointer-events-none absolute inset-0 arcade-scanlines opacity-15" />

          {/* PAUSED OVERLAY */}
          {hud.phase === 'PAUSED' && !adPending && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0E1117]/82 px-6 text-center backdrop-blur-xs">
              <h2 className="font-pixel text-3xl font-bold text-[#F5B731]">Paused</h2>
              <p className="mt-2 text-xs text-[#9BA5B7]">
                Level {hud.level} · Bricks left {hud.bricksRemaining}/{hud.bricksTotal}
              </p>

              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => engineRef.current?.togglePause()}
                  className="arcade-btn arcade-btn-primary inline-flex cursor-pointer items-center justify-center gap-2 rounded-[4px] bg-[#F5B731] px-5 py-2.5 text-sm font-bold text-[#0E1117] whitespace-nowrap shrink-0"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>Resume</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.restartLevel()}
                  className="arcade-btn inline-flex cursor-pointer items-center justify-center gap-2 rounded-[4px] border border-white/14 bg-[#1E2533] px-5 py-2.5 text-sm font-semibold text-[#F2F4F8] whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Restart</span>
                </button>
                <button
                  type="button"
                  onClick={onExitToMenu}
                  className="arcade-btn inline-flex cursor-pointer items-center justify-center gap-2 rounded-[4px] border border-white/14 bg-[#161B25] px-5 py-2.5 text-sm font-semibold text-[#C5CEDE] whitespace-nowrap shrink-0"
                >
                  <Home className="h-4 w-4" aria-hidden="true" />
                  <span>Main Menu</span>
                </button>
              </div>
            </div>
          )}

          {/* LEVEL CLEAR OVERLAY */}
          {hud.phase === 'LEVEL_CLEAR' && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0E1117]/86 px-6 text-center backdrop-blur-xs">
              <p className="text-xs font-semibold tracking-widest text-[#36B37E] uppercase">
                Stage Cleared
              </p>
              <h2 className="font-pixel mt-1 text-3xl font-bold text-[#F2F4F8] sm:text-4xl">
                Level {hud.level}
              </h2>

              <div className="mt-4 flex items-center gap-2" aria-label={`Earned ${hud.starsEarned} of 3 stars`}>
                {[1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    className={`h-7 w-7 ${
                      s <= hud.starsEarned
                        ? 'fill-[#F5B731] text-[#F5B731]'
                        : 'text-[#394254]'
                    }`}
                  />
                ))}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm text-[#C5CEDE]">
                <span>
                  Score <strong className="font-tabular text-[#F2F4F8]">{hud.score.toLocaleString()}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#F5B731]">
                  <Coins className="h-4 w-4" aria-hidden="true" />
                  <strong className="font-tabular">+{hud.levelBonus} Bonus</strong>
                </span>
              </div>

              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  disabled={adPending}
                  onClick={handleNextLevel}
                  className="arcade-btn arcade-btn-primary inline-flex cursor-pointer items-center justify-center gap-2 rounded-[4px] bg-[#F5B731] px-6 py-3 text-sm font-bold text-[#0E1117] disabled:cursor-wait disabled:opacity-70 whitespace-nowrap shrink-0"
                >
                  <span className="font-pixel">
                    {adPending ? 'Loading...' : `Next Level ${hud.level + 1}`}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={adPending}
                  onClick={onExitToMenu}
                  className="arcade-btn inline-flex cursor-pointer items-center justify-center gap-2 rounded-[4px] border border-white/14 bg-[#1E2533] px-5 py-3 text-sm font-semibold text-[#F2F4F8] whitespace-nowrap shrink-0"
                >
                  <span>Main Menu</span>
                </button>
              </div>
            </div>
          )}

          {/* GAME OVER OVERLAY */}
          {hud.phase === 'GAME_OVER' && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0E1117]/88 px-6 text-center backdrop-blur-xs">
              <h2 className="font-pixel text-3xl font-bold text-[#E04F45] sm:text-4xl">
                Game Over
              </h2>
              <p className="mt-2 text-xs text-[#9BA5B7]">
                Reached Level {hud.level} · {modeCfg.name}
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-[#C5CEDE]">
                <span>
                  Score <strong className="font-tabular text-[#F2F4F8]">{hud.score.toLocaleString()}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Best <strong className="font-tabular text-[#F5B731]">{hud.bestScore.toLocaleString()}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#F5B731]">
                  <Coins className="h-4 w-4" aria-hidden="true" />
                  <strong className="font-tabular">+{hud.coinsRun}</strong>
                </span>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                {!revivedThisRun && (
                  <button
                    type="button"
                    disabled={adPending}
                    onClick={handleRewardedRevive}
                    className="arcade-btn inline-flex cursor-pointer items-center justify-center gap-2 rounded-[4px] border border-[#36B37E]/60 bg-[#36B37E] px-5 py-3 text-sm font-bold text-[#062116] hover:bg-[#43C78F] disabled:cursor-wait disabled:opacity-70 whitespace-nowrap shrink-0"
                  >
                    <Film className="h-4 w-4" aria-hidden="true" />
                    <span>{adPending ? 'Loading...' : 'Continue (Watch Ad)'}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={adPending}
                  onClick={handlePlayAgain}
                  className="arcade-btn arcade-btn-primary inline-flex cursor-pointer items-center justify-center gap-2 rounded-[4px] bg-[#F5B731] px-6 py-3 text-sm font-bold text-[#0E1117] disabled:cursor-wait disabled:opacity-70 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span className="font-pixel">Play Again</span>
                </button>

                <button
                  type="button"
                  disabled={adPending}
                  onClick={onExitToMenu}
                  className="arcade-btn inline-flex cursor-pointer items-center justify-center gap-2 rounded-[4px] border border-white/14 bg-[#1E2533] px-5 py-3 text-sm font-semibold text-[#F2F4F8] whitespace-nowrap shrink-0"
                >
                  <span>Main Menu</span>
                </button>
              </div>

              {adFeedback && (
                <p className="mt-3 text-xs text-[#C5CEDE]">{adFeedback}</p>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Bottom Active Power-Up Strip & Quiet Controls Line */}
      <footer className="flex min-h-[30px] w-full max-w-[960px] flex-wrap items-center justify-between gap-2 pt-1.5 text-xs text-[#8D99AE]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {hud.activePowerUps.length === 0 && !hud.shieldActive ? (
            <span>Bricks left: <strong className="font-tabular text-[#C5CEDE]">{hud.bricksRemaining}/{hud.bricksTotal}</strong></span>
          ) : (
            <>
              {hud.shieldActive && (
                <span className="font-semibold text-[#4CC9B0]">Shield Active</span>
              )}
              {hud.activePowerUps.map((pu) => (
                <div key={pu.type} className="flex items-center gap-2">
                  <span className="font-semibold" style={{ color: pu.color }}>
                    {pu.label}
                  </span>
                  <div className="h-1.5 w-14 overflow-hidden rounded-full bg-[#232B3B]">
                    <div
                      className="h-full"
                      style={{
                        width: `${Math.min(100, (pu.remaining / pu.total) * 100)}%`,
                        backgroundColor: pu.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </>
          )}
        </div>

        <span className="hidden sm:inline">
          Mouse / Touch / Arrows to move · Space to launch or fire laser · P to pause
        </span>
      </footer>
    </div>
  );
}
