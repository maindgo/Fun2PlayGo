import { Music, RotateCcw, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { arcadeAudio } from '../game/audio';
import { GameSettings } from '../game/types';
import { ModalShell } from './ModalShell';

interface SettingsModalProps {
  settings: GameSettings;
  platformMuted: boolean;
  unlimitedCoins?: boolean;
  onDisableUnlimited?: () => void;
  onChange: (next: GameSettings) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  platformMuted,
  unlimitedCoins = false,
  onDisableUnlimited,
  onChange,
  onResetProgress,
  onClose,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const update = (patch: Partial<GameSettings>) => {
    const next = { ...settings, ...patch };
    onChange(next);
  };

  return (
    <ModalShell
      title="Settings"
      subtitle="Tune sound effects, retro music, and paddle sensitivity"
      onClose={onClose}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-6">
        {platformMuted && (
          <div className="rounded-[4px] border border-[#F5B731]/35 bg-[#F5B731]/10 px-3.5 py-2.5 text-xs text-[#F5B731]">
            Audio is currently muted by platform settings.
          </div>
        )}
        {/* Sound Effects */}
        <section className="space-y-3 border-b border-white/10 pb-5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              {settings.sfxEnabled ? (
                <Volume2 className="h-4 w-4 text-[#F5B731]" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4 text-[#68738A]" aria-hidden="true" />
              )}
              <div>
                <h3 className="text-sm font-semibold text-[#F2F4F8]">Sound Effects</h3>
                <p className="text-xs text-[#8D99AE]">Brick hits, TNT blasts, coins, and power-ups</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const nextEnabled = !settings.sfxEnabled;
                update({ sfxEnabled: nextEnabled });
                if (nextEnabled) arcadeAudio.playClick();
              }}
              className={`cursor-pointer rounded-[4px] border px-3.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5B731] ${
                settings.sfxEnabled
                  ? 'border-[#F5B731] bg-[#F5B731]/15 text-[#F5B731]'
                  : 'border-white/12 bg-[#1E2533] text-[#8D99AE]'
              }`}
            >
              {settings.sfxEnabled ? 'On' : 'Off'}
            </button>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="range"
              aria-label="Sound effects volume"
              min={0}
              max={100}
              value={Math.round(settings.sfxVolume * 100)}
              disabled={!settings.sfxEnabled}
              onChange={(e) => {
                const val = Number(e.target.value) / 100;
                update({ sfxVolume: val });
              }}
              onMouseUp={() => arcadeAudio.playCoin()}
              onTouchEnd={() => arcadeAudio.playCoin()}
              className="arcade-slider flex-1 disabled:opacity-40"
            />
            <span className="font-tabular w-11 text-right text-xs font-semibold text-[#C5CEDE]">
              {Math.round(settings.sfxVolume * 100)}%
            </span>
          </div>
        </section>

        {/* Background Music */}
        <section className="space-y-3 border-b border-white/10 pb-5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Music
                className={`h-4 w-4 ${settings.musicEnabled ? 'text-[#36B37E]' : 'text-[#68738A]'}`}
                aria-hidden="true"
              />
              <div>
                <h3 className="text-sm font-semibold text-[#F2F4F8]">Retro Music</h3>
                <p className="text-xs text-[#8D99AE]">Chiptune arcade loop during gameplay</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                arcadeAudio.unlock();
                update({ musicEnabled: !settings.musicEnabled });
              }}
              className={`cursor-pointer rounded-[4px] border px-3.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5B731] ${
                settings.musicEnabled
                  ? 'border-[#36B37E] bg-[#36B37E]/15 text-[#36B37E]'
                  : 'border-white/12 bg-[#1E2533] text-[#8D99AE]'
              }`}
            >
              {settings.musicEnabled ? 'On' : 'Off'}
            </button>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="range"
              aria-label="Music volume"
              min={0}
              max={100}
              value={Math.round(settings.musicVolume * 100)}
              disabled={!settings.musicEnabled}
              onChange={(e) => {
                const val = Number(e.target.value) / 100;
                update({ musicVolume: val });
              }}
              className="arcade-slider flex-1 disabled:opacity-40"
            />
            <span className="font-tabular w-11 text-right text-xs font-semibold text-[#C5CEDE]">
              {Math.round(settings.musicVolume * 100)}%
            </span>
          </div>
        </section>

        {/* Paddle Sensitivity */}
        <section className="space-y-3 border-b border-white/10 pb-5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <SlidersHorizontal className="h-4 w-4 text-[#3B82C4]" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-semibold text-[#F2F4F8]">Paddle Sensitivity</h3>
                <p className="text-xs text-[#8D99AE]">Adjust mouse, touch, and keyboard response speed</p>
              </div>
            </div>
            <span className="font-tabular text-sm font-bold text-[#F5B731]">
              {settings.sensitivity.toFixed(1)}×
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[11px] text-[#7E899E]">Slow</span>
            <input
              type="range"
              aria-label="Paddle sensitivity"
              min={5}
              max={20}
              step={1}
              value={Math.round(settings.sensitivity * 10)}
              onChange={(e) => {
                const val = Number(e.target.value) / 10;
                update({ sensitivity: val });
              }}
              className="arcade-slider flex-1"
            />
            <span className="text-[11px] text-[#7E899E]">Fast</span>
          </div>
        </section>

        {/* Controls Reference */}
        <section className="space-y-2 border-b border-white/10 pb-5">
          <h3 className="text-sm font-semibold text-[#F2F4F8]">Controls</h3>
          <div className="grid grid-cols-1 gap-2 text-xs text-[#9BA5B7] sm:grid-cols-2">
            <div>Move: <span className="text-[#F2F4F8]">Mouse / Touch / A, D / Arrows</span></div>
            <div>Launch &amp; Laser: <span className="text-[#F2F4F8]">Click / Tap / Space</span></div>
            <div>Pause: <span className="text-[#F2F4F8]">P or Esc</span></div>
            <div>TNT Brick: <span className="text-[#F2F4F8]">Explodes 3×3 block zone</span></div>
          </div>
        </section>

        {/* Active Device-Only Unlimited Coins Indicator (hidden unless enabled on this device) */}
        {unlimitedCoins && onDisableUnlimited && (
          <section className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-5">
            <div>
              <h3 className="text-sm font-semibold text-[#F5B731]">Device Unlimited Coins</h3>
              <p className="text-xs text-[#8D99AE]">Active only on this browser — not synced to cloud</p>
            </div>
            <button
              type="button"
              onClick={onDisableUnlimited}
              className="cursor-pointer rounded-[4px] border border-[#F5B731]/50 bg-[#F5B731]/15 px-3.5 py-2 text-xs font-bold text-[#F5B731] hover:bg-[#F5B731]/25 whitespace-nowrap shrink-0"
            >
              Turn Off
            </button>
          </section>
        )}

        {/* Reset Local Progress */}
        <section className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#F2F4F8]">Local Save Data</h3>
            <p className="text-xs text-[#8D99AE]">Clear best scores, unlocked levels, and local coins</p>
          </div>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-white/14 bg-[#1E2533] px-3.5 py-2 text-xs font-semibold text-[#C5CEDE] hover:border-[#E04F45] hover:text-[#E04F45] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Progress</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="cursor-pointer rounded-[4px] border border-white/12 px-3 py-1.5 text-xs font-medium text-[#C5CEDE] hover:bg-[#1E2533] whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetProgress();
                  setConfirmReset(false);
                }}
                className="cursor-pointer rounded-[4px] bg-[#E04F45] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#eb5d53] whitespace-nowrap shrink-0"
              >
                Confirm Reset
              </button>
            </div>
          )}
        </section>
      </div>
    </ModalShell>
  );
}
