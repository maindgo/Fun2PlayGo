import { Ban, Download, Megaphone, Wrench, X } from 'lucide-react';
import { collection, doc, getDoc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';
import { db } from '../firebase/config';
import { playerTelemetry } from '../firebase/playerTelemetry';
import type {
  Announcement,
  ApkConfig,
  GameConfig,
  PlayerRestriction,
} from '../firebase/types';

function tsToMs(ts?: { toMillis?: () => number } | null): number | null {
  if (!ts || typeof ts.toMillis !== 'function') return null;
  return ts.toMillis();
}

export function PlayerRemoteOverlay() {
  const [gameConfig, setGameConfig] = useState<GameConfig | null>(null);
  const [apkConfig, setApkConfig] = useState<ApkConfig | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [restriction, setRestriction] = useState<PlayerRestriction | null>(null);
  const [dismissedBannerKey, setDismissedBannerKey] = useState<string>('');
  const [dismissedPopupKey, setDismissedPopupKey] = useState<string>('');
  const [dismissedUpdateKey, setDismissedUpdateKey] = useState<string>('');

  useEffect(() => {
    const anonId = playerTelemetry.getAnonId();

    const unsubGame = onSnapshot(
      doc(db, 'config', 'game'),
      (snap) => {
        if (snap.exists()) setGameConfig(snap.data() as GameConfig);
        else setGameConfig(null);
      },
      () => {
        // Never disrupt player if Firestore is unreachable
      },
    );

    const unsubApk = onSnapshot(
      doc(db, 'config', 'apk'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as ApkConfig;
          setApkConfig(data);
        } else {
          setApkConfig(null);
        }
      },
      () => {
        // Fail silently
      },
    );

    const annQuery = query(
      collection(db, 'announcements'),
      where('status', '==', 'published'),
      limit(10),
    );
    const unsubAnn = onSnapshot(
      annQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Announcement, 'id'>),
        }));
        setAnnouncements(list);
      },
      () => {
        // Fail silently
      },
    );

    // One-time restriction check for this anonymous session ID
    void getDoc(doc(db, 'restrictions', anonId))
      .then((snap) => {
        if (snap.exists()) {
          const data = snap.data() as PlayerRestriction;
          if (data.active) setRestriction(data);
        }
      })
      .catch(() => {
        // Fail silently
      });

    return () => {
      unsubGame();
      unsubApk();
      unsubAnn();
    };
  }, []);

  const activeAnnouncements = useMemo(() => {
    const now = Date.now();
    return announcements.filter((a) => {
      const start = tsToMs(a.scheduledAt);
      const end = tsToMs(a.expiresAt);
      if (start !== null && start > now) return false;
      if (end !== null && end < now) return false;
      return true;
    });
  }, [announcements]);

  // 1. Admin restriction screen (highest priority)
  if (restriction?.active) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0B0F17]/98 p-6 text-[#F2F4F8]">
        <div className="w-full max-w-md rounded-lg border border-red-500/35 bg-[#111827] p-6 text-center">
          <Ban className="mx-auto h-10 w-10 text-red-400" aria-hidden="true" />
          <h1 className="mt-4 text-lg font-bold">Session Restricted</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
            {restriction.reason || 'This anonymous session has been restricted by an administrator.'}
          </p>
          <p className="mt-4 font-mono text-[11px] text-[#64748B]">
            Session ID: {restriction.anonId}
          </p>
        </div>
      </div>
    );
  }

  // 2. Maintenance / Disabled game screen
  if (gameConfig && (!gameConfig.gameEnabled || gameConfig.maintenanceMode)) {
    return (
      <div className="fixed inset-0 z-[95] flex items-center justify-center bg-[#0B0F17]/98 p-6 text-[#F2F4F8]">
        <div className="w-full max-w-md rounded-lg border border-amber-500/35 bg-[#111827] p-6 text-center">
          <Wrench className="mx-auto h-10 w-10 text-amber-400" aria-hidden="true" />
          <h1 className="mt-4 text-lg font-bold">
            {gameConfig.maintenanceMode ? 'Maintenance Mode' : 'Game Temporarily Unavailable'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
            {gameConfig.maintenanceMessage ||
              'Fun2PlayGo is temporarily unavailable. Please check back shortly.'}
          </p>
        </div>
      </div>
    );
  }

  const bannerText =
    gameConfig?.showBannerNotification && gameConfig.globalAnnouncement
      ? gameConfig.globalAnnouncement
      : activeAnnouncements.find((a) => !a.showPopup)?.message ?? '';
  const bannerKey = bannerText.slice(0, 80);

  const popupAnnouncement = activeAnnouncements.find((a) => a.showPopup) ?? null;
  const popupText = popupAnnouncement
    ? `${popupAnnouncement.title}: ${popupAnnouncement.message}`
    : gameConfig?.showPopupNotification
      ? gameConfig.upcomingUpdateMessage || gameConfig.globalAnnouncement
      : '';
  const popupKey = popupAnnouncement ? popupAnnouncement.id : popupText.slice(0, 80);

  const showUpdateModal = Boolean(
    apkConfig?.updateNotificationEnabled &&
      apkConfig.apkUrl &&
      apkConfig.latestVersion &&
      (apkConfig.mandatoryUpdateNotice || dismissedUpdateKey !== apkConfig.latestVersion),
  );

  if (!bannerText && !popupText && !showUpdateModal) {
    return null;
  }

  return (
    <>
      {bannerText && dismissedBannerKey !== bannerKey && (
        <div className="fixed inset-x-0 top-0 z-[70] flex items-center justify-between gap-3 border-b border-sky-500/30 bg-[#0F172A]/95 px-4 py-2 text-xs text-[#E2E8F0] backdrop-blur-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Megaphone className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
            <span className="truncate">{bannerText}</span>
          </div>
          <button
            type="button"
            onClick={() => setDismissedBannerKey(bannerKey)}
            aria-label="Dismiss announcement"
            className="shrink-0 rounded p-1 text-[#94A3B8] hover:text-[#F2F4F8] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {showUpdateModal && apkConfig && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-lg border border-sky-500/35 bg-[#111827] p-6 text-[#F2F4F8]">
            <h2 className="text-base font-bold">
              {apkConfig.mandatoryUpdateNotice
                ? `Update Required · v${apkConfig.latestVersion}`
                : `Update Available · v${apkConfig.latestVersion}`}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
              {apkConfig.updateMessage || 'A new Fun2PlayGo Android APK is available.'}
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              {!apkConfig.mandatoryUpdateNotice && (
                <button
                  type="button"
                  onClick={() => setDismissedUpdateKey(apkConfig.latestVersion)}
                  className="rounded-md border border-white/12 px-3.5 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-white/6 cursor-pointer"
                >
                  Later
                </button>
              )}
              <a
                href={apkConfig.apkUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  void playerTelemetry.recordApkClick(apkConfig.latestVersion, apkConfig.apkUrl);
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white no-underline hover:bg-sky-500"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download APK</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {!showUpdateModal && popupText && dismissedPopupKey !== popupKey && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-lg border border-white/14 bg-[#111827] p-6 text-[#F2F4F8]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-sky-400">
                <Megaphone className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#F2F4F8]">
                  {popupAnnouncement?.title || 'Fun2PlayGo Notice'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDismissedPopupKey(popupKey)}
                aria-label="Close notice"
                className="rounded p-1 text-[#94A3B8] hover:text-[#F2F4F8] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]">
              {popupAnnouncement ? popupAnnouncement.message : popupText}
            </p>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setDismissedPopupKey(popupKey)}
                className="rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
