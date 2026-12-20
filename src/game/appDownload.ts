export const APK_FILENAME = 'fun2playgo.latestv1.0.0.apk';
export const APK_FILE_SIZE_BYTES = 6681376; // 6.4 MB (verified from GitHub release asset)
export const DEFAULT_APK_DOWNLOAD_URL =
  'https://github.com/maindgo/Fun2PlayGo/releases/download/v1.0.0/fun2playgo.latestv1.0.0.apk';

/**
 * Direct GitHub Release asset URL.
 * Uses VITE_APK_DOWNLOAD_URL when provided (for future version overrides),
 * otherwise falls back to the verified official v1.0.0 release asset URL.
 */
export function getConfiguredApkUrl(): string {
  const envUrl = import.meta.env.VITE_APK_DOWNLOAD_URL;
  if (typeof envUrl === 'string') {
    const trimmed = envUrl.trim();
    if (trimmed.length > 0 && isValidApkDownloadUrl(trimmed)) {
      return trimmed;
    }
  }
  return DEFAULT_APK_DOWNLOAD_URL;
}

/**
 * GitHub Release /releases/download/ redirects do not expose CORS headers,
 * so browsers cannot read the response stream in JS without throwing a CORS error.
 * Other HTTPS hosts (e.g., CORS-enabled CDNs) can use inline fetch progress.
 */
export function supportsInlineProgress(rawUrl: string): boolean {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return !host.endsWith('github.com');
  } catch {
    return false;
  }
}

export function isValidApkDownloadUrl(rawUrl: string): boolean {
  if (!rawUrl || rawUrl.includes('[') || rawUrl.includes(']')) return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();

    // Reject GitHub release HTML pages — require a direct APK asset URL
    if (host.endsWith('github.com')) {
      return path.includes('/releases/download/') && path.endsWith('.apk');
    }

    return path.endsWith('.apk');
  } catch {
    return false;
  }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 0.1) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${mb.toFixed(1)} MB`;
}

export type InstallDetectionSource =
  | 'display-mode-standalone'
  | 'navigator-standalone'
  | 'android-app-referrer'
  | 'native-wrapper'
  | 'android-webview'
  | 'get-installed-related-apps'
  | null;

export interface InstallDetectionResult {
  installed: boolean;
  source: InstallDetectionSource;
}

interface RelatedApp {
  platform?: string;
  url?: string;
  id?: string;
  version?: string;
}

interface NavigatorWithInstallApi extends Navigator {
  standalone?: boolean;
  getInstalledRelatedApps?: () => Promise<RelatedApp[]>;
}

interface WindowWithNativeWrappers extends Window {
  Capacitor?: { isNativePlatform?: () => boolean };
  cordova?: unknown;
}

function isAndroidAppWebView(userAgent: string): boolean {
  const isAndroid = /android/i.test(userAgent);
  const isWebView = /;\s*wv\)/i.test(userAgent);
  const isSocialInAppBrowser =
    /fban|fbav|instagram|whatsapp|tiktok|twitter|snapchat|line\/|telegram|linkedinapp/i.test(
      userAgent,
    );
  return isAndroid && isWebView && !isSocialInAppBrowser;
}

/**
 * Detects whether the Fun2PlayGo app is installed/running inside an app shell
 * using reliable browser and WebView signals. Never assumes installation from download clicks.
 */
export async function detectInstalledApp(): Promise<InstallDetectionResult> {
  if (typeof window === 'undefined') {
    return { installed: false, source: null };
  }

  // 1. Launched inside an installed standalone app window
  try {
    if (window.matchMedia?.('(display-mode: standalone)').matches) {
      return { installed: true, source: 'display-mode-standalone' };
    }
  } catch {
    // Ignore unsupported matchMedia
  }

  const nav = window.navigator as NavigatorWithInstallApi;

  // 2. iOS standalone home-screen app
  if (nav.standalone === true) {
    return { installed: true, source: 'navigator-standalone' };
  }

  // 3. Launched directly from an Android app / TWA wrapper
  try {
    if (typeof document !== 'undefined' && document.referrer.startsWith('android-app://')) {
      return { installed: true, source: 'android-app-referrer' };
    }
  } catch {
    // Ignore referrer read errors
  }

  // 4. Native hybrid wrapper (Capacitor / Cordova APK)
  const win = window as WindowWithNativeWrappers;
  try {
    if (win.Capacitor?.isNativePlatform?.() === true || typeof win.cordova !== 'undefined') {
      return { installed: true, source: 'native-wrapper' };
    }
  } catch {
    // Ignore wrapper inspection errors
  }

  // 5. Android APK WebView (excludes regular mobile browsers and social in-app browsers)
  try {
    if (isAndroidAppWebView(nav.userAgent || '')) {
      return { installed: true, source: 'android-webview' };
    }
  } catch {
    // Ignore userAgent read errors
  }

  // 6. Chromium Related Apps API (returns entries only when verified by Digital Asset Links)
  try {
    if (typeof nav.getInstalledRelatedApps === 'function') {
      const apps = await nav.getInstalledRelatedApps();
      if (Array.isArray(apps) && apps.length > 0) {
        return { installed: true, source: 'get-installed-related-apps' };
      }
    }
  } catch {
    // API unavailable or rejected in this context
  }

  return { installed: false, source: null };
}

export type ApkDownloadStatus =
  | 'idle'
  | 'unconfigured'
  | 'connecting'
  | 'downloading'
  | 'completed'
  | 'browser-managed'
  | 'error';

export interface ApkDownloadProgress {
  status: ApkDownloadStatus;
  loadedBytes: number;
  totalBytes: number | null;
  percent: number | null;
  errorMessage?: string;
}

function triggerAnchorDownload(href: string, filename: string): void {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.setAttribute('download', filename);
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export function triggerDirectApkDownload(apkUrl: string = getConfiguredApkUrl()): boolean {
  if (!isValidApkDownloadUrl(apkUrl)) return false;
  triggerAnchorDownload(apkUrl, APK_FILENAME);
  return true;
}

/**
 * Initiates a direct APK download.
 * - Uses streaming fetch() with ReadableStream when CORS allows so users see live progress.
 * - Uses direct browser-managed download for GitHub Release URLs (which redirect without CORS headers)
 *   or automatically falls back when fetch() is blocked cross-origin.
 */
export async function startApkDownload(
  apkUrl: string,
  onProgress: (state: ApkDownloadProgress) => void,
  signal: AbortSignal,
): Promise<void> {
  if (!isValidApkDownloadUrl(apkUrl)) {
    onProgress({
      status: 'unconfigured',
      loadedBytes: 0,
      totalBytes: null,
      percent: null,
      errorMessage: 'Official GitHub APK release URL is not configured yet.',
    });
    return;
  }

  if (!supportsInlineProgress(apkUrl)) {
    triggerAnchorDownload(apkUrl, APK_FILENAME);
    onProgress({
      status: 'browser-managed',
      loadedBytes: 0,
      totalBytes: APK_FILE_SIZE_BYTES,
      percent: null,
    });
    return;
  }

  onProgress({
    status: 'connecting',
    loadedBytes: 0,
    totalBytes: null,
    percent: null,
  });

  try {
    const response = await fetch(apkUrl, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const contentLengthHeader = response.headers.get('content-length');
    const parsedLength = contentLengthHeader ? Number.parseInt(contentLengthHeader, 10) : NaN;
    const totalBytes = Number.isFinite(parsedLength) && parsedLength > 0 ? parsedLength : null;

    if (!response.body || typeof response.body.getReader !== 'function') {
      const blob = await response.blob();
      if (signal.aborted) return;
      const objectUrl = URL.createObjectURL(blob);
      triggerAnchorDownload(objectUrl, APK_FILENAME);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 15000);
      onProgress({
        status: 'completed',
        loadedBytes: blob.size,
        totalBytes: blob.size,
        percent: 100,
      });
      return;
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let loadedBytes = 0;

    onProgress({
      status: 'downloading',
      loadedBytes: 0,
      totalBytes,
      percent: totalBytes ? 0 : null,
    });

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loadedBytes += value.byteLength;
        const percent = totalBytes ? Math.min(99, Math.round((loadedBytes / totalBytes) * 100)) : null;
        onProgress({
          status: 'downloading',
          loadedBytes,
          totalBytes,
          percent,
        });
      }
    }

    if (signal.aborted) return;

    const blobParts: BlobPart[] = chunks.map((chunk) =>
      chunk.buffer.slice(chunk.byteOffset, chunk.byteOffset + chunk.byteLength) as ArrayBuffer,
    );
    const blob = new Blob(blobParts, { type: 'application/vnd.android.package-archive' });
    const objectUrl = URL.createObjectURL(blob);
    triggerAnchorDownload(objectUrl, APK_FILENAME);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 15000);

    onProgress({
      status: 'completed',
      loadedBytes: blob.size,
      totalBytes: blob.size,
      percent: 100,
    });
  } catch (err) {
    if (signal.aborted) return;

    // Cross-origin redirects on GitHub Releases frequently block fetch() progress reading.
    // Fall back to a direct browser-managed download so the APK still downloads immediately.
    if (err instanceof TypeError) {
      triggerAnchorDownload(apkUrl, APK_FILENAME);
      onProgress({
        status: 'browser-managed',
        loadedBytes: 0,
        totalBytes: null,
        percent: null,
      });
      return;
    }

    onProgress({
      status: 'error',
      loadedBytes: 0,
      totalBytes: null,
      percent: null,
      errorMessage:
        err instanceof Error ? `Could not download (${err.message}).` : 'Download failed. Please retry.',
    });
  }
}
