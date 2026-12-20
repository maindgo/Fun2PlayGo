import { Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { GameConfig } from '../../firebase/types';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatDateTime } from '../utils';

interface GameManagementTabProps {
  config: GameConfig;
  onSave: (next: Omit<GameConfig, 'updatedAt' | 'updatedBy'>) => Promise<void>;
}

export function GameManagementTab({ config, onSave }: GameManagementTabProps) {
  const [draft, setDraft] = useState(config);
  const [saving, setSaving] = useState(false);
  const [confirmMaintenance, setConfirmMaintenance] = useState(false);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const executeSave = async () => {
    setSaving(true);
    try {
      await onSave({
        gameEnabled: draft.gameEnabled,
        maintenanceMode: draft.maintenanceMode,
        maintenanceMessage: draft.maintenanceMessage,
        globalAnnouncement: draft.globalAnnouncement,
        upcomingUpdateMessage: draft.upcomingUpdateMessage,
        showBannerNotification: draft.showBannerNotification,
        showPopupNotification: draft.showPopupNotification,
      });
    } finally {
      setSaving(false);
      setConfirmMaintenance(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const turningMaintenanceOn =
      (!config.maintenanceMode && draft.maintenanceMode) ||
      (config.gameEnabled && !draft.gameEnabled);
    if (turningMaintenanceOn) {
      setConfirmMaintenance(true);
      return;
    }
    void executeSave();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-[#F2F4F8]">Game Management</h2>
        <p className="text-xs text-[#94A3B8]">
          Remote controls applied live to players via Firestore without changing the game code or requiring a new APK.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-lg border border-white/8 bg-[#111827] p-6"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="flex items-start justify-between gap-4 rounded-md border border-white/8 bg-[#0E1420] p-4 cursor-pointer">
            <div>
              <span className="block text-sm font-medium text-[#F2F4F8]">Game Availability</span>
              <span className="mt-0.5 block text-xs text-[#94A3B8]">
                Turn off to temporarily pause access to the game for all players.
              </span>
            </div>
            <input
              type="checkbox"
              checked={draft.gameEnabled}
              onChange={(e) => setDraft({ ...draft, gameEnabled: e.target.checked })}
              className="mt-1 h-4 w-4 accent-sky-500"
            />
          </label>

          <label className="flex items-start justify-between gap-4 rounded-md border border-white/8 bg-[#0E1420] p-4 cursor-pointer">
            <div>
              <span className="block text-sm font-medium text-[#F2F4F8]">Maintenance Mode</span>
              <span className="mt-0.5 block text-xs text-[#94A3B8]">
                Displays your maintenance notice instead of the game screen.
              </span>
            </div>
            <input
              type="checkbox"
              checked={draft.maintenanceMode}
              onChange={(e) => setDraft({ ...draft, maintenanceMode: e.target.checked })}
              className="mt-1 h-4 w-4 accent-amber-500"
            />
          </label>

          <label className="flex items-start justify-between gap-4 rounded-md border border-white/8 bg-[#0E1420] p-4 cursor-pointer">
            <div>
              <span className="block text-sm font-medium text-[#F2F4F8]">Show Banner Notification</span>
              <span className="mt-0.5 block text-xs text-[#94A3B8]">
                Display the global announcement as a slim dismissible bar.
              </span>
            </div>
            <input
              type="checkbox"
              checked={draft.showBannerNotification}
              onChange={(e) => setDraft({ ...draft, showBannerNotification: e.target.checked })}
              className="mt-1 h-4 w-4 accent-sky-500"
            />
          </label>

          <label className="flex items-start justify-between gap-4 rounded-md border border-white/8 bg-[#0E1420] p-4 cursor-pointer">
            <div>
              <span className="block text-sm font-medium text-[#F2F4F8]">Show Popup Notification</span>
              <span className="mt-0.5 block text-xs text-[#94A3B8]">
                Display active announcement/update notices as a dismissible dialog.
              </span>
            </div>
            <input
              type="checkbox"
              checked={draft.showPopupNotification}
              onChange={(e) => setDraft({ ...draft, showPopupNotification: e.target.checked })}
              className="mt-1 h-4 w-4 accent-sky-500"
            />
          </label>
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="maint-msg" className="block text-xs font-medium text-[#CBD5E1]">
              Maintenance Message
            </label>
            <textarea
              id="maint-msg"
              rows={2}
              maxLength={500}
              value={draft.maintenanceMessage}
              onChange={(e) => setDraft({ ...draft, maintenanceMessage: e.target.value })}
              className="mt-1.5 w-full rounded-md border border-white/12 bg-[#0F172A] px-3 py-2 text-sm text-[#F2F4F8] focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="global-ann" className="block text-xs font-medium text-[#CBD5E1]">
              Global Announcement
            </label>
            <textarea
              id="global-ann"
              rows={2}
              maxLength={500}
              value={draft.globalAnnouncement}
              onChange={(e) => setDraft({ ...draft, globalAnnouncement: e.target.value })}
              placeholder="Optional announcement displayed to all players..."
              className="mt-1.5 w-full rounded-md border border-white/12 bg-[#0F172A] px-3 py-2 text-sm text-[#F2F4F8] placeholder:text-[#64748B] focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="upcoming-msg" className="block text-xs font-medium text-[#CBD5E1]">
              Upcoming Update Announcement
            </label>
            <textarea
              id="upcoming-msg"
              rows={2}
              maxLength={500}
              value={draft.upcomingUpdateMessage}
              onChange={(e) => setDraft({ ...draft, upcomingUpdateMessage: e.target.value })}
              placeholder="Share details about the next upcoming Fun2PlayGo release..."
              className="mt-1.5 w-full rounded-md border border-white/12 bg-[#0F172A] px-3 py-2 text-sm text-[#F2F4F8] placeholder:text-[#64748B] focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-4">
          <p className="text-xs text-[#64748B]">
            Last updated: {formatDateTime(config.updatedAt)}
            {config.updatedBy ? ` · ${config.updatedBy}` : ''}
          </p>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{saving ? 'Saving...' : 'Save Remote Settings'}</span>
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmMaintenance}
        title="Confirm Player Access Change"
        description="You are enabling maintenance mode or disabling game availability. Players currently visiting the website will immediately see the maintenance screen instead of the game."
        confirmLabel="Apply Settings"
        danger={false}
        busy={saving}
        onConfirm={() => void executeSave()}
        onCancel={() => setConfirmMaintenance(false)}
      />
    </div>
  );
}
