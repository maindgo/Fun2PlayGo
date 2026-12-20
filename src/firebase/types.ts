import type { Timestamp } from 'firebase/firestore';

export type DeviceType = 'desktop' | 'mobile' | 'tablet' | 'unknown';
export type AnnouncementType = 'info' | 'update' | 'event' | 'warning';
export type AnnouncementStatus = 'draft' | 'scheduled' | 'published';
export type SessionStatus = 'active' | 'completed' | 'expired';
export type AdminLogCategory = 'auth' | 'game' | 'apk' | 'announcement' | 'restriction' | 'export';
export type DateRangeKey = '7d' | '30d' | '90d' | 'all';

export interface GameConfig {
  gameEnabled: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  globalAnnouncement: string;
  upcomingUpdateMessage: string;
  showBannerNotification: boolean;
  showPopupNotification: boolean;
  updatedAt?: Timestamp | null;
  updatedBy: string;
}

export interface ApkConfig {
  apkUrl: string;
  latestVersion: string;
  minSupportedVersion: string;
  updateMessage: string;
  updateNotificationEnabled: boolean;
  mandatoryUpdateNotice: boolean;
  updatedAt?: Timestamp | null;
  updatedBy: string;
}

export interface ApkVersion {
  id: string;
  version: string;
  apkUrl: string;
  minSupportedVersion: string;
  releaseNotes: string;
  isCurrent: boolean;
  mandatoryNotice: boolean;
  createdAt?: Timestamp | null;
  createdBy: string;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  type: AnnouncementType;
  status: AnnouncementStatus;
  showPopup: boolean;
  scheduledAt?: Timestamp | null;
  expiresAt?: Timestamp | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  createdBy: string;
}

export interface AnonymousPlayer {
  id: string;
  anonId: string;
  firstSeenAt?: Timestamp | null;
  lastSeenAt?: Timestamp | null;
  firstDateKey: string;
  lastDateKey: string;
  sessionCount: number;
  gameStarts: number;
  gameCompletions: number;
  totalDurationSec: number;
  apkClicks: number;
  lastLevelReached: number;
  deviceType: DeviceType;
  browser: string;
  os: string;
  isOnline: boolean;
}

export interface GameSession {
  id: string;
  anonId: string;
  startedAt?: Timestamp | null;
  lastHeartbeatAt?: Timestamp | null;
  endedAt?: Timestamp | null;
  durationSec: number;
  status: SessionStatus;
  gameStarts: number;
  gameCompletions: number;
  levelReached: number;
  deviceType: DeviceType;
  browser: string;
  os: string;
  dateKey: string;
}

export interface ApkClick {
  id: string;
  anonId: string;
  apkVersion: string;
  apkUrl: string;
  deviceType: DeviceType;
  browser: string;
  dateKey: string;
  clickedAt?: Timestamp | null;
}

export interface PlayerRestriction {
  id: string;
  anonId: string;
  active: boolean;
  reason: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  createdBy: string;
  removedAt?: Timestamp | null;
}

export interface AdminLog {
  id: string;
  action: string;
  category: AdminLogCategory;
  summary: string;
  details: string;
  targetId: string;
  actorEmail: string;
  actorUid: string;
  timestamp?: Timestamp | null;
}

export const DEFAULT_GAME_CONFIG: GameConfig = {
  gameEnabled: true,
  maintenanceMode: false,
  maintenanceMessage: 'Fun2PlayGo is currently undergoing scheduled maintenance. Please check back shortly.',
  globalAnnouncement: '',
  upcomingUpdateMessage: '',
  showBannerNotification: false,
  showPopupNotification: false,
  updatedAt: null,
  updatedBy: '',
};

export const DEFAULT_APK_CONFIG: ApkConfig = {
  apkUrl: 'https://github.com/maindgo/Fun2PlayGo/releases/download/v1.0.0/fun2playgo.latestv1.0.0.apk',
  latestVersion: '1.0.0',
  minSupportedVersion: '1.0.0',
  updateMessage: 'A new version of Fun2PlayGo is available.',
  updateNotificationEnabled: false,
  mandatoryUpdateNotice: false,
  updatedAt: null,
  updatedBy: '',
};
