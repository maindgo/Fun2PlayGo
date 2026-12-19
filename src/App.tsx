import { AnimatePresence } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { GameView } from './components/GameView';
import { LevelsModal } from './components/LevelsModal';
import { MainMenu } from './components/MainMenu';
import { ModesModal } from './components/ModesModal';
import { SettingsModal } from './components/SettingsModal';
import { SplashSequence } from './components/SplashSequence';
import { StoreModal } from './components/StoreModal';
import { arcadeAudio } from './game/audio';
import { crazyGames } from './game/crazygames';
import {
  loadProgress,
  loadSettings,
  resetProgress,
  saveProgress,
  saveSettings,
} from './game/storage';
import { AppScreen, GameModeId, GameSettings, MenuModal, PlayerProgress } from './game/types';

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('SPLASH');
  const [modal, setModal] = useState<MenuModal>('NONE');
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [platformMuted, setPlatformMuted] = useState<boolean>(() => crazyGames.isPlatformMuted());

  useEffect(() => {
    const unsubscribe = crazyGames.subscribePlatformMute((muted) => {
      setPlatformMuted(muted);
    });
    return unsubscribe;
  }, []);

  // Prevent arrow keys & spacebar from scrolling the host CrazyGames iframe page
  useEffect(() => {
    const preventScroll = (e: KeyboardEvent) => {
      if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight' ||
        e.key === ' '
      ) {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          if (screen === 'PLAYING' || e.key.startsWith('Arrow')) {
            e.preventDefault();
          }
        }
      }
    };
    window.addEventListener('keydown', preventScroll, { passive: false });
    return () => window.removeEventListener('keydown', preventScroll);
  }, [screen]);

  useEffect(() => {
    arcadeAudio.updateSettings(settings);
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  const handleSplashComplete = useCallback(() => {
    // Re-sync progress/settings once CrazyGames SDK init has completed
    setSettings(loadSettings());
    setProgress(loadProgress());
    setScreen('MENU');
  }, []);

  const handleStartGame = useCallback(() => {
    arcadeAudio.playStart();
    setModal('NONE');
    setProgress((prev) => ({ ...prev, totalRuns: prev.totalRuns + 1 }));
    setScreen('PLAYING');
  }, []);

  const handleOpenModal = useCallback((nextModal: MenuModal) => {
    arcadeAudio.playClick();
    setModal(nextModal);
  }, []);

  const handleCloseModal = useCallback(() => {
    arcadeAudio.playClick();
    setModal('NONE');
  }, []);

  const handleSelectLevel = useCallback((lvl: number) => {
    arcadeAudio.playStart();
    setProgress((prev) => ({
      ...prev,
      selectedLevel: lvl,
      totalRuns: prev.totalRuns + 1,
    }));
    setModal('NONE');
    setScreen('PLAYING');
  }, []);

  const handleSelectMode = useCallback((mode: GameModeId) => {
    arcadeAudio.playClick();
    setProgress((prev) => ({ ...prev, selectedMode: mode }));
    setModal('NONE');
  }, []);

  const todayKey = new Date().toISOString().slice(0, 10);
  const canClaimDaily = progress.lastDailyClaim !== todayKey;

  const handleClaimDaily = useCallback(() => {
    const key = new Date().toISOString().slice(0, 10);
    setProgress((prev) => {
      if (prev.lastDailyClaim === key) return prev;
      arcadeAudio.playPowerUp();
      crazyGames.happytime();
      return {
        ...prev,
        coins: prev.coins + 50,
        lastDailyClaim: key,
      };
    });
  }, []);

  const handleCoinsEarned = useCallback((amount: number) => {
    if (amount <= 0) return;
    setProgress((prev) => ({
      ...prev,
      coins: prev.coins + amount,
    }));
  }, []);

  const handleBuySkin = useCallback((skinId: string, price: number) => {
    setProgress((prev) => {
      if (prev.unlockedSkins.includes(skinId) || prev.coins < price) {
        return prev;
      }
      return {
        ...prev,
        coins: prev.coins - price,
        unlockedSkins: [...prev.unlockedSkins, skinId],
        equippedSkin: skinId,
      };
    });
  }, []);

  const handleEquipSkin = useCallback((skinId: string) => {
    setProgress((prev) => {
      if (!prev.unlockedSkins.includes(skinId)) return prev;
      return {
        ...prev,
        equippedSkin: skinId,
      };
    });
  }, []);

  const handleLevelComplete = useCallback(
    (data: { level: number; score: number; stars: number; bonusCoins: number; bricksBroken: number }) => {
      setProgress((prev) => {
        const existing = prev.levelRecords[data.level];
        const updatedRecord = {
          bestScore: Math.max(existing?.bestScore ?? 0, data.score),
          stars: Math.max(existing?.stars ?? 0, data.stars),
        };
        const nextUnlocked = Math.max(prev.maxUnlockedLevel, data.level + 1);
        return {
          ...prev,
          highScore: Math.max(prev.highScore, data.score),
          maxUnlockedLevel: nextUnlocked,
          selectedLevel: Math.max(prev.selectedLevel, data.level + 1),
          totalBricksBroken: prev.totalBricksBroken + data.bricksBroken,
          levelRecords: {
            ...prev.levelRecords,
            [data.level]: updatedRecord,
          },
        };
      });
    },
    [],
  );

  const handleGameOver = useCallback(
    (data: { level: number; score: number; bricksBroken: number }) => {
      setProgress((prev) => ({
        ...prev,
        highScore: Math.max(prev.highScore, data.score),
        totalBricksBroken: prev.totalBricksBroken + data.bricksBroken,
      }));
    },
    [],
  );

  const handleToggleMute = useCallback(() => {
    if (crazyGames.isPlatformMuted()) return;
    setSettings((prev) => {
      const anyOn = prev.sfxEnabled || prev.musicEnabled;
      return {
        ...prev,
        sfxEnabled: !anyOn,
        musicEnabled: !anyOn,
      };
    });
  }, []);

  const handleResetProgress = useCallback(() => {
    arcadeAudio.playClick();
    const fresh = resetProgress();
    setProgress(fresh);
  }, []);

  return (
    <div className="min-h-dvh w-full bg-[#0E1117] text-[#F2F4F8] select-none">
      {screen === 'SPLASH' && <SplashSequence onComplete={handleSplashComplete} />}

      {screen === 'MENU' && (
        <>
          <MainMenu
            progress={progress}
            canClaimDaily={canClaimDaily}
            onClaimDaily={handleClaimDaily}
            onStartGame={handleStartGame}
            onOpenModal={handleOpenModal}
          />

          <AnimatePresence>
            {modal === 'LEVELS' && (
              <LevelsModal
                progress={progress}
                onSelectLevel={handleSelectLevel}
                onClose={handleCloseModal}
              />
            )}
            {modal === 'MODES' && (
              <ModesModal
                selectedMode={progress.selectedMode}
                onSelectMode={handleSelectMode}
                onClose={handleCloseModal}
              />
            )}
            {modal === 'SETTINGS' && (
              <SettingsModal
                settings={settings}
                platformMuted={platformMuted}
                onChange={setSettings}
                onResetProgress={handleResetProgress}
                onClose={handleCloseModal}
              />
            )}
            {modal === 'STORE' && (
              <StoreModal
                progress={progress}
                onBuySkin={handleBuySkin}
                onEquipSkin={handleEquipSkin}
                onRewardCoins={handleCoinsEarned}
                onClose={handleCloseModal}
              />
            )}
          </AnimatePresence>
        </>
      )}

      {screen === 'PLAYING' && (
        <GameView
          initialLevel={progress.selectedLevel}
          mode={progress.selectedMode}
          bestScore={progress.highScore}
          coinsTotal={progress.coins}
          equippedSkin={progress.equippedSkin}
          settings={settings}
          platformMuted={platformMuted}
          onToggleMute={handleToggleMute}
          onCoinsEarned={handleCoinsEarned}
          onLevelComplete={handleLevelComplete}
          onGameOver={handleGameOver}
          onExitToMenu={() => {
            arcadeAudio.playClick();
            setScreen('MENU');
          }}
        />
      )}
    </div>
  );
}
