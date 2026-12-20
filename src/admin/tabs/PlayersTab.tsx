import { Ban, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  AnonymousPlayer,
  ApkClick,
  GameSession,
  PlayerRestriction,
} from '../../firebase/types';
import { formatDateTime, formatDuration } from '../utils';

interface PlayersTabProps {
  players: AnonymousPlayer[];
  sessions: GameSession[];
  apkClicks: ApkClick[];
  restrictions: PlayerRestriction[];
  onQuickRestrict: (anonId: string) => void;
}

export function PlayersTab({
  players,
  sessions,
  apkClicks,
  restrictions,
  onQuickRestrict,
}: PlayersTabProps) {
  const [search, setSearch] = useState('');
  const [deviceFilter, setDeviceFilter] = useState<'all' | 'desktop' | 'mobile' | 'tablet'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const restrictedMap = useMemo(() => {
    const map = new Map<string, PlayerRestriction>();
    for (const r of restrictions) {
      if (r.active) map.set(r.anonId, r);
    }
    return map;
  }, [restrictions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return players.filter((p) => {
      if (deviceFilter !== 'all' && p.deviceType !== deviceFilter) return false;
      if (!q) return true;
      return (
        p.anonId.toLowerCase().includes(q) ||
        p.browser.toLowerCase().includes(q) ||
        p.os.toLowerCase().includes(q)
      );
    });
  }, [players, search, deviceFilter]);

  const selectedPlayer = useMemo(
    () => players.find((p) => p.anonId === selectedId) ?? null,
    [players, selectedId],
  );
  const playerSessions = useMemo(
    () => sessions.filter((s) => s.anonId === selectedId).slice(0, 20),
    [sessions, selectedId],
  );
  const playerClicks = useMemo(
    () => apkClicks.filter((c) => c.anonId === selectedId).slice(0, 20),
    [apkClicks, selectedId],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#F2F4F8]">Anonymous Players</h2>
          <p className="text-xs text-[#94A3B8]">
            Privacy-conscious analytics using random IDs only. No names or emails collected.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search anonymous ID, browser, OS..."
              className="w-64 rounded-md border border-white/12 bg-[#0F172A] py-2 pl-9 pr-3 text-xs text-[#F2F4F8] placeholder:text-[#64748B] focus:border-sky-500 focus:outline-none"
            />
          </div>

          <select
            value={deviceFilter}
            onChange={(e) => setDeviceFilter(e.target.value as 'all' | 'desktop' | 'mobile' | 'tablet')}
            aria-label="Filter by device type"
            className="rounded-md border border-white/12 bg-[#0F172A] px-3 py-2 text-xs text-[#F2F4F8] focus:border-sky-500 focus:outline-none"
          >
            <option value="all">All devices</option>
            <option value="desktop">Desktop</option>
            <option value="mobile">Mobile</option>
            <option value="tablet">Tablet</option>
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-white/8 bg-[#111827]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-white/8 bg-[#0E1420] text-[#94A3B8]">
              <tr>
                <th className="px-4 py-3 font-medium">Anonymous ID</th>
                <th className="px-4 py-3 font-medium">Device / Browser</th>
                <th className="px-4 py-3 text-right font-medium">Sessions</th>
                <th className="px-4 py-3 text-right font-medium">Starts</th>
                <th className="px-4 py-3 text-right font-medium">Playtime</th>
                <th className="px-4 py-3 text-right font-medium">APK Clicks</th>
                <th className="px-4 py-3 font-medium">Last Seen</th>
                <th className="px-4 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-[#64748B]">
                    {players.length === 0
                      ? 'No anonymous player records yet. Players are registered automatically when they visit the game.'
                      : 'No players match the current search or device filter.'}
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const isRestricted = restrictedMap.has(p.anonId);
                  return (
                    <tr
                      key={p.id}
                      className="transition-colors hover:bg-white/[0.03]"
                    >
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setSelectedId(p.anonId)}
                          className="font-mono font-medium text-sky-400 hover:underline cursor-pointer"
                        >
                          {p.anonId}
                        </button>
                        {isRestricted && (
                          <span className="ml-2 text-[11px] font-medium text-red-400">
                            Restricted
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[#CBD5E1]">
                        {p.deviceType} · {p.browser} · {p.os}
                      </td>
                      <td className="font-mono px-4 py-3 text-right tabular-nums text-[#E2E8F0]">
                        {p.sessionCount}
                      </td>
                      <td className="font-mono px-4 py-3 text-right tabular-nums text-[#E2E8F0]">
                        {p.gameStarts}
                      </td>
                      <td className="font-mono px-4 py-3 text-right tabular-nums text-[#CBD5E1]">
                        {formatDuration(p.totalDurationSec)}
                      </td>
                      <td className="font-mono px-4 py-3 text-right tabular-nums text-[#CBD5E1]">
                        {p.apkClicks}
                      </td>
                      <td className="font-mono px-4 py-3 tabular-nums text-[#94A3B8]">
                        {formatDateTime(p.lastSeenAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onQuickRestrict(p.anonId)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-400 hover:text-amber-300 cursor-pointer whitespace-nowrap"
                        >
                          <Ban className="h-3 w-3" aria-hidden="true" />
                          <span>{isRestricted ? 'Manage' : 'Restrict'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Selected Player Activity Inspector */}
      {selectedPlayer && (
        <div className="rounded-lg border border-sky-500/25 bg-[#111827] p-5">
          <div className="flex items-start justify-between gap-4 border-b border-white/8 pb-4">
            <div>
              <h3 className="font-mono text-sm font-semibold text-[#F2F4F8]">
                Activity History · {selectedPlayer.anonId}
              </h3>
              <p className="mt-1 text-xs text-[#94A3B8]">
                First seen {formatDateTime(selectedPlayer.firstSeenAt)} · Best level {selectedPlayer.lastLevelReached} · {selectedPlayer.deviceType} / {selectedPlayer.browser} / {selectedPlayer.os}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              aria-label="Close player history"
              className="rounded-md p-1.5 text-[#94A3B8] hover:bg-white/8 hover:text-[#F2F4F8] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <h4 className="mb-2 text-xs font-semibold text-[#CBD5E1]">
                Recent Sessions ({playerSessions.length})
              </h4>
              {playerSessions.length === 0 ? (
                <p className="text-xs text-[#64748B]">No sessions found for this player.</p>
              ) : (
                <div className="divide-y divide-white/6 text-xs">
                  {playerSessions.map((s) => (
                    <div key={s.id} className="flex items-center justify-between gap-2 py-2">
                      <span className="text-[#CBD5E1]">
                        {formatDateTime(s.startedAt)} · {s.status}
                      </span>
                      <span className="font-mono tabular-nums text-[#94A3B8]">
                        {formatDuration(s.durationSec)} · {s.gameStarts} runs
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold text-[#CBD5E1]">
                APK Download Clicks ({playerClicks.length})
              </h4>
              {playerClicks.length === 0 ? (
                <p className="text-xs text-[#64748B]">No APK download button clicks recorded.</p>
              ) : (
                <div className="divide-y divide-white/6 text-xs">
                  {playerClicks.map((c) => (
                    <div key={c.id} className="flex items-center justify-between gap-2 py-2">
                      <span className="text-[#CBD5E1]">
                        v{c.apkVersion} · {c.browser}
                      </span>
                      <span className="font-mono tabular-nums text-[#94A3B8]">
                        {formatDateTime(c.clickedAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
