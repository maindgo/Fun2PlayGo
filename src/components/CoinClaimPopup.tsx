import { Coins } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect } from 'react';

export interface CoinClaimData {
  id: number;
  amount: number;
  title: string;
  subtitle: string;
  totalCoins: number;
  unlimitedCoins?: boolean;
}

interface CoinClaimPopupProps {
  claim: CoinClaimData;
  onClose: () => void;
}

const SPARK_OFFSETS = [
  { x: -64, y: -38, delay: 0.02, color: '#FFE08A' },
  { x: 66, y: -34, delay: 0.05, color: '#F5B731' },
  { x: -46, y: 26, delay: 0.08, color: '#36B37E' },
  { x: 52, y: 22, delay: 0.04, color: '#FFE08A' },
  { x: 0, y: -56, delay: 0.01, color: '#FFFFFF' },
  { x: -78, y: -4, delay: 0.09, color: '#F5B731' },
  { x: 78, y: -2, delay: 0.07, color: '#36B37E' },
];

export function CoinClaimPopup({ claim, onClose }: CoinClaimPopupProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="coin-claim-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090C12]/78 px-4 backdrop-blur-xs"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.82, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 10 }}
        transition={{ type: 'spring', stiffness: 420, damping: 26 }}
        onClick={(e) => e.stopPropagation()}
        className="relative flex w-full max-w-xs flex-col items-center overflow-hidden rounded-[8px] border border-[#F5B731]/55 bg-[#151B26] px-6 py-7 text-center shadow-[0_24px_64px_rgba(0,0,0,0.75)]"
      >
        {/* Subtle top warm arcade highlight bar */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#E04F45] via-[#F5B731] to-[#36B37E]" />

        {/* Dropping Coin Emblem + Pixel Sparks */}
        <div className="relative mb-4 flex h-20 w-20 items-center justify-center">
          {SPARK_OFFSETS.map((spark, idx) => (
            <motion.span
              key={idx}
              initial={{ opacity: 1, scale: 0, x: 0, y: 0 }}
              animate={{ opacity: 0, scale: 1.1, x: spark.x, y: spark.y }}
              transition={{ duration: 0.65, delay: spark.delay, ease: 'easeOut' }}
              style={{ backgroundColor: spark.color }}
              className="pointer-events-none absolute h-2 w-2 rounded-[1px]"
              aria-hidden="true"
            />
          ))}

          <motion.div
            initial={{ y: -38, scale: 0.7, rotate: -18 }}
            animate={{ y: [0, -8, 0], scale: 1, rotate: 0 }}
            transition={{
              y: { duration: 0.45, ease: 'easeOut' },
              scale: { duration: 0.35, ease: 'easeOut' },
              rotate: { duration: 0.4, ease: 'easeOut' },
            }}
            className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#FFF0B3] bg-gradient-to-b from-[#FFD45C] via-[#F5B731] to-[#C88412] shadow-[0_8px_28px_rgba(245,183,49,0.45)]"
          >
            <Coins className="h-8 w-8 text-[#3A2200]" aria-hidden="true" />
          </motion.div>
        </div>

        <p
          id="coin-claim-title"
          className="text-xs font-bold tracking-widest text-[#36B37E] uppercase"
        >
          {claim.title}
        </p>

        <motion.p
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.08, duration: 0.25 }}
          className="font-pixel font-tabular mt-2 text-3xl font-bold text-[#F5B731]"
        >
          +{claim.amount.toLocaleString()} Coins
        </motion.p>

        <p className="mt-2 text-xs text-[#C5CEDE]">{claim.subtitle}</p>

        <p className="mt-3 rounded-[4px] border border-white/10 bg-[#0E1117] px-3 py-1.5 text-xs text-[#9BA5B7]">
          Balance:{' '}
          <strong className="font-tabular text-[#F5B731]">
            {claim.totalCoins.toLocaleString()} Coins{claim.unlimitedCoins ? ' (∞)' : ''}
          </strong>
        </p>

        <button
          type="button"
          onClick={onClose}
          className="arcade-btn arcade-btn-primary mt-5 w-full cursor-pointer rounded-[4px] bg-[#F5B731] px-5 py-2.5 text-sm font-bold text-[#0E1117] hover:bg-[#FFC647] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5B731]"
        >
          <span className="font-pixel">Awesome!</span>
        </button>
      </motion.div>
    </motion.div>
  );
}
