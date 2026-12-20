import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from './config';
import type { AnonymousPlayer, DeviceType } from './types';

const ANON_ID_KEY = 'f2pg_anon_id_v1';
const HEARTBEAT_INTERVAL_MS = 120_000; // 2 minutes while tab visible (quota-friendly)

function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function getOrCreateAnonId(): string {
  try {
    const existing = window.localStorage.getItem(ANON_ID_KEY);
    if (existing && /^[a-zA-Z0-9_\-]{8,64}$/.test(existing)) {
      return existing;
    }
    const created = `p_${randomHex(8)}`;
    window.localStorage.setItem(ANON_ID_KEY, created);
    return created;
  } catch {
    return `p_${randomHex(8)}`;
  }
}

export function getTodayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getDeviceInfo(): { deviceType: DeviceType; browser: string; os: string } {
  if (typeof navigator === 'undefined') {
    return { deviceType: 'unknown', browser: 'Unknown', os: 'Unknown' };
  }
  const ua = navigator.userAgent;
  let deviceType: DeviceType = 'desktop';
  if (/ipad|tablet|playbook|silk/i.test(ua)) deviceType = 'tablet';
  else if (/android|iphone|ipod|mobile|blackberry|iemobile|opera mini/i.test(ua)) {
    deviceType = 'mobile';
  }

  let browser = 'Other';
  if (/edg\//i.test(ua)) browser = 'Edge';
  else if (/opr\//i.test(ua) || /opera/i.test(ua)) browser = 'Opera';
  else if (/chrome|crios/i.test(ua)) browser = 'Chrome';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/safari/i.test(ua)) browser = 'Safari';

  let os = 'Other';
  if (/android/i.test(ua)) os = 'Android';
  else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
  else if (/windows/i.test(ua)) os = 'Windows';
  else if (/mac os x|macintosh/i.test(ua)) os = 'macOS';
  else if (/linux/i.test(ua)) os = 'Linux';

  return {
    deviceType,
    browser: browser.slice(0, 40),
    os: os.slice(0, 40),
  };
}

class PlayerTelemetry {
  private anonId = '';
  private sessionId = '';
  private startedMs = 0;
  private lastDurationSynced = 0;
  private sessionGameStarts = 0;
  private sessionGameCompletions = 0;
  private sessionLevelReached = 1;
  private heartbeatTimer: number | null = null;
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private playerExists = false;
  private cachedPlayer: AnonymousPlayer | null = null;

  getAnonId(): string {
    if (!this.anonId) this.anonId = getOrCreateAnonId();
    return this.anonId;
  }

  initSession(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this._initSessionInternal();
    return this.initPromise;
  }

  private async _initSessionInternal(): Promise<void> {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;
    this.anonId = getOrCreateAnonId();
    this.sessionId = `s_${Date.now()}_${randomHex(4)}`;
    this.startedMs = Date.now();
    this.lastDurationSynced = 0;
    const { deviceType, browser, os } = getDeviceInfo();
    const dateKey = getTodayDateKey();

    try {
      const playerRef = doc(db, 'players', this.anonId);
      const snap = await getDoc(playerRef);
      if (snap.exists()) {
        const data = snap.data() as AnonymousPlayer;
        this.playerExists = true;
        this.cachedPlayer = data;
        await updateDoc(playerRef, {
          lastSeenAt: serverTimestamp(),
          lastDateKey: dateKey,
          sessionCount: Math.min(1_000_000, (data.sessionCount || 0) + 1),
          deviceType,
          browser,
          os,
          isOnline: true,
        });
        this.cachedPlayer = {
          ...data,
          sessionCount: (data.sessionCount || 0) + 1,
          lastDateKey: dateKey,
          deviceType,
          browser,
          os,
          isOnline: true,
        };
      } else {
        this.playerExists = true;
        const fresh = {
          anonId: this.anonId,
          firstSeenAt: serverTimestamp(),
          lastSeenAt: serverTimestamp(),
          firstDateKey: dateKey,
          lastDateKey: dateKey,
          sessionCount: 1,
          gameStarts: 0,
          gameCompletions: 0,
          totalDurationSec: 0,
          apkClicks: 0,
          lastLevelReached: 1,
          deviceType,
          browser,
          os,
          isOnline: true,
        };
        await setDoc(playerRef, fresh);
        this.cachedPlayer = {
          id: this.anonId,
          anonId: this.anonId,
          firstDateKey: dateKey,
          lastDateKey: dateKey,
          sessionCount: 1,
          gameStarts: 0,
          gameCompletions: 0,
          totalDurationSec: 0,
          apkClicks: 0,
          lastLevelReached: 1,
          deviceType,
          browser,
          os,
          isOnline: true,
        };
      }

      const sessionRef = doc(db, 'sessions', this.sessionId);
      await setDoc(sessionRef, {
        anonId: this.anonId,
        startedAt: serverTimestamp(),
        lastHeartbeatAt: serverTimestamp(),
        durationSec: 0,
        status: 'active',
        gameStarts: 0,
        gameCompletions: 0,
        levelReached: 1,
        deviceType,
        browser,
        os,
        dateKey,
      });

      this.startHeartbeat();
    } catch {
      // Never interrupt gameplay if analytics writes are blocked or offline
      this.playerExists = false;
    }
  }

  private startHeartbeat(): void {
    if (this.heartbeatTimer !== null) return;
    this.heartbeatTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void this.flushSession('active');
      }
    }, HEARTBEAT_INTERVAL_MS);
  }

  private getCurrentDurationSec(): number {
    if (!this.startedMs) return 0;
    return Math.min(86400, Math.max(0, Math.round((Date.now() - this.startedMs) / 1000)));
  }

  async flushSession(status: 'active' | 'completed' = 'active'): Promise<void> {
    if (!this.initialized || !this.sessionId) return;
    const durationSec = this.getCurrentDurationSec();
    const delta = Math.max(0, Math.min(7200, durationSec - this.lastDurationSynced));
    this.lastDurationSynced = durationSec;

    try {
      await updateDoc(doc(db, 'sessions', this.sessionId), {
        lastHeartbeatAt: serverTimestamp(),
        ...(status === 'completed' ? { endedAt: serverTimestamp() } : {}),
        durationSec,
        status,
        gameStarts: Math.min(5000, this.sessionGameStarts),
        gameCompletions: Math.min(5000, this.sessionGameCompletions),
        levelReached: Math.max(1, Math.min(10000, this.sessionLevelReached)),
      });

      if (this.playerExists && this.cachedPlayer) {
        const nextTotal = Math.min(
          100_000_000,
          (this.cachedPlayer.totalDurationSec || 0) + delta,
        );
        await updateDoc(doc(db, 'players', this.anonId), {
          lastSeenAt: serverTimestamp(),
          lastDateKey: getTodayDateKey(),
          totalDurationSec: nextTotal,
          lastLevelReached: Math.max(
            this.cachedPlayer.lastLevelReached || 1,
            this.sessionLevelReached,
          ),
          isOnline: status === 'active',
        });
        this.cachedPlayer = {
          ...this.cachedPlayer,
          totalDurationSec: nextTotal,
          lastLevelReached: Math.max(
            this.cachedPlayer.lastLevelReached || 1,
            this.sessionLevelReached,
          ),
          isOnline: status === 'active',
        };
      }
    } catch {
      // Fail silently for player experience
    }
  }

  async recordGameStart(level: number): Promise<void> {
    await this.initSession();
    this.sessionGameStarts += 1;
    this.sessionLevelReached = Math.max(this.sessionLevelReached, Math.max(1, level));

    try {
      if (this.sessionId) {
        await updateDoc(doc(db, 'sessions', this.sessionId), {
          lastHeartbeatAt: serverTimestamp(),
          durationSec: this.getCurrentDurationSec(),
          gameStarts: Math.min(5000, this.sessionGameStarts),
          levelReached: Math.max(1, Math.min(10000, this.sessionLevelReached)),
        });
      }
      if (this.playerExists && this.cachedPlayer) {
        const nextStarts = Math.min(1_000_000, (this.cachedPlayer.gameStarts || 0) + 1);
        await updateDoc(doc(db, 'players', this.anonId), {
          lastSeenAt: serverTimestamp(),
          gameStarts: nextStarts,
          lastLevelReached: Math.max(
            this.cachedPlayer.lastLevelReached || 1,
            this.sessionLevelReached,
          ),
          isOnline: true,
        });
        this.cachedPlayer = { ...this.cachedPlayer, gameStarts: nextStarts };
      }
    } catch {
      // Fail silently
    }
  }

  async recordGameComplete(level: number): Promise<void> {
    this.sessionGameCompletions += 1;
    this.sessionLevelReached = Math.max(this.sessionLevelReached, Math.max(1, level));

    try {
      if (this.sessionId) {
        await updateDoc(doc(db, 'sessions', this.sessionId), {
          lastHeartbeatAt: serverTimestamp(),
          durationSec: this.getCurrentDurationSec(),
          gameCompletions: Math.min(5000, this.sessionGameCompletions),
          levelReached: Math.max(1, Math.min(10000, this.sessionLevelReached)),
        });
      }
      if (this.playerExists && this.cachedPlayer) {
        const nextCompletions = Math.min(
          1_000_000,
          (this.cachedPlayer.gameCompletions || 0) + 1,
        );
        await updateDoc(doc(db, 'players', this.anonId), {
          lastSeenAt: serverTimestamp(),
          gameCompletions: nextCompletions,
          lastLevelReached: Math.max(
            this.cachedPlayer.lastLevelReached || 1,
            this.sessionLevelReached,
          ),
          isOnline: true,
        });
        this.cachedPlayer = { ...this.cachedPlayer, gameCompletions: nextCompletions };
      }
    } catch {
      // Fail silently
    }
  }

  async recordApkClick(apkVersion: string, apkUrl: string): Promise<void> {
    await this.initSession();
    const { deviceType, browser } = getDeviceInfo();
    const clickId = `c_${Date.now()}_${randomHex(4)}`;
    try {
      await setDoc(doc(db, 'apkClicks', clickId), {
        anonId: this.getAnonId(),
        apkVersion: apkVersion.slice(0, 40) || '1.0.0',
        apkUrl: apkUrl.slice(0, 500),
        deviceType,
        browser,
        dateKey: getTodayDateKey(),
        clickedAt: serverTimestamp(),
      });
      if (this.playerExists && this.cachedPlayer) {
        const nextClicks = Math.min(100_000, (this.cachedPlayer.apkClicks || 0) + 1);
        await updateDoc(doc(db, 'players', this.anonId), {
          lastSeenAt: serverTimestamp(),
          apkClicks: nextClicks,
        });
        this.cachedPlayer = { ...this.cachedPlayer, apkClicks: nextClicks };
      }
    } catch {
      // Fail silently
    }
  }

  destroy(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }
}

export const playerTelemetry = new PlayerTelemetry();
