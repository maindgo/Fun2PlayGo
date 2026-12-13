import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { arcadeAudio } from '../game/audio';

interface SplashSequenceProps {
  onComplete: () => void;
}

type SplashStage = 'TNT' | 'TITLE' | 'LOADING';

const LOADING_MESSAGES = [
  'Stacking retro brick walls',
  'Priming TNT chain blocks',
  'Polishing arcade paddles',
  'Calibrating ball physics',
  'Ready to play',
];

const TNT_EMBLEM_SRC = '/src/assets/images/tnt_arcade_emblem_1797167277961.jpg';

export function SplashSequence({ onComplete }: SplashSequenceProps) {
  const [stage, setStage] = useState<SplashStage>('TNT');
  const [progress, setProgress] = useState(0);
  const [emblemFailed, setEmblemFailed] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => {
      setStage('TITLE');
    }, 1750);

    const t2 = window.setTimeout(() => {
      setStage('LOADING');
    }, 3450);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  useEffect(() => {
    if (stage !== 'LOADING') return;
    let raf = 0;
    const start = performance.now();
    const duration = 1700;

    let finishTimeout: number | null = null;
    const tick = (now: number) => {
      const ratio = Math.min(1, (now - start) / duration);
      // Slight retro stepped feel while staying smooth
      const eased = 1 - Math.pow(1 - ratio, 2.2);
      setProgress(Math.round(eased * 100));
      if (ratio < 1) {
        raf = window.requestAnimationFrame(tick);
      } else {
        finishTimeout = window.setTimeout(onComplete, 260);
      }
    };
    raf = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(raf);
      if (finishTimeout !== null) window.clearTimeout(finishTimeout);
    };
  }, [stage, onComplete]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        arcadeAudio.unlock();
        onComplete();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onComplete]);

  const msgIndex = Math.min(
    LOADING_MESSAGES.length - 1,
    Math.floor((progress / 100) * LOADING_MESSAGES.length),
  );

  return (
    <div
      className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden bg-[#0E1117] px-6 select-none"
      onClick={() => {
        arcadeAudio.unlock();
      }}
    >
      <div className="pointer-events-none absolute inset-0 arcade-scanlines opacity-30" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(245,183,49,0.08)_0%,rgba(14,17,23,0)_62%)]" />

      <AnimatePresence mode="wait">
        {stage === 'TNT' && (
          <motion.div
            key="tnt"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.06 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex flex-col items-center text-center"
          >
            {!emblemFailed ? (
              <div className="mb-6 h-32 w-32 overflow-hidden rounded-lg border border-[#E04F45]/40 bg-[#0E1117] shadow-[0_14px_40px_rgba(224,79,69,0.22)] sm:h-40 sm:w-40">
                <img
                  src={TNT_EMBLEM_SRC}
                  alt="TNT Studio Emblem"
                  referrerPolicy="no-referrer"
                  onError={() => setEmblemFailed(true)}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : (
              <div className="mb-6 flex h-32 w-32 items-center justify-center rounded-lg border-2 border-[#F5B731] bg-[#B72D24] sm:h-40 sm:w-40">
                <span className="font-pixel text-3xl text-[#F5B731]">TNT</span>
              </div>
            )}

            <p className="text-sm font-semibold tracking-[0.26em] text-[#9BA5B7] uppercase sm:text-base">
              Made By
            </p>
            <h1 className="font-pixel mt-2 text-5xl font-bold tracking-wider text-[#E04F45] sm:text-6xl">
              TNT
            </h1>
          </motion.div>
        )}

        {stage === 'TITLE' && (
          <motion.div
            key="title"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex flex-col items-center text-center"
          >
            {/* Miniature decorative retro brick strip */}
            <div className="mb-6 flex items-center gap-1.5" aria-hidden="true">
              {['#E04F45', '#F07C2E', '#F5B731', '#36B37E', '#3B82C4'].map((color, idx) => (
                <motion.span
                  key={color}
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.06, duration: 0.25 }}
                  className="h-3.5 w-10 rounded-[2px] border-t-2 border-white/30 shadow-md"
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>

            <h1 className="font-pixel text-4xl font-bold tracking-wide text-[#F2F4F8] sm:text-6xl md:text-7xl">
              Fun<span className="text-[#F5B731]">2</span>Play<span className="text-[#E04F45]">Go</span>
            </h1>
            <p className="mt-4 text-sm font-medium tracking-[0.18em] text-[#9BA5B7] uppercase sm:text-base">
              Retro Brick Breaker Arcade
            </p>
          </motion.div>
        )}

        {stage === 'LOADING' && (
          <motion.div
            key="loading"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="relative z-10 flex w-full max-w-md flex-col items-center text-center"
          >
            <h2 className="font-pixel text-2xl font-bold tracking-wide text-[#F2F4F8] sm:text-3xl">
              Fun<span className="text-[#F5B731]">2</span>Play<span className="text-[#E04F45]">Go</span>
            </h2>

            <div className="mt-8 w-full">
              <div className="mb-2 flex items-center justify-between text-xs text-[#9BA5B7]">
                <span>{LOADING_MESSAGES[msgIndex]}</span>
                <span className="font-tabular font-bold text-[#F5B731]">{progress}%</span>
              </div>

              <div className="h-5 w-full overflow-hidden rounded-[3px] border border-white/15 bg-[#161B25] p-1">
                <div
                  className="h-full rounded-[1px] bg-[#F5B731] transition-[width] duration-75 ease-out"
                  style={{
                    width: `${progress}%`,
                    backgroundImage:
                      'repeating-linear-gradient(90deg, rgba(255,255,255,0) 0px, rgba(255,255,255,0) 14px, rgba(14,17,23,0.35) 14px, rgba(14,17,23,0.35) 17px)',
                  }}
                />
              </div>
            </div>

            <p className="mt-5 text-xs text-[#7E899E]">
              Endless levels · Power-ups · TNT chain blasts
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => {
          arcadeAudio.playClick();
          onComplete();
        }}
        className="fixed right-6 bottom-6 z-20 cursor-pointer border-b border-transparent px-2 py-1 text-xs font-medium tracking-wider text-[#7E899E] transition-colors hover:border-[#F5B731] hover:text-[#F5B731] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5B731]"
      >
        Skip Intro
      </button>
    </div>
  );
}
