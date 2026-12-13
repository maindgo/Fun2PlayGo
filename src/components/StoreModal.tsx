import { Check, Coins, Copy, Mail } from 'lucide-react';
import { useState } from 'react';
import { ADMIN_EMAIL, PADDLE_SKINS } from '../game/constants';
import { PaddleSkinPreview, PlayerProgress } from '../game/types';
import { ModalShell } from './ModalShell';

interface StoreModalProps {
  progress: PlayerProgress;
  onClose: () => void;
}

function PaddleArt({ skin }: { skin: PaddleSkinPreview }) {
  return (
    <div
      className="flex h-16 w-full items-center justify-center rounded-[4px] bg-[#0E1117]"
      style={{ boxShadow: `inset 0 0 24px ${skin.glowColor}` }}
    >
      <svg
        width="148"
        height="22"
        viewBox="0 0 148 22"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`grad-${skin.id}`} x1="0" y1="0" x2="0" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={skin.bodyGradient[0]} />
            <stop offset="100%" stopColor={skin.bodyGradient[1]} />
          </linearGradient>
        </defs>
        <rect x="2" y="3" width="144" height="16" rx="3" fill={`url(#grad-${skin.id})`} />
        <rect x="2" y="3" width="14" height="16" rx="2" fill={skin.tipColor} />
        <rect x="132" y="3" width="14" height="16" rx="2" fill={skin.tipColor} />
        <rect x="64" y="6" width="20" height="10" rx="1" fill={skin.accentColor} />
        <rect x="22" y="9" width="4" height="4" fill={skin.rivetColor} />
        <rect x="122" y="9" width="4" height="4" fill={skin.rivetColor} />
        <rect x="4" y="4" width="140" height="2" fill="rgba(255,255,255,0.48)" />
      </svg>
    </div>
  );
}

export function StoreModal({ progress, onClose }: StoreModalProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(ADMIN_EMAIL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const mailSubject = encodeURIComponent(`Fun2PlayGo Coin Request — ${progress.playerId}`);
  const mailBody = encodeURIComponent(
    `Hello Fun2PlayGo Admin,\n\nI would like to request in-game coins.\n\nPlayer Reference ID: ${progress.playerId}\nCurrent Best Score: ${progress.highScore}\nHighest Level Reached: ${progress.maxUnlockedLevel}\nLocal Coins Collected: ${progress.coins}\n\nThank you!`,
  );

  return (
    <ModalShell
      title="Paddle Store"
      subtitle="Shop is coming soon · Preview upcoming custom paddles below"
      onClose={onClose}
      maxWidthClass="max-w-3xl"
    >
      {/* Coins & Manual Admin Distribution Info */}
      <div className="mb-6 rounded-[5px] border border-[#F5B731]/30 bg-[#1B202B] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#9BA5B7]">Your In-Game Coins</p>
            <div className="mt-1 flex items-center gap-2">
              <Coins className="h-5 w-5 text-[#F5B731]" aria-hidden="true" />
              <span className="font-tabular text-2xl font-bold text-[#F5B731]">
                {progress.coins.toLocaleString()}
              </span>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs text-[#9BA5B7]">Player Reference ID</p>
            <p className="font-tabular mt-0.5 text-sm font-bold text-[#F2F4F8]">
              {progress.playerId}
            </p>
          </div>
        </div>

        <div className="mt-4 border-t border-white/10 pt-4 text-xs leading-relaxed text-[#C5CEDE] sm:text-[13px]">
          <p>
            Shop purchasing and player accounts are <strong className="text-[#F5B731]">coming soon</strong>.
            Official store coins are distributed manually by the game admin via email requests at{' '}
            <strong className="text-[#F2F4F8]">{ADMIN_EMAIL}</strong>.
          </p>

          <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
            <a
              href={`mailto:${ADMIN_EMAIL}?subject=${mailSubject}&body=${mailBody}`}
              className="arcade-btn arcade-btn-primary inline-flex items-center gap-2 rounded-[4px] bg-[#F5B731] px-4 py-2 text-xs font-bold text-[#0E1117] hover:bg-[#FFC647] whitespace-nowrap shrink-0"
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Email Coin Request</span>
            </a>

            <button
              type="button"
              onClick={handleCopyEmail}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-white/14 bg-[#222938] px-3.5 py-2 text-xs font-semibold text-[#F2F4F8] hover:border-[#F5B731] whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#36B37E]" aria-hidden="true" />
                  <span>Copied Email</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-[#9BA5B7]" aria-hidden="true" />
                  <span>Copy {ADMIN_EMAIL}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Upcoming Custom Paddle Previews */}
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-bold text-[#F2F4F8]">Upcoming Custom Paddles</h3>
        <span className="text-xs text-[#9BA5B7]">Shop opens in next update</span>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {PADDLE_SKINS.map((skin) => (
          <article
            key={skin.id}
            className="flex flex-col rounded-[5px] border border-white/10 bg-[#1B212E] p-3.5"
          >
            <PaddleArt skin={skin} />

            <div className="mt-3 flex-1">
              <h4 className="text-sm font-bold text-[#F2F4F8]">{skin.name}</h4>
              <p className="mt-1 text-xs leading-relaxed text-[#9BA5B7]">{skin.description}</p>
            </div>

            <div className="mt-3.5 flex items-center justify-between border-t border-white/8 pt-2.5 text-xs">
              <span className="inline-flex items-center gap-1 font-tabular font-bold text-[#F5B731]">
                {skin.price === 0 ? (
                  <span className="text-[#36B37E]">Default</span>
                ) : (
                  <>
                    <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                    {skin.price}
                  </>
                )}
              </span>
              <span className="font-medium text-[#7E899E]">
                {skin.price === 0 ? 'Equipped' : 'Coming Soon'}
              </span>
            </div>
          </article>
        ))}
      </div>
    </ModalShell>
  );
}
