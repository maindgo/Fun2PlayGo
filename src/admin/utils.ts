import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Timestamp } from 'firebase/firestore';
import type {
  AnonymousPlayer,
  ApkClick,
  DateRangeKey,
  GameSession,
} from '../firebase/types';

export function toMillis(ts?: Timestamp | null): number | null {
  if (!ts) return null;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  return null;
}

export function formatDateTime(ts?: Timestamp | null): string {
  const ms = toMillis(ts);
  if (!ms) return '—';
  return new Date(ms).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0s';
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  if (mins < 60) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs}h ${remMins}m`;
}

export function getRangeStartMs(range: DateRangeKey): number | null {
  if (range === 'all') return null;
  const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
  return Date.now() - days * 86_400_000;
}

export function isWithinRange(ts: Timestamp | null | undefined, range: DateRangeKey): boolean {
  const start = getRangeStartMs(range);
  if (start === null) return true;
  const ms = toMillis(ts);
  return ms !== null && ms >= start;
}

export function getIsoWeekKey(dateKey: string): string {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateKey;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export interface DashboardMetrics {
  totalPlayers: number;
  activeNow: number;
  totalSessions: number;
  totalGameStarts: number;
  dailyPlayers: number;
  weeklyPlayers: number;
  monthlyPlayers: number;
  avgSessionDurationSec: number;
  returningPlayers: number;
  apkButtonClicks: number;
}

export function computeMetrics(
  players: AnonymousPlayer[],
  sessions: GameSession[],
  apkClicks: ApkClick[],
  range: DateRangeKey,
): DashboardMetrics {
  const now = Date.now();
  const fiveMinAgo = now - 5 * 60_000;
  const dayAgo = now - 86_400_000;
  const weekAgo = now - 7 * 86_400_000;
  const monthAgo = now - 30 * 86_400_000;

  const filteredSessions = sessions.filter((s) => isWithinRange(s.startedAt, range));
  const filteredClicks = apkClicks.filter((c) => isWithinRange(c.clickedAt, range));
  const filteredPlayers = players.filter((p) => isWithinRange(p.lastSeenAt, range));

  const activeSet = new Set<string>();
  const dauSet = new Set<string>();
  const wauSet = new Set<string>();
  const mauSet = new Set<string>();

  for (const s of sessions) {
    const hb = toMillis(s.lastHeartbeatAt) ?? toMillis(s.startedAt);
    if (!hb) continue;
    if (s.status === 'active' && hb >= fiveMinAgo) activeSet.add(s.anonId);
    if (hb >= dayAgo) dauSet.add(s.anonId);
    if (hb >= weekAgo) wauSet.add(s.anonId);
    if (hb >= monthAgo) mauSet.add(s.anonId);
  }

  const totalDuration = filteredSessions.reduce((acc, s) => acc + (s.durationSec || 0), 0);
  const avgSessionDurationSec =
    filteredSessions.length > 0 ? Math.round(totalDuration / filteredSessions.length) : 0;

  const returningPlayers = filteredPlayers.filter((p) => (p.sessionCount || 0) >= 2).length;
  const totalGameStarts = filteredSessions.reduce((acc, s) => acc + (s.gameStarts || 0), 0);

  return {
    totalPlayers: range === 'all' ? players.length : filteredPlayers.length,
    activeNow: activeSet.size,
    totalSessions: filteredSessions.length,
    totalGameStarts,
    dailyPlayers: dauSet.size,
    weeklyPlayers: wauSet.size,
    monthlyPlayers: mauSet.size,
    avgSessionDurationSec,
    returningPlayers,
    apkButtonClicks: filteredClicks.length,
  };
}

export interface DailySeriesRow {
  date: string;
  players: number;
  sessions: number;
  gameStarts: number;
  apkClicks: number;
}

export function buildDailySeries(
  sessions: GameSession[],
  apkClicks: ApkClick[],
  range: DateRangeKey,
): DailySeriesRow[] {
  const buckets = new Map<
    string,
    { players: Set<string>; sessions: number; gameStarts: number; apkClicks: number }
  >();

  const ensure = (key: string) => {
    let b = buckets.get(key);
    if (!b) {
      b = { players: new Set(), sessions: 0, gameStarts: 0, apkClicks: 0 };
      buckets.set(key, b);
    }
    return b;
  };

  for (const s of sessions) {
    if (!isWithinRange(s.startedAt, range)) continue;
    const key = s.dateKey || (toMillis(s.startedAt) ? new Date(toMillis(s.startedAt)!).toISOString().slice(0, 10) : '');
    if (!key) continue;
    const b = ensure(key);
    b.players.add(s.anonId);
    b.sessions += 1;
    b.gameStarts += s.gameStarts || 0;
  }

  for (const c of apkClicks) {
    if (!isWithinRange(c.clickedAt, range)) continue;
    const key = c.dateKey || (toMillis(c.clickedAt) ? new Date(toMillis(c.clickedAt)!).toISOString().slice(0, 10) : '');
    if (!key) continue;
    ensure(key).apkClicks += 1;
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({
      date: date.slice(5),
      players: v.players.size,
      sessions: v.sessions,
      gameStarts: v.gameStarts,
      apkClicks: v.apkClicks,
    }));
}

export function buildPeriodReport(
  sessions: GameSession[],
  apkClicks: ApkClick[],
  mode: 'daily' | 'weekly' | 'monthly',
): { period: string; uniquePlayers: number; sessions: number; gameStarts: number; avgDurationSec: number; apkClicks: number }[] {
  const map = new Map<
    string,
    { players: Set<string>; sessions: number; gameStarts: number; totalDur: number; apkClicks: number }
  >();
  const keyOf = (dateKey: string) => {
    if (mode === 'weekly') return getIsoWeekKey(dateKey);
    if (mode === 'monthly') return dateKey.slice(0, 7);
    return dateKey;
  };
  const ensure = (k: string) => {
    let v = map.get(k);
    if (!v) {
      v = { players: new Set(), sessions: 0, gameStarts: 0, totalDur: 0, apkClicks: 0 };
      map.set(k, v);
    }
    return v;
  };

  for (const s of sessions) {
    if (!s.dateKey) continue;
    const b = ensure(keyOf(s.dateKey));
    b.players.add(s.anonId);
    b.sessions += 1;
    b.gameStarts += s.gameStarts || 0;
    b.totalDur += s.durationSec || 0;
  }
  for (const c of apkClicks) {
    if (!c.dateKey) continue;
    ensure(keyOf(c.dateKey)).apkClicks += 1;
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([period, v]) => ({
      period,
      uniquePlayers: v.players.size,
      sessions: v.sessions,
      gameStarts: v.gameStarts,
      avgDurationSec: v.sessions > 0 ? Math.round(v.totalDur / v.sessions) : 0,
      apkClicks: v.apkClicks,
    }));
}

function escapeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  // Neutralize spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportCsvReport(
  filename: string,
  headers: string[],
  rows: (string | number)[][],
): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function exportPdfReport(
  filename: string,
  title: string,
  subtitle: string,
  headers: string[],
  rows: (string | number)[][],
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFillColor(11, 15, 23);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 64, 'F');
  doc.setTextColor(242, 244, 248);
  doc.setFontSize(16);
  doc.text(`Fun2PlayGo · ${title}`, 32, 32);
  doc.setFontSize(9);
  doc.setTextColor(155, 165, 183);
  doc.text(`${subtitle} · Generated ${new Date().toLocaleString()}`, 32, 48);

  autoTable(doc, {
    startY: 80,
    head: [headers],
    body: rows.map((r) => r.map(String)),
    styles: {
      fontSize: 8.5,
      cellPadding: 6,
      textColor: [24, 32, 48],
    },
    headStyles: {
      fillColor: [17, 24, 39],
      textColor: [242, 244, 248],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [244, 246, 250],
    },
    margin: { left: 32, right: 32 },
  });

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}
