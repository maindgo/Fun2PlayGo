import { arcadeAudio } from './audio';

export type CrazyAdType = 'midgame' | 'rewarded';

export interface CrazyGamesSettings {
  muteAudio?: boolean;
  disableChat?: boolean;
}

interface CrazyGamesSDKv3 {
  init: () => Promise<void>;
  environment?: 'local' | 'crazygames' | 'disabled' | string;
  game: {
    loadingStart: () => void;
    loadingStop: () => void;
    gameplayStart: () => void;
    gameplayStop: () => void;
    happytime: () => void;
    settings?: CrazyGamesSettings;
    addSettingsChangeListener?: (listener: (settings: CrazyGamesSettings) => void) => void;
    removeSettingsChangeListener?: (listener: (settings: CrazyGamesSettings) => void) => void;
  };
  ad: {
    requestAd: (
      adType: CrazyAdType,
      callbacks: {
        adStarted?: () => void;
        adFinished?: () => void;
        adError?: (error: unknown) => void;
      },
    ) => void;
  };
  data?: {
    getItem: (key: string) => string | null;
    setItem: (key: string, value: string) => void;
    removeItem: (key: string) => void;
    clear: () => void;
  };
  user?: {
    isUserAccountAvailable?: boolean;
    getUser?: () => Promise<{ username?: string; profilePictureUrl?: string } | null>;
  };
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: CrazyGamesSDKv3;
    };
  }
}

const CRAZYGAMES_HOST_PATTERN =
  /(^|\.)((crazygames\.[a-z.]+)|(1001juegos\.com)|(speelspelletjes\.nl)|(gioco\.it)|(jeux\.fr))$/i;

function isSupportedCrazyGamesEnvironment(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const hostname = window.location.hostname || '';
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      CRAZYGAMES_HOST_PATTERN.test(hostname) ||
      hostname.includes('crazygames')
    ) {
      return true;
    }

    // Check iframe referrer and ancestorOrigins for CrazyGames QA Tool / staging embeds
    if (document.referrer) {
      try {
        const refHost = new URL(document.referrer).hostname;
        if (CRAZYGAMES_HOST_PATTERN.test(refHost) || refHost.includes('crazygames')) {
          return true;
        }
      } catch {
        // Ignore invalid referrer URL
      }
    }

    const origins = window.location.ancestorOrigins;
    if (origins && origins.length > 0) {
      for (let i = 0; i < origins.length; i++) {
        try {
          const originHost = new URL(origins[i]).hostname;
          if (CRAZYGAMES_HOST_PATTERN.test(originHost) || originHost.includes('crazygames')) {
            return true;
          }
        } catch {
          // Ignore invalid origin
        }
      }
    }

    // Explicit opt-in query parameter for manual SDK debugging
    const params = new URLSearchParams(window.location.search);
    if (params.get('useCrazyGamesSdk') === 'true' || params.get('qa') === 'true') {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

class CrazyGamesBridge {
  private initAttempted = false;
  private sdkReady = false;
  private initPromise: Promise<void> | null = null;
  private pendingLoadingStart = false;
  private pendingLoadingStop = false;
  private loadingStarted = false;
  private loadingStopped = false;
  private gameplayActive = false;
  private platformMuted = false;
  private adPlaying = false;
  private muteListeners = new Set<(muted: boolean) => void>();

  private get sdk(): CrazyGamesSDKv3 | undefined {
    if (typeof window === 'undefined') return undefined;
    return window.CrazyGames?.SDK;
  }

  public isAvailable(): boolean {
    return this.sdkReady && Boolean(this.sdk);
  }

  public isInitialized(): boolean {
    return this.initAttempted;
  }

  public isPlatformMuted(): boolean {
    return this.platformMuted;
  }

  public isAdPlaying(): boolean {
    return this.adPlaying;
  }

  public subscribePlatformMute(listener: (muted: boolean) => void): () => void {
    this.muteListeners.add(listener);
    listener(this.platformMuted);
    return () => {
      this.muteListeners.delete(listener);
    };
  }

  private applyPlatformMute(muted: boolean): void {
    this.platformMuted = muted;
    arcadeAudio.setPlatformMuted(this.platformMuted || this.adPlaying);
    for (const listener of this.muteListeners) {
      listener(this.platformMuted);
    }
  }

  private checkQueryMuteParam(): boolean {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('muteAudio') === 'true';
    } catch {
      return false;
    }
  }

  public async init(): Promise<void> {
    if (this.initAttempted) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const queryMuted = this.checkQueryMuteParam();
      if (queryMuted) {
        this.applyPlatformMute(true);
      }

      const sdk = this.sdk;
      // Avoid calling sdk.init() on non-CrazyGames preview domains to prevent sdkDisabled errors
      if (!sdk || !isSupportedCrazyGamesEnvironment()) {
        this.initAttempted = true;
        this.sdkReady = false;
        return;
      }

      try {
        await sdk.init();
        const env = sdk.environment;
        this.initAttempted = true;
        this.sdkReady = env === 'crazygames' || env === 'local';

        if (!this.sdkReady) {
          return;
        }

        const initialMute = Boolean(sdk.game?.settings?.muteAudio) || queryMuted;
        this.applyPlatformMute(initialMute);

        sdk.game?.addSettingsChangeListener?.((nextSettings) => {
          const muted = Boolean(nextSettings?.muteAudio) || this.checkQueryMuteParam();
          this.applyPlatformMute(muted);
        });

        // Replay any lifecycle events queued before init completed
        if (this.pendingLoadingStart && !this.loadingStarted) {
          this.loadingStarted = true;
          this.sdk?.game?.loadingStart?.();
        }
        if (this.pendingLoadingStop && !this.loadingStopped) {
          this.loadingStopped = true;
          this.sdk?.game?.loadingStop?.();
        }
        if (this.gameplayActive) {
          this.sdk?.game?.gameplayStart?.();
        }
      } catch {
        // Safely continue in standalone / ad-blocked / disabled environments
        this.initAttempted = true;
        this.sdkReady = false;
      }
    })();

    return this.initPromise;
  }

  public loadingStart(): void {
    this.pendingLoadingStart = true;
    if (!this.sdkReady || this.loadingStarted) return;
    this.loadingStarted = true;
    try {
      this.sdk?.game?.loadingStart?.();
    } catch {
      // Ignore if SDK disabled
    }
  }

  public loadingStop(): void {
    this.pendingLoadingStop = true;
    if (!this.sdkReady || this.loadingStopped) return;
    this.loadingStopped = true;
    try {
      this.sdk?.game?.loadingStop?.();
    } catch {
      // Ignore if SDK disabled
    }
  }

  public gameplayStart(): void {
    if (this.gameplayActive) return;
    this.gameplayActive = true;
    if (!this.sdkReady) return;
    try {
      this.sdk?.game?.gameplayStart?.();
    } catch {
      // Ignore if SDK disabled
    }
  }

  public gameplayStop(): void {
    if (!this.gameplayActive) return;
    this.gameplayActive = false;
    if (!this.sdkReady) return;
    try {
      this.sdk?.game?.gameplayStop?.();
    } catch {
      // Ignore if SDK disabled
    }
  }

  public happytime(): void {
    if (!this.sdkReady) return;
    try {
      this.sdk?.game?.happytime?.();
    } catch {
      // Ignore
    }
  }

  public async requestAd(
    adType: CrazyAdType,
    hooks?: {
      onPauseForAd?: () => void;
      onResumeAfterAd?: () => void;
    },
  ): Promise<boolean> {
    await this.init();
    const sdk = this.sdk;
    if (!this.sdkReady || !sdk?.ad?.requestAd) {
      return false;
    }

    const wasGameplayActive = this.gameplayActive;

    return new Promise<boolean>((resolve) => {
      let settled = false;
      const finish = (success: boolean) => {
        if (settled) return;
        settled = true;
        this.adPlaying = false;
        arcadeAudio.setPlatformMuted(this.platformMuted);
        hooks?.onResumeAfterAd?.();
        if (wasGameplayActive) {
          this.gameplayStart();
        }
        resolve(success);
      };

      const safetyTimer = window.setTimeout(() => {
        finish(false);
      }, 45000);

      try {
        sdk.ad.requestAd(adType, {
          adStarted: () => {
            this.adPlaying = true;
            if (wasGameplayActive) {
              this.gameplayStop();
            }
            arcadeAudio.setPlatformMuted(true);
            hooks?.onPauseForAd?.();
          },
          adFinished: () => {
            window.clearTimeout(safetyTimer);
            finish(true);
          },
          adError: () => {
            window.clearTimeout(safetyTimer);
            finish(false);
          },
        });
      } catch {
        window.clearTimeout(safetyTimer);
        finish(false);
      }
    });
  }

  public dataGetItem(key: string): string | null {
    if (this.sdkReady) {
      try {
        if (this.sdk?.data?.getItem) {
          const sdkVal = this.sdk.data.getItem(key);
          if (sdkVal !== null && sdkVal !== undefined) return sdkVal;
        }
      } catch {
        // Fall back to localStorage if data module disabled
      }
    }
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  public dataSetItem(key: string, value: string): void {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignore storage quota errors
    }
    if (this.sdkReady) {
      try {
        this.sdk?.data?.setItem?.(key, value);
      } catch {
        // Ignore if dataModuleDisabled
      }
    }
  }

  public dataRemoveItem(key: string): void {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore
    }
    if (this.sdkReady) {
      try {
        this.sdk?.data?.removeItem?.(key);
      } catch {
        // Ignore
      }
    }
  }
}

export const crazyGames = new CrazyGamesBridge();
