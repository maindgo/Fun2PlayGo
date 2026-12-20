import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { auth, AUTHORIZED_ADMIN_EMAIL, db, handleFirestoreError, OperationType } from './config';
import type {
  AdminLog,
  AdminLogCategory,
  Announcement,
  AnnouncementStatus,
  AnnouncementType,
  AnonymousPlayer,
  ApkClick,
  ApkConfig,
  ApkVersion,
  GameConfig,
  GameSession,
  PlayerRestriction,
} from './types';
import { DEFAULT_APK_CONFIG, DEFAULT_GAME_CONFIG } from './types';

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '');
}

function getActor(): { email: string; uid: string } {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('Administrator authentication is required.');
  }
  return { email: user.email, uid: user.uid };
}

export async function isAuthorizedAdminUser(uid: string, email: string | null, emailVerified: boolean): Promise<boolean> {
  if (!emailVerified || !email) return false;
  if (email.toLowerCase() === AUTHORIZED_ADMIN_EMAIL.toLowerCase()) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function logAdminAction(params: {
  action: string;
  category: AdminLogCategory;
  summary: string;
  details?: string;
  targetId?: string;
}): Promise<void> {
  const actor = getActor();
  const id = makeId('log');
  try {
    await setDoc(doc(db, 'adminLogs', id), {
      action: params.action.slice(0, 80),
      category: params.category,
      summary: params.summary.slice(0, 500),
      details: (params.details ?? '').slice(0, 1000),
      targetId: (params.targetId ?? '').replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 128),
      actorEmail: actor.email.slice(0, 200),
      actorUid: actor.uid.slice(0, 128),
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `adminLogs/${id}`);
  }
}

// Fetchers (all bounded for quota efficiency)
export async function fetchDashboardData(): Promise<{
  players: AnonymousPlayer[];
  sessions: GameSession[];
  apkClicks: ApkClick[];
  announcements: Announcement[];
  restrictions: PlayerRestriction[];
  apkVersions: ApkVersion[];
  adminLogs: AdminLog[];
  gameConfig: GameConfig;
  apkConfig: ApkConfig;
}> {
  try {
    const [
      playersSnap,
      sessionsSnap,
      clicksSnap,
      announcementsSnap,
      restrictionsSnap,
      apkVersionsSnap,
      logsSnap,
      gameCfgSnap,
      apkCfgSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'players'), orderBy('lastSeenAt', 'desc'), limit(500))),
      getDocs(query(collection(db, 'sessions'), orderBy('startedAt', 'desc'), limit(500))),
      getDocs(query(collection(db, 'apkClicks'), orderBy('clickedAt', 'desc'), limit(500))),
      getDocs(query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(100))),
      getDocs(query(collection(db, 'restrictions'), orderBy('updatedAt', 'desc'), limit(200))),
      getDocs(query(collection(db, 'apkVersions'), orderBy('createdAt', 'desc'), limit(50))),
      getDocs(query(collection(db, 'adminLogs'), orderBy('timestamp', 'desc'), limit(200))),
      getDoc(doc(db, 'config', 'game')),
      getDoc(doc(db, 'config', 'apk')),
    ]);

    return {
      players: playersSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AnonymousPlayer, 'id'>) })),
      sessions: sessionsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GameSession, 'id'>) })),
      apkClicks: clicksSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ApkClick, 'id'>) })),
      announcements: announcementsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Announcement, 'id'>) })),
      restrictions: restrictionsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PlayerRestriction, 'id'>) })),
      apkVersions: apkVersionsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ApkVersion, 'id'>) })),
      adminLogs: logsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminLog, 'id'>) })),
      gameConfig: gameCfgSnap.exists()
        ? { ...DEFAULT_GAME_CONFIG, ...(gameCfgSnap.data() as Partial<GameConfig>) }
        : DEFAULT_GAME_CONFIG,
      apkConfig: apkCfgSnap.exists()
        ? { ...DEFAULT_APK_CONFIG, ...(apkCfgSnap.data() as Partial<ApkConfig>) }
        : DEFAULT_APK_CONFIG,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin-dashboard');
  }
}

// Game Config
export async function saveGameConfig(next: Omit<GameConfig, 'updatedAt' | 'updatedBy'>): Promise<void> {
  const actor = getActor();
  const payload = {
    gameEnabled: Boolean(next.gameEnabled),
    maintenanceMode: Boolean(next.maintenanceMode),
    maintenanceMessage: next.maintenanceMessage.trim().slice(0, 500),
    globalAnnouncement: next.globalAnnouncement.trim().slice(0, 500),
    upcomingUpdateMessage: next.upcomingUpdateMessage.trim().slice(0, 500),
    showBannerNotification: Boolean(next.showBannerNotification),
    showPopupNotification: Boolean(next.showPopupNotification),
    updatedAt: serverTimestamp(),
    updatedBy: actor.email.slice(0, 200),
  };

  try {
    await setDoc(doc(db, 'config', 'game'), payload);
    await logAdminAction({
      action: next.maintenanceMode ? 'MAINTENANCE_UPDATED' : 'GAME_CONFIG_UPDATED',
      category: 'game',
      summary: `Game settings saved (available: ${payload.gameEnabled ? 'ON' : 'OFF'}, maintenance: ${payload.maintenanceMode ? 'ON' : 'OFF'})`,
      details: `Banner: ${payload.showBannerNotification ? 'ON' : 'OFF'}, Popup: ${payload.showPopupNotification ? 'ON' : 'OFF'}`,
      targetId: 'game',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'config/game');
  }
}

// APK Config & Versions
export function validateApkUrl(url: string): string {
  const trimmed = url.trim();
  if (!/^https:\/\/.+\.apk$/i.test(trimmed) || trimmed.length > 500) {
    throw new Error('APK URL must start with https:// and end with .apk (max 500 characters).');
  }
  return trimmed;
}

export function validateVersion(version: string): string {
  const trimmed = version.trim();
  if (!/^[a-zA-Z0-9._\-]{1,40}$/.test(trimmed)) {
    throw new Error('Version may only contain letters, numbers, dots, underscores, and hyphens.');
  }
  return trimmed;
}

export async function saveApkConfig(
  next: Omit<ApkConfig, 'updatedAt' | 'updatedBy'>,
  releaseNotes?: string,
  addToHistory = true,
): Promise<void> {
  const actor = getActor();
  const apkUrl = validateApkUrl(next.apkUrl);
  const latestVersion = validateVersion(next.latestVersion);
  const minSupportedVersion = validateVersion(next.minSupportedVersion);

  const payload = {
    apkUrl,
    latestVersion,
    minSupportedVersion,
    updateMessage: next.updateMessage.trim().slice(0, 500),
    updateNotificationEnabled: Boolean(next.updateNotificationEnabled),
    mandatoryUpdateNotice: Boolean(next.mandatoryUpdateNotice),
    updatedAt: serverTimestamp(),
    updatedBy: actor.email.slice(0, 200),
  };

  try {
    await setDoc(doc(db, 'config', 'apk'), payload);
    if (addToHistory) {
      const versionId = makeId('apkv');
      await setDoc(doc(db, 'apkVersions', versionId), {
        version: latestVersion,
        apkUrl,
        minSupportedVersion,
        releaseNotes: (releaseNotes ?? next.updateMessage).trim().slice(0, 1000),
        isCurrent: true,
        mandatoryNotice: payload.mandatoryUpdateNotice,
        createdAt: serverTimestamp(),
        createdBy: actor.email.slice(0, 200),
      });
    }
    await logAdminAction({
      action: 'APK_CONFIG_UPDATED',
      category: 'apk',
      summary: `Updated APK configuration to v${latestVersion}`,
      details: `Min supported: v${minSupportedVersion}, Notice: ${payload.updateNotificationEnabled ? 'ON' : 'OFF'}, Mandatory: ${payload.mandatoryUpdateNotice ? 'ON' : 'OFF'}`,
      targetId: latestVersion,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'config/apk');
  }
}

export async function deleteApkVersion(id: string, version: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'apkVersions', id));
    await logAdminAction({
      action: 'APK_VERSION_DELETED',
      category: 'apk',
      summary: `Deleted APK history entry v${version}`,
      targetId: id,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `apkVersions/${id}`);
  }
}

// Announcements
export async function createAnnouncement(input: {
  title: string;
  message: string;
  type: AnnouncementType;
  status: AnnouncementStatus;
  showPopup: boolean;
  scheduledAt?: Date | null;
  expiresAt?: Date | null;
}): Promise<string> {
  const actor = getActor();
  const title = input.title.trim().slice(0, 120);
  const message = input.message.trim().slice(0, 1000);
  if (!title || !message) throw new Error('Title and message are required.');
  const id = makeId('ann');

  try {
    await setDoc(doc(db, 'announcements', id), {
      title,
      message,
      type: input.type,
      status: input.status,
      showPopup: Boolean(input.showPopup),
      scheduledAt: input.scheduledAt ? Timestamp.fromDate(input.scheduledAt) : null,
      expiresAt: input.expiresAt ? Timestamp.fromDate(input.expiresAt) : null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: actor.email.slice(0, 200),
    });
    await logAdminAction({
      action: input.status === 'published' ? 'ANNOUNCEMENT_PUBLISHED' : 'ANNOUNCEMENT_CREATED',
      category: 'announcement',
      summary: `${input.status === 'published' ? 'Published' : 'Saved'} announcement "${title}"`,
      details: `Type: ${input.type}, Status: ${input.status}, Popup: ${input.showPopup ? 'YES' : 'NO'}`,
      targetId: id,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `announcements/${id}`);
  }
}

export async function updateAnnouncement(
  id: string,
  input: {
    title: string;
    message: string;
    type: AnnouncementType;
    status: AnnouncementStatus;
    showPopup: boolean;
    scheduledAt?: Date | null;
    expiresAt?: Date | null;
  },
): Promise<void> {
  const title = input.title.trim().slice(0, 120);
  const message = input.message.trim().slice(0, 1000);
  if (!title || !message) throw new Error('Title and message are required.');

  try {
    await updateDoc(doc(db, 'announcements', id), {
      title,
      message,
      type: input.type,
      status: input.status,
      showPopup: Boolean(input.showPopup),
      scheduledAt: input.scheduledAt ? Timestamp.fromDate(input.scheduledAt) : null,
      expiresAt: input.expiresAt ? Timestamp.fromDate(input.expiresAt) : null,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: 'ANNOUNCEMENT_UPDATED',
      category: 'announcement',
      summary: `Updated announcement "${title}"`,
      details: `Status: ${input.status}, Popup: ${input.showPopup ? 'YES' : 'NO'}`,
      targetId: id,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `announcements/${id}`);
  }
}

export async function deleteAnnouncement(id: string, title: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'announcements', id));
    await logAdminAction({
      action: 'ANNOUNCEMENT_DELETED',
      category: 'announcement',
      summary: `Deleted announcement "${title}"`,
      targetId: id,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `announcements/${id}`);
  }
}

// Restrictions
export async function restrictPlayer(anonId: string, reason: string): Promise<void> {
  const actor = getActor();
  const cleanId = anonId.trim();
  if (!/^[a-zA-Z0-9_\-]{1,64}$/.test(cleanId)) {
    throw new Error('Anonymous Player ID may only contain letters, numbers, underscores, and hyphens.');
  }
  const cleanReason = reason.trim().slice(0, 500);
  if (!cleanReason) {
    throw new Error('A reason is required to restrict an anonymous session.');
  }

  try {
    const ref = doc(db, 'restrictions', cleanId);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        active: true,
        reason: cleanReason,
        updatedAt: serverTimestamp(),
        removedAt: null,
      });
    } else {
      await setDoc(ref, {
        anonId: cleanId,
        active: true,
        reason: cleanReason,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actor.email.slice(0, 200),
        removedAt: null,
      });
    }
    await logAdminAction({
      action: 'PLAYER_RESTRICTED',
      category: 'restriction',
      summary: `Restricted anonymous player ${cleanId}`,
      details: cleanReason,
      targetId: cleanId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `restrictions/${cleanId}`);
  }
}

export async function liftPlayerRestriction(anonId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'restrictions', anonId), {
      active: false,
      updatedAt: serverTimestamp(),
      removedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: 'PLAYER_UNRESTRICTED',
      category: 'restriction',
      summary: `Removed restriction for anonymous player ${anonId}`,
      targetId: anonId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `restrictions/${anonId}`);
  }
}
