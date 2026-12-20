import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { AdminLog, AdminLogCategory } from '../../firebase/types';
import { formatDateTime } from '../utils';

interface LogsTabProps {
  logs: AdminLog[];
}

export function LogsTab({ logs }: LogsTabProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | AdminLogCategory>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (category !== 'all' && l.category !== category) return false;
      if (!q) return true;
      return (
        l.summary.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q) ||
        l.actorEmail.toLowerCase().includes(q)
      );
    });
  }, [logs, search, category]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#F2F4F8]">Admin Activity Logs</h2>
          <p className="text-xs text-[#94A3B8]">
            Immutable audit trail enforced by Firestore Security Rules (cannot be edited or deleted).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search action or details..."
              className="w-56 rounded-md border border-white/12 bg-[#0F172A] py-2 pl-9 pr-3 text-xs text-[#F2F4F8] placeholder:text-[#64748B] focus:border-sky-500 focus:outline-none"
            />
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as 'all' | AdminLogCategory)}
            aria-label="Filter log category"
            className="rounded-md border border-white/12 bg-[#0F172A] px-3 py-2 text-xs text-[#F2F4F8] focus:border-sky-500 focus:outline-none"
          >
            <option value="all">All categories</option>
            <option value="auth">Auth</option>
            <option value="game">Game</option>
            <option value="apk">APK</option>
            <option value="announcement">Announcement</option>
            <option value="restriction">Restriction</option>
            <option value="export">Export</option>
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-white/8 bg-[#111827]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="bg-[#0E1420] text-[#94A3B8]">
              <tr>
                <th className="px-4 py-3 font-medium">Timestamp</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Summary</th>
                <th className="px-4 py-3 font-medium">Details</th>
                <th className="px-4 py-3 font-medium">Actor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-[#64748B]">
                    No audit log entries match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((l) => (
                  <tr key={l.id} className="hover:bg-white/[0.03]">
                    <td className="font-mono whitespace-nowrap px-4 py-3 tabular-nums text-[#94A3B8]">
                      {formatDateTime(l.timestamp)}
                    </td>
                    <td className="px-4 py-3 capitalize text-sky-400">{l.category}</td>
                    <td className="px-4 py-3 font-medium text-[#E2E8F0]">{l.summary}</td>
                    <td className="max-w-xs px-4 py-3 text-[#94A3B8]">{l.details || '—'}</td>
                    <td className="font-mono px-4 py-3 text-[#64748B]">{l.actorEmail}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
