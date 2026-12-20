import {
  Activity,
  Clock,
  Download,
  Gamepad2,
  Repeat,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AdminLog,
  AnonymousPlayer,
  ApkClick,
  DateRangeKey,
  GameSession,
} from '../../firebase/types';
import {
  buildDailySeries,
  computeMetrics,
  formatDateTime,
  formatDuration,
} from '../utils';

interface OverviewTabProps {
  players: AnonymousPlayer[];
  sessions: GameSession[];
  apkClicks: ApkClick[];
  adminLogs: AdminLog[];
  range: DateRangeKey;
  onRangeChange: (r: DateRangeKey) => void;
}

const RANGE_OPTIONS: { key: DateRangeKey; label: string }[] = [
  { key: '7d', label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days' },
  { key: '90d', label: 'Last 90 days' },
  { key: 'all', label: 'All time' },
];

export function OverviewTab({
  players,
  sessions,
  apkClicks,
  adminLogs,
  range,
  onRangeChange,
}: OverviewTabProps) {
  const metrics = computeMetrics(players, sessions, apkClicks, range);
  const series = buildDailySeries(sessions, apkClicks, range);

  const primaryCards = [
    {
      label: 'Total Unique Players',
      value: metrics.totalPlayers.toLocaleString(),
      detail: `DAU ${metrics.dailyPlayers} · WAU ${metrics.weeklyPlayers} · MAU ${metrics.monthlyPlayers}`,
      icon: Users,
    },
    {
      label: 'Active Players Now',
      value: metrics.activeNow.toLocaleString(),
      detail: 'Approximate live sessions (5m heartbeat window)',
      icon: Activity,
    },
    {
      label: 'Total Game Sessions',
      value: metrics.totalSessions.toLocaleString(),
      detail: `${metrics.totalGameStarts.toLocaleString()} game starts recorded`,
      icon: Gamepad2,
    },
    {
      label: 'Avg Session Duration',
      value: formatDuration(metrics.avgSessionDurationSec),
      detail: `${metrics.returningPlayers.toLocaleString()} returning anonymous players`,
      icon: Clock,
    },
    {
      label: 'Returning Players',
      value: metrics.returningPlayers.toLocaleString(),
      detail: 'Players with 2+ recorded sessions',
      icon: Repeat,
    },
    {
      label: 'APK Button Clicks',
      value: metrics.apkButtonClicks.toLocaleString(),
      detail: 'Click events only (not completed installs)',
      icon: Download,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Range Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#F2F4F8]">Overview</h2>
          <p className="text-xs text-[#94A3B8]">
            Live Firestore analytics backed by anonymous session heartbeats.
          </p>
        </div>
        <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#111827] p-1">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => onRangeChange(opt.key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                range === opt.key
                  ? 'bg-sky-600 text-white'
                  : 'text-[#94A3B8] hover:text-[#F2F4F8]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {primaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-lg border border-white/8 bg-[#111827] p-5"
            >
              <div className="flex items-center justify-between text-[#94A3B8]">
                <span className="text-xs font-medium">{card.label}</span>
                <Icon className="h-4 w-4 text-sky-400" aria-hidden="true" />
              </div>
              <p className="font-mono mt-2.5 text-2xl font-semibold tabular-nums text-[#F2F4F8]">
                {card.value}
              </p>
              <p className="mt-1.5 text-xs text-[#64748B]">{card.detail}</p>
            </div>
          );
        })}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="rounded-lg border border-white/8 bg-[#111827] p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-[#F2F4F8]">
              Players &amp; Sessions Over Time
            </h3>
            <p className="text-xs text-[#64748B]">Daily unique anonymous players vs total sessions</p>
          </div>
          {series.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-md border border-dashed border-white/10 text-xs text-[#64748B]">
              No session activity recorded in this date range yet.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="sessionsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="playersFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22C55E" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#22C55E" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="date" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: '#94A3B8', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '6px',
                      fontSize: '12px',
                      color: '#F2F4F8',
                    }}
                  />
                  <Area type="monotone" dataKey="sessions" name="Sessions" stroke="#38BDF8" fill="url(#sessionsFill)" strokeWidth={2} />
                  <Area type="monotone" dataKey="players" name="Unique Players" stroke="#22C55E" fill="url(#playersFill)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-lg border border-white/8 bg-[#111827] p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-[#F2F4F8]">
              Game Starts &amp; APK Button Clicks
            </h3>
            <p className="text-xs text-[#64748B]">Daily run starts and Download Now button clicks</p>
          </div>
          {series.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-md border border-dashed border-white/10 text-xs text-[#64748B]">
              No game start or APK click events recorded in this date range yet.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={series} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="date" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: '#94A3B8', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '6px',
                      fontSize: '12px',
                      color: '#F2F4F8',
                    }}
                  />
                  <Bar dataKey="gameStarts" name="Game Starts" fill="#F59E0B" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="apkClicks" name="APK Clicks" fill="#38BDF8" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="rounded-lg border border-white/8 bg-[#111827] p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#F2F4F8]">Recent Admin Activity</h3>
            <p className="text-xs text-[#64748B]">Latest recorded actions from the immutable audit log</p>
          </div>
        </div>
        {adminLogs.length === 0 ? (
          <p className="text-xs text-[#64748B]">No admin actions recorded yet.</p>
        ) : (
          <div className="divide-y divide-white/6">
            {adminLogs.slice(0, 8).map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[#E2E8F0]">{log.summary}</p>
                  <p className="mt-0.5 text-[#64748B]">
                    {log.category} · {log.actorEmail}
                  </p>
                </div>
                <span className="font-mono text-[#64748B] tabular-nums">
                  {formatDateTime(log.timestamp)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
