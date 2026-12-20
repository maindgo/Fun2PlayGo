import {
  ArrowLeft,
  Ban,
  Download,
  FileBarChart,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  RefreshCw,
  ScrollText,
  Sliders,
  Users,
  X,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createAnnouncement,
  deleteAnnouncement,
  deleteApkVersion,
  fetchDashboardData,
  isAuthorizedAdminUser,
  liftPlayerRestriction,
  logAdminAction,
  restrictPlayer,
  saveApkConfig,
  saveGameConfig,
  updateAnnouncement,
} from '../firebase/adminService';
import {
  auth,
  getReadableErrorMessage,
  googleProvider,
  testConnection,
} from '../firebase/config';
import type {
  AdminLog,
  Announcement,
  AnnouncementStatus,
  AnnouncementType,
  AnonymousPlayer,
  ApkClick,
  ApkConfig,
  ApkVersion,
  DateRangeKey,
  GameConfig,
  GameSession,
  PlayerRestriction,
} from '../firebase/types';
import { DEFAULT_APK_CONFIG, DEFAULT_GAME_CONFIG } from '../firebase/types';
import { AdminLogin } from './AdminLogin';
import { AdminErrorBoundary } from './components/AdminErrorBoundary';
import { AnnouncementsTab } from './tabs/AnnouncementsTab';
import { ApkManagementTab } from './tabs/ApkManagementTab';
import { GameManagementTab } from './tabs/GameManagementTab';
import { LogsTab } from './tabs/LogsTab';
import { OverviewTab } from './tabs/OverviewTab';
import { PlayersTab } from './tabs/PlayersTab';
import { ReportsTab } from './tabs/ReportsTab';
import { RestrictionsTab } from './tabs/RestrictionsTab';

type AdminTab =
  | 'overview'
  | 'players'
  | 'game'
  | 'apk'
  | 'announcements'
  | 'restrictions'
  | 'reports'
  | 'logs';

const NAV_ITEMS: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'players', label: 'Players', icon: Users },
  { id: 'game', label: 'Game Controls', icon: Sliders },
  { id: 'apk', label: 'APK Releases', icon: Download },
  { id: 'announcements', label: 'Announcements', icon: Megaphone },
  { id: 'restrictions', label: 'Restrictions', icon: Ban },
  { id: 'reports', label: 'Reports', icon: FileBarChart },
  { id: 'logs', label: 'Audit Logs', icon: ScrollText },
];

export default function AdminApp() {
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [deniedEmail, setDeniedEmail] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [range, setRange] = useState<DateRangeKey>('30d');
  const [restrictPresetId, setRestrictPresetId] = useState('');

  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const [players, setPlayers] = useState<AnonymousPlayer[]>([]);
  const [sessions, setSessions] = useState<GameSession[]>([]);
  const [apkClicks, setApkClicks] = useState<ApkClick[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [restrictions, setRestrictions] = useState<PlayerRestriction[]>([]);
  const [apkVersions, setApkVersions] = useState<ApkVersion[]>([]);
  const [adminLogs, setAdminLogs] = useState<AdminLog[]>([]);
  const [gameConfig, setGameConfig] = useState<GameConfig>(DEFAULT_GAME_CONFIG);
  const [apkConfig, setApkConfig] = useState<ApkConfig>(DEFAULT_APK_CONFIG);

  const loginLoggedRef = useRef<string | null>(null);

  const showToast = useCallback((kind: 'success' | 'error', text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  }, []);

  const loadData = useCallback(async () => {
    setDataLoading(true);
    setDataError(null);
    try {
      const data = await fetchDashboardData();
      setPlayers(data.players);
      setSessions(data.sessions);
      setApkClicks(data.apkClicks);
      setAnnouncements(data.announcements);
      setRestrictions(data.restrictions);
      setApkVersions(data.apkVersions);
      setAdminLogs(data.adminLogs);
      setGameConfig(data.gameConfig);
      setApkConfig(data.apkConfig);
    } catch (error) {
      setDataError(getReadableErrorMessage(error));
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setDeniedEmail(null);
      setAuthError(null);

      if (!nextUser) {
        setIsAdmin(false);
        loginLoggedRef.current = null;
        setAuthReady(true);
        return;
      }

      const allowed = await isAuthorizedAdminUser(
        nextUser.uid,
        nextUser.email,
        nextUser.emailVerified,
      );
      setIsAdmin(allowed);
      if (!allowed) {
        setDeniedEmail(nextUser.email ?? 'Unknown account');
        setAuthReady(true);
        return;
      }

      setAuthReady(true);
      if (loginLoggedRef.current !== nextUser.uid) {
        loginLoggedRef.current = nextUser.uid;
        try {
          await logAdminAction({
            action: 'ADMIN_LOGIN',
            category: 'auth',
            summary: 'Administrator signed in',
            details: nextUser.email ?? '',
            targetId: nextUser.uid,
          });
        } catch {
          // Non-fatal on first load
        }
      }
      await loadData();
    });
    return unsub;
  }, [loadData]);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setAuthError(getReadableErrorMessage(error));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setIsAdmin(false);
      setDeniedEmail(null);
    } catch (error) {
      setAuthError(getReadableErrorMessage(error));
    }
  };

  const withFeedback = async (fn: () => Promise<void>, successMsg: string) => {
    try {
      await fn();
      showToast('success', successMsg);
      await loadData();
    } catch (error) {
      showToast('error', getReadableErrorMessage(error));
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#0B0F17] text-sm text-[#94A3B8]">
        Checking administrator authentication...
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <AdminLogin
        loading={authLoading}
        deniedEmail={deniedEmail}
        errorMessage={authError}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
      />
    );
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === tab) ?? NAV_ITEMS[0];

  return (
    <AdminErrorBoundary>
      <div className="flex min-h-dvh bg-[#0B0F17] text-[#F2F4F8]">
        {/* Mobile Backdrop */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/60 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-white/8 bg-[#0E1420] transition-transform lg:static lg:translate-x-0 ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between border-b border-white/8 px-5 py-4">
            <div>
              <p className="text-sm font-semibold tracking-tight text-[#F2F4F8]">
                Fun2PlayGo
              </p>
              <p className="text-[11px] text-[#64748B]">Admin Control Center</p>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation"
              className="rounded-md p-1 text-[#94A3B8] hover:text-[#F2F4F8] lg:hidden cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <nav className="flex-1 space-y-1 p-3" aria-label="Admin sections">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-sky-600/18 text-sky-400'
                      : 'text-[#94A3B8] hover:bg-white/[0.04] hover:text-[#F2F4F8]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="border-t border-white/8 p-4 space-y-3">
            <div className="truncate text-[11px] text-[#94A3B8]" title={user.email ?? ''}>
              {user.email}
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <a
                href="/"
                className="inline-flex items-center gap-1.5 text-[#94A3B8] hover:text-[#F2F4F8]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Game</span>
              </a>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-1.5 text-red-400 hover:text-red-300 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-white/8 bg-[#0B0F17]/95 px-5 py-3.5 backdrop-blur-xs">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation"
                className="rounded-md p-1.5 text-[#94A3B8] hover:bg-white/6 hover:text-[#F2F4F8] lg:hidden cursor-pointer"
              >
                <Menu className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
              <div className="truncate text-xs text-[#94A3B8]">
                <span>Admin</span>
                <span className="mx-1.5">/</span>
                <span className="font-medium text-[#F2F4F8]">{activeNav.label}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void loadData()}
              disabled={dataLoading}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-[#111827] px-3 py-1.5 text-xs font-medium text-[#E2E8F0] hover:bg-white/8 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${dataLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 p-5 sm:p-6">
            {toast && (
              <div
                className={`mb-5 rounded-md border px-4 py-3 text-xs font-medium ${
                  toast.kind === 'success'
                    ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300'
                    : 'border-red-500/35 bg-red-500/12 text-red-300'
                }`}
              >
                {toast.text}
              </div>
            )}

            {dataError && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-500/35 bg-red-500/10 p-4 text-xs text-red-200">
                <span>{dataError}</span>
                <button
                  type="button"
                  onClick={() => void loadData()}
                  className="rounded-md border border-red-400/35 px-3 py-1 font-medium hover:bg-red-500/15 cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {dataLoading && players.length === 0 && sessions.length === 0 && adminLogs.length === 0 ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-28 animate-pulse rounded-lg border border-white/6 bg-[#111827]"
                  />
                ))}
              </div>
            ) : (
              <>
                {tab === 'overview' && (
                  <OverviewTab
                    players={players}
                    sessions={sessions}
                    apkClicks={apkClicks}
                    adminLogs={adminLogs}
                    range={range}
                    onRangeChange={setRange}
                  />
                )}
                {tab === 'players' && (
                  <PlayersTab
                    players={players}
                    sessions={sessions}
                    apkClicks={apkClicks}
                    restrictions={restrictions}
                    onQuickRestrict={(id) => {
                      setRestrictPresetId(id);
                      setTab('restrictions');
                    }}
                  />
                )}
                {tab === 'game' && (
                  <GameManagementTab
                    config={gameConfig}
                    onSave={(next) =>
                      withFeedback(() => saveGameConfig(next), 'Game settings saved and applied live.')
                    }
                  />
                )}
                {tab === 'apk' && (
                  <ApkManagementTab
                    config={apkConfig}
                    versions={apkVersions}
                    clicks={apkClicks}
                    onSave={(next, notes, addHist) =>
                      withFeedback(
                        () => saveApkConfig(next, notes, addHist),
                        'APK release configuration updated.',
                      )
                    }
                    onDeleteVersion={(id, version) =>
                      withFeedback(
                        () => deleteApkVersion(id, version),
                        `Deleted version v${version} from history.`,
                      )
                    }
                  />
                )}
                {tab === 'announcements' && (
                  <AnnouncementsTab
                    announcements={announcements}
                    onCreate={(input: {
                      title: string;
                      message: string;
                      type: AnnouncementType;
                      status: AnnouncementStatus;
                      showPopup: boolean;
                      scheduledAt?: Date | null;
                      expiresAt?: Date | null;
                    }) =>
                      withFeedback(
                        async () => {
                          await createAnnouncement(input);
                        },
                        'Announcement saved.',
                      )
                    }
                    onUpdate={(id, input) =>
                      withFeedback(() => updateAnnouncement(id, input), 'Announcement updated.')
                    }
                    onDelete={(id, title) =>
                      withFeedback(() => deleteAnnouncement(id, title), 'Announcement deleted.')
                    }
                  />
                )}
                {tab === 'restrictions' && (
                  <RestrictionsTab
                    players={players}
                    restrictions={restrictions}
                    initialAnonId={restrictPresetId}
                    onRestrict={(id, reason) =>
                      withFeedback(() => restrictPlayer(id, reason), `Restricted ${id}.`)
                    }
                    onLift={(id) =>
                      withFeedback(() => liftPlayerRestriction(id), `Removed restriction on ${id}.`)
                    }
                  />
                )}
                {tab === 'reports' && (
                  <ReportsTab
                    sessions={sessions}
                    apkClicks={apkClicks}
                    onLogExport={async (reportType, format, rowCount) => {
                      try {
                        await logAdminAction({
                          action: 'REPORT_EXPORTED',
                          category: 'export',
                          summary: `Exported ${reportType} (${format})`,
                          details: `${rowCount} rows`,
                          targetId: format,
                        });
                        showToast('success', `${format} report downloaded.`);
                      } catch {
                        // Still allow download completion
                      }
                    }}
                  />
                )}
                {tab === 'logs' && <LogsTab logs={adminLogs} />}
              </>
            )}
          </main>
        </div>
      </div>
    </AdminErrorBoundary>
  );
}
