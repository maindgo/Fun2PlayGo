import { Ban, CheckCircle2, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { AnonymousPlayer, PlayerRestriction } from '../../firebase/types';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatDateTime } from '../utils';

interface RestrictionsTabProps {
  players: AnonymousPlayer[];
  restrictions: PlayerRestriction[];
  initialAnonId?: string;
  onRestrict: (anonId: string, reason: string) => Promise<void>;
  onLift: (anonId: string) => Promise<void>;
}

export function RestrictionsTab({
  players,
  restrictions,
  initialAnonId = '',
  onRestrict,
  onLift,
}: RestrictionsTabProps) {
  const [anonId, setAnonId] = useState(initialAnonId);
  const [reason, setReason] = useState('');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [liftTarget, setLiftTarget] = useState<PlayerRestriction | null>(null);
  const [lifting, setLifting] = useState(false);

  useEffect(() => {
    if (initialAnonId) setAnonId(initialAnonId);
  }, [initialAnonId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return restrictions;
    return restrictions.filter(
      (r) =>
        r.anonId.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q),
    );
  }, [restrictions, search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onRestrict(anonId, reason);
      setAnonId('');
      setReason('');
    } finally {
      setSaving(false);
    }
  };

  const confirmLift = async () => {
    if (!liftTarget) return;
    setLifting(true);
    try {
      await onLift(liftTarget.anonId);
    } finally {
      setLifting(false);
      setLiftTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-[#F2F4F8]">Player Restrictions</h2>
        <p className="text-xs text-[#94A3B8]">
          Restrictions are stored in a dedicated admin-only Firestore collection so players cannot clear their own status. Note: anonymous browser IDs cannot stop users who wipe local storage or switch browsers.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-lg border border-white/8 bg-[#111827] p-6"
      >
        <h3 className="text-sm font-semibold text-[#F2F4F8]">Restrict Anonymous Session</h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="res-id" className="block text-xs font-medium text-[#CBD5E1]">
              Anonymous Player ID
            </label>
            <input
              id="res-id"
              list="known-anon-ids"
              type="text"
              required
              value={anonId}
              onChange={(e) => setAnonId(e.target.value)}
              placeholder="p_1a2b3c4d5e6f7890"
              className="mt-1.5 w-full rounded-md border border-white/12 bg-[#0F172A] px-3 py-2 font-mono text-xs text-[#F2F4F8] focus:border-sky-500 focus:outline-none"
            />
            <datalist id="known-anon-ids">
              {players.slice(0, 50).map((p) => (
                <option key={p.id} value={p.anonId} />
              ))}
            </datalist>
          </div>
          <div>
            <label htmlFor="res-reason" className="block text-xs font-medium text-[#CBD5E1]">
              Reason (recorded in audit trail)
            </label>
            <input
              id="res-reason"
              type="text"
              required
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Abusive spam or automated request flooding"
              className="mt-1.5 w-full rounded-md border border-white/12 bg-[#0F172A] px-3 py-2 text-xs text-[#F2F4F8] focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-md bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50 cursor-pointer"
          >
            <Ban className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{saving ? 'Applying...' : 'Apply Restriction'}</span>
          </button>
        </div>
      </form>

      <div className="overflow-hidden rounded-lg border border-white/8 bg-[#111827]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#F2F4F8]">
            Restriction Records ({filtered.length})
          </h3>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID or reason..."
              className="w-56 rounded-md border border-white/12 bg-[#0F172A] py-1.5 pl-9 pr-3 text-xs text-[#F2F4F8] placeholder:text-[#64748B] focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="bg-[#0E1420] text-[#94A3B8]">
              <tr>
                <th className="px-4 py-3 font-medium">Anonymous ID</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Reason</th>
                <th className="px-4 py-3 font-medium">Updated</th>
                <th className="px-4 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[#64748B]">
                    No restrictions recorded.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-white/[0.03]">
                    <td className="font-mono px-4 py-3 text-[#E2E8F0]">{r.anonId}</td>
                    <td className="px-4 py-3">
                      <span className={r.active ? 'font-medium text-red-400' : 'text-emerald-400'}>
                        {r.active ? 'Active' : 'Removed'}
                      </span>
                    </td>
                    <td className="max-w-xs px-4 py-3 text-[#CBD5E1]">{r.reason}</td>
                    <td className="font-mono px-4 py-3 tabular-nums text-[#94A3B8]">
                      {formatDateTime(r.updatedAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {r.active ? (
                        <button
                          type="button"
                          onClick={() => setLiftTarget(r)}
                          className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      ) : (
                        <span className="text-[#64748B]">
                          Lifted {formatDateTime(r.removedAt)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={liftTarget !== null}
        title="Remove Player Restriction"
        description={`Allow anonymous session ${liftTarget?.anonId ?? ''} to access Fun2PlayGo again? This action is recorded in the admin audit log.`}
        confirmLabel="Remove Restriction"
        danger={false}
        busy={lifting}
        onConfirm={() => void confirmLift()}
        onCancel={() => setLiftTarget(null)}
      />
    </div>
  );
}
