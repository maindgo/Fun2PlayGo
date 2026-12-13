import { Check } from 'lucide-react';
import { GAME_MODE_LIST } from '../game/constants';
import { GameModeId } from '../game/types';
import { ModalShell } from './ModalShell';

interface ModesModalProps {
  selectedMode: GameModeId;
  onSelectMode: (mode: GameModeId) => void;
  onClose: () => void;
}

export function ModesModal({ selectedMode, onSelectMode, onClose }: ModesModalProps) {
  return (
    <ModalShell
      title="Game Mode"
      subtitle="Choose how your endless brick breaker run plays"
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        {GAME_MODE_LIST.map((mode) => {
          const isActive = mode.id === selectedMode;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => onSelectMode(mode.id)}
              className={`flex cursor-pointer flex-col items-start rounded-[5px] border p-4 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5B731] ${
                isActive
                  ? 'border-[#F5B731] bg-[#212938]'
                  : 'border-white/10 bg-[#1B212E] hover:border-[#F5B731]/55 hover:bg-[#222A3A]'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <h3 className="text-base font-bold text-[#F2F4F8]">{mode.name}</h3>
                {isActive && (
                  <span className="flex items-center gap-1 text-xs font-semibold text-[#F5B731]">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Active
                  </span>
                )}
              </div>

              <p className="mt-1 text-xs font-medium text-[#F5B731]/90">{mode.tagline}</p>
              <p className="mt-2.5 text-xs leading-relaxed text-[#A8B3C5]">{mode.description}</p>

              <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-white/8 pt-3 text-[11px] text-[#9BA5B7]">
                <span className="font-tabular">
                  {mode.endlessRetryOnMiss ? 'Unlimited retries' : `${mode.lives} ${mode.lives === 1 ? 'life' : 'lives'}`}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-tabular">{Math.round(mode.speedMultiplier * 100)}% speed</span>
                <span aria-hidden="true">·</span>
                <span className="font-tabular">{mode.coinMultiplier}× coins</span>
              </div>
            </button>
          );
        })}
      </div>
    </ModalShell>
  );
}
