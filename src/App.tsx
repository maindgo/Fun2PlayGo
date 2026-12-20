import { AnimatePresence } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CoinClaimData, CoinClaimPopup } from './components/CoinClaimPopup';
import { DownloadAppModal } from './components/DownloadAppModal';
import { GameView } from './components/GameView';
import { LevelsModal } from './components/LevelsModal';
import { MainMenu } from './components/MainMenu';
import { ModesModal } from './components/ModesModal';
import { PurchaseSuccessPopup, PurchaseUnlockData } from './components/PurchaseSuccessPopup';
import { PlayerRemoteOverlay } from './components/PlayerRemoteOverlay';
import { SettingsModal } from './components/SettingsModal';
import { SplashSequence } from './components/SplashSequence';
import { StoreModal } from './components/StoreModal';
import { playerTelemetry } from './firebase/playerTelemetry';
import {
  detectInstalledApp,
  getConfiguredApkUrl,
  isValidApkDownloadUrl,
  supportsInlineProgress,
} from './game/appDownload';
import { arcadeAudio } from './game/audio';
import { PADDLE_SKINS } from './game/constants';
import { crazyGames } from './game/crazygames';
import {
  getDeviceUnlimitedBalance,
  isDeviceUnlimitedCoins,
  loadProgress,
  loadSettings,
  resetProgress,
  saveProgress,
  saveSettings,
  setDeviceUnlimitedBalance,
  setDeviceUnlimitedCoins,
  UNLIMITED_BASE_COINS,
} from './game/storage';
import { AppScreen, GameModeId, GameSettings, MenuModal, PlayerProgress } from './game/types';

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('SPLASH');
  const [modal, setModal] = useState<MenuModal>('NONE');
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [platformMuted, setPlatformMuted] = useState<boolean>(() => crazyGames.isPlatformMuted());
  const [isAppInstalled, setIsAppInstalled] = useState<boolean>(false);
  const [unlimitedCoins, setUnlimitedCoins] = useState<boolean>(() => isDeviceUnlimitedCoins());
  const [deviceBalance, setDeviceBalance] = useState<number>(() =>
    getDeviceUnlimitedBalance(progress.coins),
  );
  const [coinClaim, setCoinClaim] = useState<CoinClaimData | null>(null);
  const [purchaseUnlock, setPurchaseUnlock] = useState<PurchaseUnlockData | null>(null);
  const claimIdRef = useRef(1);
  const unlockIdRef = useRef(1);
  const downloadTriggeredRef = useRef(false);
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const unlimitedRef = useRef(unlimitedCoins);
  unlimitedRef.current = unlimitedCoins;
  const deviceBalanceRef = useRef(deviceBalance);
  deviceBalanceRef.current = deviceBalance;

  useEffect(() => {
    let active = true;
    const checkInstalled = async () => {
      const result = await detectInstalledApp();
      if (active) {
        setIsAppInstalled(result.installed);
      }
    };
    void checkInstalled();

    const mq = window.matchMedia?.('(display-mode: standalone)');
    const onChange = () => {
      void checkInstalled();
    };
    mq?.addEventListener?.('change', onChange);
    return () => {
      active = false;
      mq?.removeEventListener?.('change', onChange);
    };
  }, []);

  useEffect(() => {
    const unsubscribe = crazyGames.subscribePlatformMute((muted) => {
      setPlatformMuted(muted);
    });
    return unsubscribe;
  }, []);

  // Anonymous player session analytics (no PII, no login required)
  useEffect(() => {
    void playerTelemetry.initSession();
    const handleHide = () => {
      void playerTelemetry.flushSession('completed');
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void playerTelemetry.flushSession('active');
      }
    };
    window.addEventListener('pagehide', handleHide);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pagehide', handleHide);
      document.removeEventListener('visibilitychange', handleVisibility);
      playerTelemetry.destroy();
    };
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
    const loadedProgress = loadProgress();
    const isUnlimited = isDeviceUnlimitedCoins();
    setSettings(loadSettings());
    setProgress(loadedProgress);
    setUnlimitedCoins(isUnlimited);
    if (isUnlimited) {
      setDeviceBalance(getDeviceUnlimitedBalance(loadedProgress.coins));
    }
    setScreen('MENU');
  }, []);

  const handleStartGame = useCallback(() => {
    arcadeAudio.playStart();
    setModal('NONE');
    setProgress((prev) => ({ ...prev, totalRuns: prev.totalRuns + 1 }));
    void playerTelemetry.recordGameStart(progressRef.current.selectedLevel);
    setScreen('PLAYING');
  }, []);

  const handleOpenModal = useCallback((nextModal: MenuModal) => {
    arcadeAudio.playClick();
    if (nextModal === 'DOWNLOAD') {
      const apkUrl = getConfiguredApkUrl();
      downloadTriggeredRef.current =
        isValidApkDownloadUrl(apkUrl) && !supportsInlineProgress(apkUrl);
      void playerTelemetry.recordApkClick('1.0.0', apkUrl);
    }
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
    void playerTelemetry.recordGameStart(lvl);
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
    const current = progressRef.current;
    if (current.lastDailyClaim === key) return;
    const isUnlimited = unlimitedRef.current;
    const nextCoins = isUnlimited ? deviceBalanceRef.current + 50 : current.coins + 50;
    arcadeAudio.playCoinDrop();
    crazyGames.happytime();
    setProgress((prev) =>
      prev.lastDailyClaim === key
        ? prev
        : {
            ...prev,
            coins: prev.coins + 50,
            lastDailyClaim: key,
          },
    );
    if (isUnlimited) {
      setDeviceUnlimitedBalance(nextCoins);
      setDeviceBalance(nextCoins);
    }
    setCoinClaim({
      id: claimIdRef.current++,
      amount: 50,
      title: 'Daily Bonus Claimed!',
      subtitle: 'Come back tomorrow for another free coin drop.',
      totalCoins: nextCoins,
      unlimitedCoins: isUnlimited,
    });
  }, []);

  const handleCoinsEarned = useCallback((amount: number) => {
    if (amount <= 0) return;
    setProgress((prev) => ({
      ...prev,
      coins: prev.coins + amount,
    }));
    if (unlimitedRef.current) {
      const nextBal = deviceBalanceRef.current + amount;
      setDeviceUnlimitedBalance(nextBal);
      setDeviceBalance(nextBal);
    }
  }, []);

  const handleRewardCoinsClaimed = useCallback((amount: number) => {
    if (amount <= 0) return;
    const isUnlimited = unlimitedRef.current;
    const nextCoins = isUnlimited
      ? deviceBalanceRef.current + amount
      : progressRef.current.coins + amount;
    arcadeAudio.playCoinDrop();
    crazyGames.happytime();
    setProgress((prev) => ({
      ...prev,
      coins: prev.coins + amount,
    }));
    if (isUnlimited) {
      setDeviceUnlimitedBalance(nextCoins);
      setDeviceBalance(nextCoins);
    }
    setCoinClaim({
      id: claimIdRef.current++,
      amount,
      title: 'Coins Claimed!',
      subtitle: 'Spend them on custom arcade paddles in the Store.',
      totalCoins: nextCoins,
      unlimitedCoins: isUnlimited,
    });
  }, []);

  const handleToggleDeviceUnlimited = useCallback(() => {
    const next = !unlimitedRef.current;
    setDeviceUnlimitedCoins(next);
    setUnlimitedCoins(next);
    if (next) {
      const nextBal = getDeviceUnlimitedBalance(progressRef.current.coins);
      setDeviceUnlimitedBalance(nextBal);
      setDeviceBalance(nextBal);
      arcadeAudio.playCoinDrop();
      setCoinClaim({
        id: claimIdRef.current++,
        amount: UNLIMITED_BASE_COINS,
        title: 'Device Unlimited Coins On',
        subtitle: 'Active strictly on this browser — not synced to cloud.',
        totalCoins: nextBal,
        unlimitedCoins: true,
      });
    } else {
      arcadeAudio.playClick();
    }
  }, []);

  const handleDisableDeviceUnlimited = useCallback(() => {
    arcadeAudio.playClick();
    setDeviceUnlimitedCoins(false);
    setUnlimitedCoins(false);
  }, []);

  const handleBuySkin = useCallback((skinId: string, price: number) => {
    const current = progressRef.current;
    const isUnlimited = unlimitedRef.current;
    if (current.unlockedSkins.includes(skinId) || (!isUnlimited && current.coins < price)) {
      return;
    }
    const remainingCoins = isUnlimited ? deviceBalanceRef.current : current.coins - price;
    const purchasedSkin = PADDLE_SKINS.find((s) => s.id === skinId);

    setProgress((prev) => {
      if (prev.unlockedSkins.includes(skinId) || (!isUnlimited && prev.coins < price)) {
        return prev;
      }
      return {
        ...prev,
        coins: isUnlimited ? prev.coins : prev.coins - price,
        unlockedSkins: [...prev.unlockedSkins, skinId],
        equippedSkin: skinId,
      };
    });

    if (purchasedSkin) {
      arcadeAudio.playUnlockFanfare();
      crazyGames.happytime();
      setPurchaseUnlock({
        id: unlockIdRef.current++,
        skin: purchasedSkin,
        remainingCoins,
        unlimitedCoins: isUnlimited,
      });
    }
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
      void playerTelemetry.recordGameComplete(data.level);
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

  const displayedCoins = unlimitedCoins ? deviceBalance : progress.coins;

  return (
    <div className="min-h-dvh w-full bg-[#0E1117] text-[#F2F4F8] select-none">
      {screen === 'SPLASH' && <SplashSequence onComplete={handleSplashComplete} />}

      {screen === 'MENU' && (
        <>
          <MainMenu
            progress={progress}
            displayCoins={displayedCoins}
            canClaimDaily={canClaimDaily}
            unlimitedCoins={unlimitedCoins}
            isAppInstalled={isAppInstalled}
            onToggleDeviceUnlimited={handleToggleDeviceUnlimited}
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
                unlimitedCoins={unlimitedCoins}
                onDisableUnlimited={handleDisableDeviceUnlimited}
                onChange={setSettings}
                onResetProgress={handleResetProgress}
                onClose={handleCloseModal}
              />
            )}
            {modal === 'STORE' && (
              <StoreModal
                progress={progress}
                displayCoins={displayedCoins}
                unlimitedCoins={unlimitedCoins}
                onBuySkin={handleBuySkin}
                onEquipSkin={handleEquipSkin}
                onRewardCoins={handleRewardCoinsClaimed}
                onClose={handleCloseModal}
              />
            )}
            {modal === 'DOWNLOAD' && (
              <DownloadAppModal
                alreadyTriggered={downloadTriggeredRef.current}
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
          coinsTotal={displayedCoins}
          unlimitedCoins={unlimitedCoins}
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

      <AnimatePresence>
        {coinClaim && (
          <CoinClaimPopup
            key={`coin-${coinClaim.id}`}
            claim={coinClaim}
            onClose={() => {
              arcadeAudio.playClick();
              setCoinClaim(null);
            }}
          />
        )}
        {purchaseUnlock && (
          <PurchaseSuccessPopup
            key={`unlock-${purchaseUnlock.id}`}
            unlock={purchaseUnlock}
            onClose={() => {
              arcadeAudio.playClick();
              setPurchaseUnlock(null);
            }}
          />
        )}
      </AnimatePresence>
      <PlayerRemoteOverlay />
    </div>
  );
}
