import { Lock, Star } from 'lucide-react';
import { generateLevel } from '../game/levels';
import { PlayerProgress } from '../game/types';
import { ModalShell } from './ModalShell';

interface LevelsModalProps {
  progress: PlayerProgress;
  onSelectLevel: (level: number) => void;
  onClose: () => void;
}

export function LevelsModal({ progress, onSelectLevel, onClose }: LevelsModalProps) {
  const displayCount = Math.max(20, progress.maxUnlockedLevel + 8);
  const levels = Array.from({ length: displayCount }, (_, i) => i + 1);

  return (
    <ModalShell
      title="Levels"
      subtitle={`Unlocked ${progress.maxUnlockedLevel} · Endless waves continue infinitely with harder bricks & speed`}
      onClose={onClose}
      maxWidthClass="max-w-3xl"
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {levels.map((lvl) => {
          const isUnlocked = lvl <= progress.maxUnlockedLevel;
          const isSelected = lvl === progress.selectedLevel;
          const record = progress.levelRecords[lvl];
          const isBoss = lvl % 5 === 0;
          const preview = generateLevel(lvl);

          return (
            <button
              key={lvl}
              type="button"
              disabled={!isUnlocked}
              onClick={() => onSelectLevel(lvl)}
              className={`group flex flex-col items-start rounded-[5px] border p-3.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5B731] ${
                !isUnlocked
                  ? 'cursor-not-allowed border-white/6 bg-[#12161E] opacity-55'
                  : isSelected
                    ? 'cursor-pointer border-[#F5B731] bg-[#212938]'
                    : 'cursor-pointer border-white/10 bg-[#1B212E] hover:border-[#F5B731]/65 hover:bg-[#222A3A]'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="font-pixel text-base font-bold text-[#F2F4F8]">
                  {String(lvl).padStart(2, '0')}
                </span>
                {!isUnlocked ? (
                  <Lock className="h-3.5 w-3.5 text-[#68738A]" aria-hidden="true" />
                ) : isBoss ? (
                  <span className="text-[11px] font-bold tracking-wide text-[#E04F45]">Boss</span>
                ) : null}
              </div>

              <span className="mt-1.5 w-full truncate text-xs font-medium text-[#C5CEDE]">
                {preview.name.replace(' (Boss)', '')}
              </span>

              <div className="mt-3 flex w-full items-center justify-between gap-1 text-[11px] text-[#7E899E]">
                {record ? (
                  <>
                    <span className="flex items-center gap-0.5" aria-label={`${record.stars} stars`}>
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`h-3 w-3 ${
                            s <= record.stars ? 'fill-[#F5B731] text-[#F5B731]' : 'text-[#394254]'
                          }`}
                        />
                      ))}
                    </span>
                    <span className="font-tabular">{record.bestScore.toLocaleString()}</span>
                  </>
                ) : isUnlocked ? (
                  <span className="text-[#9BA5B7]">
                    {isSelected ? 'Selected' : 'Play'}
                  </span>
                ) : (
                  <span>Locked</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <p className="mt-5 text-center text-xs text-[#7E899E]">
        Every 5th stage is a Boss Wave with armored cores and shifting rows. Difficulty keeps scaling forever past Level 20.
      </p>
    </ModalShell>
  );
}
