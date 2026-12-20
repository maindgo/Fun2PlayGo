import { FileDown, FileSpreadsheet } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ApkClick, GameSession } from '../../firebase/types';
import {
  buildPeriodReport,
  exportCsvReport,
  exportPdfReport,
  formatDateTime,
  formatDuration,
} from '../utils';

type ReportKind = 'daily' | 'weekly' | 'monthly' | 'sessions' | 'apkClicks';

interface ReportsTabProps {
  sessions: GameSession[];
  apkClicks: ApkClick[];
  onLogExport: (reportType: string, format: 'CSV' | 'PDF', rowCount: number) => Promise<void>;
}

const REPORT_TABS: { key: ReportKind; label: string }[] = [
  { key: 'daily', label: 'Daily Activity' },
  { key: 'weekly', label: 'Weekly Activity' },
  { key: 'monthly', label: 'Monthly Activity' },
  { key: 'sessions', label: 'Game Sessions' },
  { key: 'apkClicks', label: 'APK Clicks' },
];

export function ReportsTab({ sessions, apkClicks, onLogExport }: ReportsTabProps) {
  const [kind, setKind] = useState<ReportKind>('daily');

  const report = useMemo(() => {
    if (kind === 'daily' || kind === 'weekly' || kind === 'monthly') {
      const rows = buildPeriodReport(sessions, apkClicks, kind);
      return {
        title: `${kind[0].toUpperCase()}${kind.slice(1)} Activity Report`,
        headers: ['Period', 'Unique Players', 'Sessions', 'Game Starts', 'Avg Duration', 'APK Button Clicks'],
        rows: rows.map((r) => [
          r.period,
          r.uniquePlayers,
          r.sessions,
          r.gameStarts,
          formatDuration(r.avgDurationSec),
          r.apkClicks,
        ]),
      };
    }
    if (kind === 'sessions') {
      return {
        title: 'Game Sessions Report',
        headers: ['Session ID', 'Anonymous ID', 'Started', 'Duration', 'Status', 'Starts', 'Level', 'Device'],
        rows: sessions.map((s) => [
          s.id,
          s.anonId,
          formatDateTime(s.startedAt),
          formatDuration(s.durationSec),
          s.status,
          s.gameStarts,
          s.levelReached,
          `${s.deviceType} / ${s.browser}`,
        ]),
      };
    }
    return {
      title: 'APK Button Clicks Report',
      headers: ['Click ID', 'Anonymous ID', 'Version', 'Device', 'Browser', 'Clicked At'],
      rows: apkClicks.map((c) => [
        c.id,
        c.anonId,
        `v${c.apkVersion}`,
        c.deviceType,
        c.browser,
        formatDateTime(c.clickedAt),
      ]),
    };
  }, [kind, sessions, apkClicks]);

  const handleCsv = async () => {
    const slug = `fun2playgo-${kind}-report-${new Date().toISOString().slice(0, 10)}`;
    exportCsvReport(slug, report.headers, report.rows);
    await onLogExport(report.title, 'CSV', report.rows.length);
  };

  const handlePdf = async () => {
    const slug = `fun2playgo-${kind}-report-${new Date().toISOString().slice(0, 10)}`;
    exportPdfReport(
      slug,
      report.title,
      `${report.rows.length} rows exported from live Firestore analytics`,
      report.headers,
      report.rows,
    );
    await onLogExport(report.title, 'PDF', report.rows.length);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#F2F4F8]">Reports &amp; Exports</h2>
          <p className="text-xs text-[#94A3B8]">
            Export live Firestore data directly to CSV or PDF. Every export is logged in the audit trail.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={report.rows.length === 0}
            onClick={() => void handleCsv()}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-[#111827] px-3.5 py-2 text-xs font-medium text-[#E2E8F0] hover:bg-white/8 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            disabled={report.rows.length === 0}
            onClick={() => void handlePdf()}
            className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1 rounded-lg border border-white/10 bg-[#111827] p-1 w-fit">
        {REPORT_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setKind(t.key)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              kind === t.key ? 'bg-sky-600 text-white' : 'text-[#94A3B8] hover:text-[#F2F4F8]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-lg border border-white/8 bg-[#111827]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="bg-[#0E1420] text-[#94A3B8]">
              <tr>
                {report.headers.map((h) => (
                  <th key={h} className="px-4 py-3 font-medium whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {report.rows.length === 0 ? (
                <tr>
                  <td colSpan={report.headers.length} className="px-4 py-10 text-center text-[#64748B]">
                    No data available for this report yet.
                  </td>
                </tr>
              ) : (
                report.rows.slice(0, 100).map((row, idx) => (
                  <tr key={idx} className="hover:bg-white/[0.03]">
                    {row.map((cell, ci) => (
                      <td
                        key={ci}
                        className={`px-4 py-2.5 text-[#CBD5E1] ${
                          typeof cell === 'number' || ci === 0 ? 'font-mono tabular-nums' : ''
                        }`}
                      >
                        {cell}
                      </td>
                    ))}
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
