import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type {
  Announcement,
  AnnouncementStatus,
  AnnouncementType,
} from '../../firebase/types';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatDateTime, toMillis } from '../utils';

interface AnnouncementsTabProps {
  announcements: Announcement[];
  onCreate: (input: {
    title: string;
    message: string;
    type: AnnouncementType;
    status: AnnouncementStatus;
    showPopup: boolean;
    scheduledAt?: Date | null;
    expiresAt?: Date | null;
  }) => Promise<void>;
  onUpdate: (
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
  ) => Promise<void>;
  onDelete: (id: string, title: string) => Promise<void>;
}

function toDatetimeLocal(ms: number | null): string {
  if (!ms) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AnnouncementsTab({
  announcements,
  onCreate,
  onUpdate,
  onDelete,
}: AnnouncementsTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState<AnnouncementType>('info');
  const [status, setStatus] = useState<AnnouncementStatus>('published');
  const [showPopup, setShowPopup] = useState(false);
  const [scheduledStr, setScheduledStr] = useState('');
  const [expiresStr, setExpiresStr] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Announcement | null>(null);
  const [deleting, setDeleting] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setMessage('');
    setType('info');
    setStatus('published');
    setShowPopup(false);
    setScheduledStr('');
    setExpiresStr('');
  };

  const handleEdit = (a: Announcement) => {
    setEditingId(a.id);
    setTitle(a.title);
    setMessage(a.message);
    setType(a.type);
    setStatus(a.status);
    setShowPopup(a.showPopup);
    setScheduledStr(toDatetimeLocal(toMillis(a.scheduledAt)));
    setExpiresStr(toDatetimeLocal(toMillis(a.expiresAt)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title,
        message,
        type,
        status,
        showPopup,
        scheduledAt: scheduledStr ? new Date(scheduledStr) : null,
        expiresAt: expiresStr ? new Date(expiresStr) : null,
      };
      if (editingId) {
        await onUpdate(editingId, payload);
      } else {
        await onCreate(payload);
      }
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDelete(deleteTarget.id, deleteTarget.title);
      if (editingId === deleteTarget.id) resetForm();
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-[#F2F4F8]">Announcement Center</h2>
        <p className="text-xs text-[#94A3B8]">
          Publish, edit, schedule, expire, and control popup visibility for player announcements.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-lg border border-white/8 bg-[#111827] p-6"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#F2F4F8]">
            {editingId ? 'Edit Announcement' : 'New Announcement'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-[#94A3B8] hover:text-[#F2F4F8] cursor-pointer"
            >
              Cancel edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <label htmlFor="ann-title" className="block text-xs font-medium text-[#CBD5E1]">
              Title
            </label>
            <input
              id="ann-title"
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Weekend Tournament Live"
              className="mt-1.5 w-full rounded-md border border-white/12 bg-[#0F172A] px-3 py-2 text-sm text-[#F2F4F8] focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="ann-msg" className="block text-xs font-medium text-[#CBD5E1]">
              Message
            </label>
            <textarea
              id="ann-msg"
              required
              rows={3}
              maxLength={1000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Share event news, patch highlights, or notices..."
              className="mt-1.5 w-full rounded-md border border-white/12 bg-[#0F172A] px-3 py-2 text-sm text-[#F2F4F8] focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="ann-type" className="block text-xs font-medium text-[#CBD5E1]">
              Type
            </label>
            <select
              id="ann-type"
              value={type}
              onChange={(e) => setType(e.target.value as AnnouncementType)}
              className="mt-1.5 w-full rounded-md border border-white/12 bg-[#0F172A] px-3 py-2 text-xs text-[#F2F4F8] focus:border-sky-500 focus:outline-none"
            >
              <option value="info">Info</option>
              <option value="update">Update</option>
              <option value="event">Event</option>
              <option value="warning">Warning</option>
            </select>
          </div>

          <div>
            <label htmlFor="ann-status" className="block text-xs font-medium text-[#CBD5E1]">
              Status
            </label>
            <select
              id="ann-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as AnnouncementStatus)}
              className="mt-1.5 w-full rounded-md border border-white/12 bg-[#0F172A] px-3 py-2 text-xs text-[#F2F4F8] focus:border-sky-500 focus:outline-none"
            >
              <option value="published">Published</option>
              <option value="scheduled">Scheduled</option>
              <option value="draft">Draft</option>
            </select>
          </div>

          <div>
            <label htmlFor="ann-sched" className="block text-xs font-medium text-[#CBD5E1]">
              Schedule Start (optional)
            </label>
            <input
              id="ann-sched"
              type="datetime-local"
              value={scheduledStr}
              onChange={(e) => setScheduledStr(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-white/12 bg-[#0F172A] px-3 py-2 text-xs text-[#F2F4F8] focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="ann-exp" className="block text-xs font-medium text-[#CBD5E1]">
              Expiry Time (optional)
            </label>
            <input
              id="ann-exp"
              type="datetime-local"
              value={expiresStr}
              onChange={(e) => setExpiresStr(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-white/12 bg-[#0F172A] px-3 py-2 text-xs text-[#F2F4F8] focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-xs text-[#CBD5E1] cursor-pointer">
          <input
            type="checkbox"
            checked={showPopup}
            onChange={(e) => setShowPopup(e.target.checked)}
            className="h-4 w-4 accent-sky-500"
          />
          <span>Display as popup notification to players (when published and within schedule window)</span>
        </label>

        <div className="flex justify-end border-t border-white/8 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{saving ? 'Saving...' : editingId ? 'Save Changes' : 'Publish / Save'}</span>
          </button>
        </div>
      </form>

      {/* Announcements List */}
      <div className="rounded-lg border border-white/8 bg-[#111827]">
        <div className="border-b border-white/8 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#F2F4F8]">
            All Announcements ({announcements.length})
          </h3>
        </div>
        {announcements.length === 0 ? (
          <p className="px-5 py-8 text-center text-xs text-[#64748B]">
            No announcements yet. Create your first player notice above.
          </p>
        ) : (
          <div className="divide-y divide-white/6">
            {announcements.map((a) => (
              <div key={a.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[#F2F4F8]">{a.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">{a.message}</p>
                  <p className="mt-2 text-[11px] text-[#64748B]">
                    {a.status} · {a.type} · popup {a.showPopup ? 'on' : 'off'}
                    {a.scheduledAt ? ` · starts ${formatDateTime(a.scheduledAt)}` : ''}
                    {a.expiresAt ? ` · expires ${formatDateTime(a.expiresAt)}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleEdit(a)}
                    className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300 cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(a)}
                    className="inline-flex items-center gap-1 text-xs text-red-400 hover:text-red-300 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Announcement"
        description={`Permanently delete "${deleteTarget?.title ?? ''}"? Players will no longer see it.`}
        confirmLabel="Delete"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
