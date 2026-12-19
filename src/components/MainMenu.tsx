import { Gift, Layers, Play, Settings, ShoppingBag, Sliders } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import arcadeBgImg from '../assets/images/fun2playgo_arcade_bg_1797167280470.jpg';
import { GAME_MODES, PADDLE_SKINS } from '../game/constants';
import { MenuModal, PlayerProgress } from '../game/types';
import { AttractCanvas } from './AttractCanvas';
import { BetaBanner } from './BetaBanner';

interface MainMenuProps {
  progress: PlayerProgress;
  canClaimDaily: boolean;
  onClaimDaily: () => void;
  onStartGame: () => void;
  onOpenModal: (modal: MenuModal) => void;
}

export function MainMenu({
  progress,
  canClaimDaily,
  onClaimDaily,
  onStartGame,
  onOpenModal,
}: MainMenuProps) {
  const [bgFailed, setBgFailed] = useState(false);
  const currentMode = GAME_MODES[progress.selectedMode];
  const currentSkin = PADDLE_SKINS.find((s) => s.id === progress.equippedSkin) ?? PADDLE_SKINS[0];

  return (
    <div className="relative flex min-h-dvh w-full flex-col overflow-hidden bg-[#0E1117]">
      {/* Top Scrolling Feature Ticker */}
      <BetaBanner />

      {/* Bundled Relative Retro Arcade Backdrop */}
      {!bgFailed && (
        <div className="pointer-events-none absolute inset-0 z-0">
          <img
            src={arcadeBgImg}
            alt="Retro arcade cabinet hall background"
            referrerPolicy="no-referrer"
            onError={() => setBgFailed(true)}
            className="h-full w-full object-cover object-center opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0E1117]/82 via-[#0E1117]/74 to-[#0E1117]/94" />
        </div>
      )}

      {/* Live AI-played brick breaker attract mode */}
      <AttractCanvas />

      <div className="pointer-events-none absolute inset-0 z-[2] bg-[radial-gradient(circle_at_50%_46%,rgba(14,17,23,0.72)_0%,rgba(14,17,23,0.22)_58%,rgba(14,17,23,0.58)_100%)]" />
      <div className="pointer-events-none absolute inset-0 z-[2] arcade-scanlines opacity-18" />

      {/* Main Content */}
      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-6 py-8">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="flex w-full max-w-xl flex-col items-center text-center"
        >
          {/* Decorative pixel brick motif */}
          <div className="mb-5 flex items-center gap-1.5" aria-hidden="true">
            {['#E04F45', '#F07C2E', '#F5B731', '#36B37E', '#3B82C4'].map((color) => (
              <span
                key={color}
                className="h-2.5 w-9 rounded-[2px] border-t border-white/35"
                style={{ backgroundColor: color }}
              />
            ))}
          </div>

          <h1 className="font-pixel text-4xl font-bold tracking-wide text-[#F2F4F8] sm:text-6xl">
            Fun<span className="text-[#F5B731]">2</span>Play<span className="text-[#E04F45]">Go</span>
          </h1>

          {/* Unboxed clean metadata strip */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-medium text-[#C5CEDE] sm:text-sm">
            <span>Made by TNT</span>
            <span aria-hidden="true" className="text-[#566277]">·</span>
            <span>
              Best <strong className="font-tabular text-[#F2F4F8]">{progress.highScore.toLocaleString()}</strong>
            </span>
            <span aria-hidden="true" className="text-[#566277]">·</span>
            <span>
              Coins <strong className="font-tabular text-[#F5B731]">{progress.coins.toLocaleString()}</strong>
            </span>
            <span aria-hidden="true" className="text-[#566277]">·</span>
            <span>Level {progress.selectedLevel}</span>
          </div>

          {/* 5 Core Arcade Menu Options */}
          <nav
            aria-label="Main menu"
            className="mt-8 flex w-full max-w-sm flex-col gap-3"
          >
            <button
              type="button"
              onClick={onStartGame}
              className="arcade-btn arcade-btn-primary flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-[4px] border border-[#FFE08A]/50 bg-[#F5B731] px-6 py-3.5 text-sm font-bold tracking-wide text-[#0E1117] hover:bg-[#FFC647] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5B731] sm:text-base"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span className="font-pixel">
                {progress.selectedLevel > 1 ? `Play Level ${progress.selectedLevel}` : 'Play Now'}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onOpenModal('LEVELS')}
                className="arcade-btn flex cursor-pointer items-center justify-center gap-2 rounded-[4px] border border-white/12 bg-[#161B25]/92 px-4 py-3 text-sm font-semibold text-[#F2F4F8] hover:border-[#F5B731]/60 hover:bg-[#1E2533] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5B731]"
              >
                <Layers className="h-4 w-4 text-[#3B82C4]" aria-hidden="true" />
                <span>Levels</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenModal('MODES')}
                className="arcade-btn flex cursor-pointer items-center justify-center gap-2 rounded-[4px] border border-white/12 bg-[#161B25]/92 px-4 py-3 text-sm font-semibold text-[#F2F4F8] hover:border-[#F5B731]/60 hover:bg-[#1E2533] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5B731]"
              >
                <Sliders className="h-4 w-4 text-[#36B37E]" aria-hidden="true" />
                <span>Mode</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenModal('SETTINGS')}
                className="arcade-btn flex cursor-pointer items-center justify-center gap-2 rounded-[4px] border border-white/12 bg-[#161B25]/92 px-4 py-3 text-sm font-semibold text-[#F2F4F8] hover:border-[#F5B731]/60 hover:bg-[#1E2533] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5B731]"
              >
                <Settings className="h-4 w-4 text-[#9BA5B7]" aria-hidden="true" />
                <span>Settings</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenModal('STORE')}
                className="arcade-btn flex cursor-pointer items-center justify-center gap-2 rounded-[4px] border border-white/12 bg-[#161B25]/92 px-4 py-3 text-sm font-semibold text-[#F2F4F8] hover:border-[#F5B731]/60 hover:bg-[#1E2533] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5B731]"
              >
                <ShoppingBag className="h-4 w-4 text-[#F5B731]" aria-hidden="true" />
                <span>Store</span>
              </button>
            </div>
            {canClaimDaily && (
              <button
                type="button"
                onClick={onClaimDaily}
                className="arcade-btn mt-1 flex w-full cursor-pointer items-center justify-center gap-2 rounded-[4px] border border-[#36B37E]/55 bg-[#152922]/95 px-4 py-2.5 text-xs font-bold text-[#6CE2AE] hover:bg-[#1B352C] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#36B37E]"
              >
                <Gift className="h-4 w-4" aria-hidden="true" />
                <span>Claim Daily Bonus (+50 Coins)</span>
              </button>
            )}
          </nav>

          {/* Active Mode & Equipped Paddle Summary */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs text-[#9BA5B7]">
            <span>Mode: <strong className="text-[#F2F4F8]">{currentMode.name}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Paddle: <strong className="text-[#F5B731]">{currentSkin.name}</strong></span>
          </div>
        </motion.div>
      </main>

      {/* Clean Arcade Footer — Zero external links or coming-soon notices */}
      <footer className="relative z-10 flex w-full flex-wrap items-center justify-between gap-2 border-t border-white/8 bg-[#0E1117]/80 px-6 py-3 text-xs text-[#7E899E]">
        <span>Fun2PlayGo · Made by TNT</span>
        <span>Mouse, Touch, or Arrow Keys to Play</span>
      </footer>
    </div>
  );
}
