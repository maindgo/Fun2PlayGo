import { Check, Coins, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect } from 'react';
import { PaddleSkinPreview } from '../game/types';

export interface PurchaseUnlockData {
  id: number;
  skin: PaddleSkinPreview;
  remainingCoins: number;
  unlimitedCoins?: boolean;
}

interface PurchaseSuccessPopupProps {
  unlock: PurchaseUnlockData;
  onClose: () => void;
}

const DISPLAY_DURATION_MS = 4200;

const CONFETTI_BURST = [
  { x: -120, y: -62, rot: -45, delay: 0.02, color: '#F5B731', w: 9, h: 5 },
  { x: 118, y: -58, rot: 40, delay: 0.04, color: '#E04F45', w: 8, h: 5 },
  { x: -96, y: -96, rot: 25, delay: 0.06, color: '#36B37E', w: 7, h: 7 },
  { x: 94, y: -98, rot: -30, delay: 0.03, color: '#3B82C4', w: 9, h: 5 },
  { x: -138, y: 12, rot: -60, delay: 0.08, color: '#FFF0B3', w: 7, h: 7 },
  { x: 136, y: 16, rot: 55, delay: 0.05, color: '#F5B731', w: 10, h: 5 },
  { x: -72, y: 58, rot: 35, delay: 0.1, color: '#3B82C4', w: 8, h: 5 },
  { x: 76, y: 54, rot: -20, delay: 0.07, color: '#36B37E', w: 8, h: 5 },
  { x: -24, y: -112, rot: 15, delay: 0.02, color: '#E04F45', w: 7, h: 7 },
  { x: 28, y: -108, rot: -25, delay: 0.06, color: '#FFF0B3', w: 8, h: 5 },
  { x: -108, y: -26, rot: 65, delay: 0.12, color: '#FF756B', w: 6, h: 6 },
  { x: 108, y: -24, rot: -70, delay: 0.11, color: '#6CE2AE', w: 6, h: 6 },
];

export function PurchaseSuccessPopup({ unlock, onClose }: PurchaseSuccessPopupProps) {
  const { skin, remainingCoins } = unlock;

  useEffect(() => {
    const timer = window.setTimeout(onClose, DISPLAY_DURATION_MS);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="purchase-unlock-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090C12]/82 px-4 backdrop-blur-xs"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.72, y: 26 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 12 }}
        transition={{ type: 'spring', stiffness: 360, damping: 22 }}
        onClick={(e) => e.stopPropagation()}
        className="relative flex w-full max-w-sm flex-col items-center overflow-hidden rounded-[8px] border border-[#F5B731]/65 bg-[#141A24] px-6 py-7 text-center shadow-[0_28px_80px_rgba(0,0,0,0.82)]"
      >
        {/* Top arcade rainbow accent */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#3B82C4] via-[#F5B731] to-[#E04F45]" />

        {/* Eyebrow Badge */}
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="inline-flex items-center gap-1.5 text-xs font-bold tracking-widest text-[#F5B731] uppercase"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span id="purchase-unlock-title">New Paddle Unlocked!</span>
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        </motion.div>

        {/* Animated Paddle Showcase Stage */}
        <div className="relative mt-4 flex h-36 w-full items-center justify-center overflow-hidden rounded-[6px] border border-white/10 bg-[#0B0F17]">
          {/* Rotating starburst rays behind the item */}
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
            style={{
              background: `conic-gradient(from 0deg, transparent 0deg, ${skin.glowColor} 22deg, transparent 44deg, transparent 90deg, ${skin.glowColor} 112deg, transparent 134deg, transparent 180deg, ${skin.glowColor} 202deg, transparent 224deg, transparent 270deg, ${skin.glowColor} 292deg, transparent 314deg)`,
            }}
            className="pointer-events-none absolute h-64 w-64 rounded-full opacity-90"
            aria-hidden="true"
          />

          {/* Radial ambient spotlight */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(circle at 50% 58%, ${skin.glowColor} 0%, transparent 66%)`,
            }}
            aria-hidden="true"
          />

          {/* Pixel confetti burst */}
          {CONFETTI_BURST.map((p, idx) => (
            <motion.span
              key={idx}
              initial={{ opacity: 1, scale: 0.3, x: 0, y: 8, rotate: 0 }}
              animate={{ opacity: 0, scale: 1.1, x: p.x, y: p.y, rotate: p.rot }}
              transition={{ duration: 1.15, delay: p.delay, ease: 'easeOut' }}
              style={{
                backgroundColor: p.color,
                width: `${p.w}px`,
                height: `${p.h}px`,
              }}
              className="pointer-events-none absolute rounded-[1px]"
              aria-hidden="true"
            />
          ))}

          {/* Playful bouncing arcade ball above the newly unlocked paddle */}
          <motion.div
            animate={{ y: [-38, -2, -38], scaleX: [0.96, 1.16, 0.96], scaleY: [1.04, 0.84, 1.04] }}
            transition={{ duration: 0.72, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none relative z-10 mb-14 h-4 w-4 rounded-full bg-gradient-to-br from-white via-[#E4E9F2] to-[#8C9AB0] shadow-[0_0_12px_rgba(245,183,49,0.7)]"
            aria-hidden="true"
          />

          {/* Large Hero Paddle SVG with float + entrance pop + sweeping sheen */}
          <motion.div
            initial={{ scale: 0.25, rotate: -10, opacity: 0 }}
            animate={{
              scale: [0.25, 1.14, 1],
              rotate: [-10, 3, 0],
              y: [0, -5, 0],
              opacity: 1,
            }}
            transition={{
              scale: { duration: 0.55, times: [0, 0.65, 1], ease: 'easeOut' },
              rotate: { duration: 0.55, times: [0, 0.65, 1], ease: 'easeOut' },
              opacity: { duration: 0.25 },
              y: { duration: 2.1, repeat: Infinity, ease: 'easeInOut', delay: 0.55 },
            }}
            className="absolute bottom-7 z-10 flex items-center justify-center"
          >
            <div className="relative overflow-hidden rounded-[6px] shadow-[0_10px_28px_rgba(0,0,0,0.65)]">
              <svg
                width="216"
                height="32"
                viewBox="0 0 148 22"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient
                    id={`unlock-grad-${skin.id}`}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="22"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor={skin.bodyGradient[0]} />
                    <stop offset="100%" stopColor={skin.bodyGradient[1]} />
                  </linearGradient>
                </defs>
                <rect x="0" y="0" width="148" height="22" rx="4" fill={`url(#unlock-grad-${skin.id})`} />
                <rect x="0" y="0" width="16" height="22" rx="3" fill={skin.tipColor} />
                <rect x="132" y="0" width="16" height="22" rx="3" fill={skin.tipColor} />
                <rect x="62" y="4" width="24" height="14" rx="2" fill={skin.accentColor} />
                <rect x="22" y="9" width="4.5" height="4.5" fill={skin.rivetColor} />
                <rect x="121.5" y="9" width="4.5" height="4.5" fill={skin.rivetColor} />
                <rect x="2" y="2" width="144" height="2.5" fill="rgba(255,255,255,0.52)" />
              </svg>

              {/* Sweeping metallic shine beam across the paddle */}
              <motion.div
                initial={{ x: '-140%' }}
                animate={{ x: '260%' }}
                transition={{
                  duration: 1.05,
                  repeat: Infinity,
                  repeatDelay: 0.9,
                  delay: 0.35,
                  ease: 'easeInOut',
                }}
                className="pointer-events-none absolute inset-y-0 w-16 skew-x-[-24deg] bg-gradient-to-r from-transparent via-white/55 to-transparent"
                aria-hidden="true"
              />
            </div>
          </motion.div>
        </div>

        {/* Item Title & Description */}
        <motion.h2
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.16, duration: 0.25 }}
          className="font-pixel mt-5 text-2xl font-bold text-[#F2F4F8]"
        >
          {skin.name}
        </motion.h2>

        <p className="mt-1.5 text-xs leading-relaxed text-[#9BA5B7]">{skin.description}</p>

        {/* Status & Remaining Balance */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-[4px] border border-[#36B37E]/45 bg-[#36B37E]/15 px-2.5 py-1 font-semibold text-[#6CE2AE]">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Equipped Now
          </span>
          <span className="inline-flex items-center gap-1 rounded-[4px] border border-white/10 bg-[#0E1117] px-2.5 py-1 text-[#C5CEDE]">
            <Coins className="h-3.5 w-3.5 text-[#F5B731]" aria-hidden="true" />
            <strong className="font-tabular text-[#F5B731]">
              {remainingCoins.toLocaleString()}
              {unlock.unlimitedCoins ? ' (∞)' : ''}
            </strong>
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="arcade-btn arcade-btn-primary mt-5 w-full cursor-pointer rounded-[4px] bg-[#F5B731] px-5 py-2.5 text-sm font-bold text-[#0E1117] hover:bg-[#FFC647] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5B731]"
        >
          <span className="font-pixel">Awesome!</span>
        </button>

        {/* Auto-close 4.2s showcase progress bar */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-[#0A0D14]">
          <motion.div
            initial={{ scaleX: 1 }}
            animate={{ scaleX: 0 }}
            transition={{ duration: DISPLAY_DURATION_MS / 1000, ease: 'linear' }}
            style={{ transformOrigin: 'left center' }}
            className="h-full w-full bg-[#F5B731]"
          />
        </div>
      </motion.div>
    </motion.div>
  );
}
