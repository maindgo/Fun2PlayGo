import { Check, Coins, Film, Lock } from 'lucide-react';
import { useState } from 'react';
import { arcadeAudio } from '../game/audio';
import { PADDLE_SKINS } from '../game/constants';
import { crazyGames } from '../game/crazygames';
import { PaddleSkinPreview, PlayerProgress } from '../game/types';
import { ModalShell } from './ModalShell';

interface StoreModalProps {
  progress: PlayerProgress;
  displayCoins?: number;
  unlimitedCoins?: boolean;
  onBuySkin: (skinId: string, price: number) => void;
  onEquipSkin: (skinId: string) => void;
  onRewardCoins: (amount: number) => void;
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

export function StoreModal({
  progress,
  displayCoins,
  unlimitedCoins = false,
  onBuySkin,
  onEquipSkin,
  onRewardCoins,
  onClose,
}: StoreModalProps) {
  const [adBusy, setAdBusy] = useState(false);
  const [adNotice, setAdNotice] = useState<string | null>(null);

  const handleRewardedCoins = async () => {
    if (adBusy) return;
    setAdBusy(true);
    setAdNotice(null);
    const rewarded = await crazyGames.requestAd('rewarded');
    setAdBusy(false);
    if (rewarded) {
      onRewardCoins(75);
      setAdNotice('+75 Coins added to your balance!');
    } else {
      setAdNotice('Ad unavailable right now. Collect coins by breaking bricks!');
    }
  };

  return (
    <ModalShell
      title="Paddle Store"
      subtitle="Unlock and equip custom arcade paddles using coins earned in-game"
      onClose={onClose}
      maxWidthClass="max-w-3xl"
    >
      {/* Balance + Rewarded Ad Coins Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-[5px] border border-[#F5B731]/30 bg-[#1B202B] p-4">
        <div>
          <p className="text-xs font-medium text-[#9BA5B7]">Your Coin Balance</p>
          <div className="mt-1 flex items-center gap-2">
            <Coins className="h-5 w-5 text-[#F5B731]" aria-hidden="true" />
            <span className="font-tabular text-2xl font-bold text-[#F5B731]">
              {(displayCoins ?? progress.coins).toLocaleString()}
              {unlimitedCoins ? ' (∞)' : ''}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          <button
            type="button"
            disabled={adBusy}
            onClick={handleRewardedCoins}
            className="arcade-btn arcade-btn-primary inline-flex cursor-pointer items-center gap-2 rounded-[4px] bg-[#F5B731] px-4 py-2 text-xs font-bold text-[#0E1117] hover:bg-[#FFC647] disabled:cursor-wait disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Film className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{adBusy ? 'Loading Ad...' : 'Watch Ad for +75 Coins'}</span>
          </button>
          {adNotice && (
            <p className="text-[11px] font-medium text-[#C5CEDE]">{adNotice}</p>
          )}
        </div>
      </div>

      {/* Functional Paddle Skins Grid */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {PADDLE_SKINS.map((skin) => {
          const isUnlocked = progress.unlockedSkins.includes(skin.id) || skin.price === 0;
          const isEquipped = progress.equippedSkin === skin.id;
          const canAfford = unlimitedCoins || progress.coins >= skin.price;

          return (
            <article
              key={skin.id}
              className={`flex flex-col rounded-[5px] border p-3.5 transition-colors ${
                isEquipped
                  ? 'border-[#F5B731] bg-[#212938]'
                  : 'border-white/10 bg-[#1B212E]'
              }`}
            >
              <PaddleArt skin={skin} />

              <div className="mt-3 flex-1">
                <h4 className="text-sm font-bold text-[#F2F4F8]">{skin.name}</h4>
                <p className="mt-1 text-xs leading-relaxed text-[#9BA5B7]">{skin.description}</p>
              </div>

              <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-white/8 pt-3">
                <span className="inline-flex items-center gap-1 font-tabular text-xs font-bold text-[#F5B731]">
                  {isUnlocked ? (
                    <span className="text-[#36B37E]">Owned</span>
                  ) : (
                    <>
                      <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                      {skin.price}
                    </>
                  )}
                </span>

                {isEquipped ? (
                  <span className="inline-flex items-center gap-1 rounded-[4px] border border-[#F5B731]/50 bg-[#F5B731]/15 px-3 py-1.5 text-xs font-bold text-[#F5B731] whitespace-nowrap shrink-0">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Equipped
                  </span>
                ) : isUnlocked ? (
                  <button
                    type="button"
                    onClick={() => {
                      arcadeAudio.playClick();
                      onEquipSkin(skin.id);
                    }}
                    className="cursor-pointer rounded-[4px] border border-white/16 bg-[#262F40] px-3 py-1.5 text-xs font-semibold text-[#F2F4F8] hover:border-[#F5B731] hover:text-[#F5B731] whitespace-nowrap shrink-0"
                  >
                    Equip
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => {
                      if (!canAfford) return;
                      onBuySkin(skin.id, skin.price);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 ${
                      canAfford
                        ? 'cursor-pointer bg-[#F5B731] text-[#0E1117] hover:bg-[#FFC647]'
                        : 'cursor-not-allowed border border-white/10 bg-[#151A24] text-[#68738A]'
                    }`}
                  >
                    {!canAfford && <Lock className="h-3 w-3" aria-hidden="true" />}
                    <span>Buy</span>
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </ModalShell>
  );
}
