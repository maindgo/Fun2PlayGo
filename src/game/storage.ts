import { PADDLE_SKINS } from './constants';
import { crazyGames } from './crazygames';
import { GameSettings, PlayerProgress } from './types';

const SETTINGS_KEY = 'f2pg_settings_v1';
const PROGRESS_KEY = 'f2pg_progress_v1';
const DEVICE_UNLIMITED_KEY = 'f2pg_device_unlimited_coins_v1';
const DEVICE_UNLIMITED_BALANCE_KEY = 'f2pg_device_unlimited_balance_v1';
export const UNLIMITED_BASE_COINS = 999999;
const VALID_SKIN_IDS = new Set(PADDLE_SKINS.map((s) => s.id));

export function isDeviceUnlimitedCoins(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const param = params.get('unlimitedCoins');
    if (param === '1' || param === 'true') {
      window.localStorage.setItem(DEVICE_UNLIMITED_KEY, '1');
      if (!window.localStorage.getItem(DEVICE_UNLIMITED_BALANCE_KEY)) {
        window.localStorage.setItem(DEVICE_UNLIMITED_BALANCE_KEY, String(UNLIMITED_BASE_COINS));
      }
      return true;
    }
    if (param === '0' || param === 'false') {
      window.localStorage.removeItem(DEVICE_UNLIMITED_KEY);
      window.localStorage.removeItem(DEVICE_UNLIMITED_BALANCE_KEY);
      return false;
    }
    return window.localStorage.getItem(DEVICE_UNLIMITED_KEY) === '1';
  } catch {
    return false;
  }
}

export function getDeviceUnlimitedBalance(fallbackCoins = 0): number {
  if (typeof window === 'undefined') return Math.max(UNLIMITED_BASE_COINS, fallbackCoins);
  try {
    const raw = window.localStorage.getItem(DEVICE_UNLIMITED_BALANCE_KEY);
    const parsed = raw ? Number(raw) : NaN;
    if (Number.isFinite(parsed) && parsed >= UNLIMITED_BASE_COINS) {
      return Math.floor(parsed);
    }
  } catch {
    // Ignore storage errors
  }
  return Math.max(UNLIMITED_BASE_COINS, fallbackCoins);
}

export function setDeviceUnlimitedBalance(value: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      DEVICE_UNLIMITED_BALANCE_KEY,
      String(Math.max(UNLIMITED_BASE_COINS, Math.floor(value))),
    );
  } catch {
    // Ignore storage errors
  }
}

export function setDeviceUnlimitedCoins(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (enabled) {
      window.localStorage.setItem(DEVICE_UNLIMITED_KEY, '1');
      if (!window.localStorage.getItem(DEVICE_UNLIMITED_BALANCE_KEY)) {
        window.localStorage.setItem(DEVICE_UNLIMITED_BALANCE_KEY, String(UNLIMITED_BASE_COINS));
      }
    } else {
      window.localStorage.removeItem(DEVICE_UNLIMITED_KEY);
      window.localStorage.removeItem(DEVICE_UNLIMITED_BALANCE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export const DEFAULT_SETTINGS: GameSettings = {
  sfxEnabled: true,
  sfxVolume: 0.75,
  musicEnabled: true,
  musicVolume: 0.42,
  sensitivity: 1.0,
};

function createPlayerId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `TNT-${suffix}`;
}

export function createDefaultProgress(): PlayerProgress {
  return {
    playerId: createPlayerId(),
    coins: 0,
    highScore: 0,
    maxUnlockedLevel: 1,
    selectedLevel: 1,
    selectedMode: 'CLASSIC',
    levelRecords: {},
    totalBricksBroken: 0,
    totalRuns: 0,
    unlockedSkins: ['classic-steel'],
    equippedSkin: 'classic-steel',
  };
}

export function loadSettings(): GameSettings {
  try {
    const raw = crazyGames.dataGetItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : DEFAULT_SETTINGS.sfxEnabled,
      sfxVolume:
        typeof parsed.sfxVolume === 'number' && !Number.isNaN(parsed.sfxVolume)
          ? Math.min(1, Math.max(0, parsed.sfxVolume))
          : DEFAULT_SETTINGS.sfxVolume,
      musicEnabled:
        typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : DEFAULT_SETTINGS.musicEnabled,
      musicVolume:
        typeof parsed.musicVolume === 'number' && !Number.isNaN(parsed.musicVolume)
          ? Math.min(1, Math.max(0, parsed.musicVolume))
          : DEFAULT_SETTINGS.musicVolume,
      sensitivity:
        typeof parsed.sensitivity === 'number' && !Number.isNaN(parsed.sensitivity)
          ? Math.min(2, Math.max(0.5, parsed.sensitivity))
          : DEFAULT_SETTINGS.sensitivity,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    crazyGames.dataSetItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function loadProgress(): PlayerProgress {
  try {
    const raw = crazyGames.dataGetItem(PROGRESS_KEY);
    if (!raw) {
      const fresh = createDefaultProgress();
      saveProgress(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const defaults = createDefaultProgress();
    const unlockedRaw = Array.isArray(parsed.unlockedSkins)
      ? parsed.unlockedSkins.filter((id): id is string => typeof id === 'string' && VALID_SKIN_IDS.has(id))
      : [];
    const unlockedSkins = Array.from(new Set(['classic-steel', ...unlockedRaw]));
    const equippedSkin =
      typeof parsed.equippedSkin === 'string' && unlockedSkins.includes(parsed.equippedSkin)
        ? parsed.equippedSkin
        : 'classic-steel';

    return {
      playerId: typeof parsed.playerId === 'string' && parsed.playerId ? parsed.playerId : defaults.playerId,
      coins: typeof parsed.coins === 'number' && parsed.coins >= 0 ? Math.floor(parsed.coins) : 0,
      highScore: typeof parsed.highScore === 'number' && parsed.highScore >= 0 ? Math.floor(parsed.highScore) : 0,
      maxUnlockedLevel:
        typeof parsed.maxUnlockedLevel === 'number' && parsed.maxUnlockedLevel >= 1
          ? Math.floor(parsed.maxUnlockedLevel)
          : 1,
      selectedLevel:
        typeof parsed.selectedLevel === 'number' && parsed.selectedLevel >= 1
          ? Math.floor(parsed.selectedLevel)
          : 1,
      selectedMode:
        parsed.selectedMode && ['CLASSIC', 'RUSH', 'ZEN', 'HARDCORE'].includes(parsed.selectedMode)
          ? parsed.selectedMode
          : 'CLASSIC',
      levelRecords: parsed.levelRecords && typeof parsed.levelRecords === 'object' ? parsed.levelRecords : {},
      totalBricksBroken:
        typeof parsed.totalBricksBroken === 'number' && parsed.totalBricksBroken >= 0
          ? Math.floor(parsed.totalBricksBroken)
          : 0,
      totalRuns:
        typeof parsed.totalRuns === 'number' && parsed.totalRuns >= 0 ? Math.floor(parsed.totalRuns) : 0,
      unlockedSkins,
      equippedSkin,
      lastDailyClaim: typeof parsed.lastDailyClaim === 'string' ? parsed.lastDailyClaim : undefined,
    };
  } catch {
    return createDefaultProgress();
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    crazyGames.dataSetItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage errors
  }
}

export function resetProgress(): PlayerProgress {
  const fresh = createDefaultProgress();
  saveProgress(fresh);
  return fresh;
}
