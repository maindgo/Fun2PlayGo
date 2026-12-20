import { ExternalLink, Save, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ApkClick, ApkConfig, ApkVersion } from '../../firebase/types';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatDateTime } from '../utils';

interface ApkManagementTabProps {
  config: ApkConfig;
  versions: ApkVersion[];
  clicks: ApkClick[];
  onSave: (
    next: Omit<ApkConfig, 'updatedAt' | 'updatedBy'>,
    releaseNotes: string,
    addToHistory: boolean,
  ) => Promise<void>;
  onDeleteVersion: (id: string, version: string) => Promise<void>;
}

export function ApkManagementTab({
  config,
  versions,
  clicks,
  onSave,
  onDeleteVersion,
}: ApkManagementTabProps) {
  const [draft, setDraft] = useState(config);
  const [releaseNotes, setReleaseNotes] = useState('');
  const [addToHistory, setAddToHistory] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ApkVersion | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(
        {
          apkUrl: draft.apkUrl,
          latestVersion: draft.latestVersion,
          minSupportedVersion: draft.minSupportedVersion,
          updateMessage: draft.updateMessage,
          updateNotificationEnabled: draft.updateNotificationEnabled,
          mandatoryUpdateNotice: draft.mandatoryUpdateNotice,
        },
        releaseNotes || draft.updateMessage,
        addToHistory,
      );
      setReleaseNotes('');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteVersion(deleteTarget.id, deleteTarget.version);
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-[#F2F4F8]">APK Management</h2>
        <p className="text-xs text-[#94A3B8]">
          Manage release links, update notices, version history, and Download Now button click telemetry. Click counts represent button clicks only — never completed downloads or installations.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-lg border border-white/8 bg-[#111827] p-6"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <label htmlFor="apk-url" className="block text-xs font-medium text-[#CBD5E1]">
              Current Direct APK Download URL (HTTPS .apk)
            </label>
            <input
              id="apk-url"
              type="url"
              required
              value={draft.apkUrl}
              onChange={(e) => setDraft({ ...draft, apkUrl: e.target.value })}
              placeholder="https://github.com/OWNER/REPO/releases/download/v1.0.0/file.apk"
              className="mt-1.5 w-full rounded-md border border-white/12 bg-[#0F172A] px-3 py-2 font-mono text-xs text-[#F2F4F8] focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="apk-latest" className="block text-xs font-medium text-[#CBD5E1]">
              Latest Version
            </label>
            <input
              id="apk-latest"
              type="text"
              required
              value={draft.latestVersion}
              onChange={(e) => setDraft({ ...draft, latestVersion: e.target.value })}
              placeholder="1.0.0"
              className="mt-1.5 w-full rounded-md border border-white/12 bg-[#0F172A] px-3 py-2 font-mono text-xs text-[#F2F4F8] focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="apk-min" className="block text-xs font-medium text-[#CBD5E1]">
              Minimum Supported Version
            </label>
            <input
              id="apk-min"
              type="text"
              required
              value={draft.minSupportedVersion}
              onChange={(e) => setDraft({ ...draft, minSupportedVersion: e.target.value })}
              placeholder="1.0.0"
              className="mt-1.5 w-full rounded-md border border-white/12 bg-[#0F172A] px-3 py-2 font-mono text-xs text-[#F2F4F8] focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="apk-msg" className="block text-xs font-medium text-[#CBD5E1]">
              Update Notification Message
            </label>
            <textarea
              id="apk-msg"
              rows={2}
              maxLength={500}
              value={draft.updateMessage}
              onChange={(e) => setDraft({ ...draft, updateMessage: e.target.value })}
              className="mt-1.5 w-full rounded-md border border-white/12 bg-[#0F172A] px-3 py-2 text-sm text-[#F2F4F8] focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="apk-notes" className="block text-xs font-medium text-[#CBD5E1]">
              Release Notes (saved to version history)
            </label>
            <textarea
              id="apk-notes"
              rows={2}
              maxLength={1000}
              value={releaseNotes}
              onChange={(e) => setReleaseNotes(e.target.value)}
              placeholder="Optional summary of changes for this release..."
              className="mt-1.5 w-full rounded-md border border-white/12 bg-[#0F172A] px-3 py-2 text-sm text-[#F2F4F8] placeholder:text-[#64748B] focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <label className="flex items-center justify-between gap-3 rounded-md border border-white/8 bg-[#0E1420] p-3 text-xs cursor-pointer">
            <span className="text-[#E2E8F0]">Enable update notice</span>
            <input
              type="checkbox"
              checked={draft.updateNotificationEnabled}
              onChange={(e) =>
                setDraft({ ...draft, updateNotificationEnabled: e.target.checked })
              }
              className="h-4 w-4 accent-sky-500"
            />
          </label>
          <label className="flex items-center justify-between gap-3 rounded-md border border-white/8 bg-[#0E1420] p-3 text-xs cursor-pointer">
            <span className="text-[#E2E8F0]">Mandatory update notice</span>
            <input
              type="checkbox"
              checked={draft.mandatoryUpdateNotice}
              onChange={(e) =>
                setDraft({ ...draft, mandatoryUpdateNotice: e.target.checked })
              }
              className="h-4 w-4 accent-amber-500"
            />
          </label>
          <label className="flex items-center justify-between gap-3 rounded-md border border-white/8 bg-[#0E1420] p-3 text-xs cursor-pointer">
            <span className="text-[#E2E8F0]">Log in version history</span>
            <input
              type="checkbox"
              checked={addToHistory}
              onChange={(e) => setAddToHistory(e.target.checked)}
              className="h-4 w-4 accent-sky-500"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-4">
          <p className="text-xs text-[#64748B]">
            Total recorded button clicks: <strong className="font-mono text-[#E2E8F0]">{clicks.length}</strong>
            {' · '}Last updated: {formatDateTime(config.updatedAt)}
          </p>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{saving ? 'Saving...' : 'Save APK Settings'}</span>
          </button>
        </div>
      </form>

      {/* Version History */}
      <div className="overflow-hidden rounded-lg border border-white/8 bg-[#111827]">
        <div className="border-b border-white/8 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#F2F4F8]">Version History</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="bg-[#0E1420] text-[#94A3B8]">
              <tr>
                <th className="px-4 py-3 font-medium">Version</th>
                <th className="px-4 py-3 font-medium">Min Supported</th>
                <th className="px-4 py-3 font-medium">Release Notes</th>
                <th className="px-4 py-3 font-medium">Added</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {versions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[#64748B]">
                    No version history entries yet. Save APK settings with "Log in version history" checked.
                  </td>
                </tr>
              ) : (
                versions.map((v) => (
                  <tr key={v.id} className="hover:bg-white/[0.03]">
                    <td className="font-mono px-4 py-3 font-medium text-[#F2F4F8]">
                      v{v.version}
                      {v.mandatoryNotice && (
                        <span className="ml-2 text-[11px] font-sans text-amber-400">Mandatory</span>
                      )}
                    </td>
                    <td className="font-mono px-4 py-3 text-[#94A3B8]">v{v.minSupportedVersion}</td>
                    <td className="max-w-xs truncate px-4 py-3 text-[#CBD5E1]">{v.releaseNotes || '—'}</td>
                    <td className="font-mono px-4 py-3 tabular-nums text-[#94A3B8]">
                      {formatDateTime(v.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-3">
                        <a
                          href={v.apkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                        >
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          <span>URL</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(v)}
                          aria-label={`Delete version ${v.version}`}
                          className="text-red-400 hover:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Button Clicks */}
      <div className="overflow-hidden rounded-lg border border-white/8 bg-[#111827]">
        <div className="border-b border-white/8 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#F2F4F8]">Recent APK Download Button Clicks</h3>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Tracks clicks on the website Download Now button only (completed downloads/installs cannot be verified by web browsers).
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead className="bg-[#0E1420] text-[#94A3B8]">
              <tr>
                <th className="px-4 py-3 font-medium">Anonymous ID</th>
                <th className="px-4 py-3 font-medium">Version</th>
                <th className="px-4 py-3 font-medium">Device / Browser</th>
                <th className="px-4 py-3 font-medium">Clicked At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {clicks.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-[#64748B]">
                    No Download Now button clicks recorded yet.
                  </td>
                </tr>
              ) : (
                clicks.slice(0, 25).map((c) => (
                  <tr key={c.id} className="hover:bg-white/[0.03]">
                    <td className="font-mono px-4 py-2.5 text-sky-400">{c.anonId}</td>
                    <td className="font-mono px-4 py-2.5 text-[#CBD5E1]">v{c.apkVersion}</td>
                    <td className="px-4 py-2.5 text-[#CBD5E1]">{c.deviceType} · {c.browser}</td>
                    <td className="font-mono px-4 py-2.5 tabular-nums text-[#94A3B8]">
                      {formatDateTime(c.clickedAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Version History Entry"
        description={`Remove version v${deleteTarget?.version ?? ''} from the APK release history log? This does not delete the file on GitHub.`}
        confirmLabel="Delete Entry"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
