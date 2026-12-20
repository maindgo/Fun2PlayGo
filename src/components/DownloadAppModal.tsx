import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  RotateCcw,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { arcadeAudio } from '../game/audio';
import {
  APK_FILE_SIZE_BYTES,
  APK_FILENAME,
  ApkDownloadProgress,
  formatBytes,
  getConfiguredApkUrl,
  isValidApkDownloadUrl,
  startApkDownload,
  supportsInlineProgress,
} from '../game/appDownload';
import { ModalShell } from './ModalShell';

interface DownloadAppModalProps {
  alreadyTriggered?: boolean;
  onClose: () => void;
}

const INITIAL_PROGRESS: ApkDownloadProgress = {
  status: 'idle',
  loadedBytes: 0,
  totalBytes: null,
  percent: null,
};

export function DownloadAppModal({ alreadyTriggered = false, onClose }: DownloadAppModalProps) {
  const apkUrl = getConfiguredApkUrl();
  const hasValidUrl = isValidApkDownloadUrl(apkUrl);
  const [progress, setProgress] = useState<ApkDownloadProgress>(() =>
    alreadyTriggered && hasValidUrl
      ? {
          status: 'browser-managed',
          loadedBytes: 0,
          totalBytes: APK_FILE_SIZE_BYTES,
          percent: null,
        }
      : INITIAL_PROGRESS,
  );
  const abortRef = useRef<AbortController | null>(null);
  const startedRef = useRef(alreadyTriggered && hasValidUrl);

  const runDownload = useCallback(() => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    void startApkDownload(
      apkUrl,
      (next) => {
        setProgress(next);
        if (next.status === 'completed') {
          arcadeAudio.playPowerUp();
        }
      },
      controller.signal,
    );
  }, [apkUrl]);

  useEffect(() => {
    if (!startedRef.current) {
      startedRef.current = true;
      runDownload();
    }
    return () => {
      abortRef.current?.abort();
    };
  }, [runDownload]);

  const handleClose = () => {
    abortRef.current?.abort();
    onClose();
  };

  const isBusy = progress.status === 'connecting' || progress.status === 'downloading';

  return (
    <ModalShell
      title="Download Fun2PlayGo App"
      subtitle={`Official Android APK · ${APK_FILENAME} · ${formatBytes(APK_FILE_SIZE_BYTES)}`}
      onClose={handleClose}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-5">
        {/* Status & Progress Panel */}
        <section className="rounded-[6px] border border-white/12 bg-[#1B2230] p-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[5px] bg-[#0E1117] border border-white/10">
              {progress.status === 'completed' ? (
                <CheckCircle2 className="h-5 w-5 text-[#36B37E]" aria-hidden="true" />
              ) : progress.status === 'error' || progress.status === 'unconfigured' ? (
                <AlertCircle className="h-5 w-5 text-[#F5B731]" aria-hidden="true" />
              ) : (
                <Download
                  className={`h-5 w-5 text-[#7EE8FA] ${isBusy ? 'animate-bounce' : ''}`}
                  aria-hidden="true"
                />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[#F2F4F8]">
                {progress.status === 'connecting' && 'Connecting to release server...'}
                {progress.status === 'downloading' &&
                  (progress.percent !== null
                    ? `Downloading APK... ${progress.percent}%`
                    : 'Downloading APK...')}
                {progress.status === 'completed' && 'Download complete!'}
                {progress.status === 'browser-managed' && 'Download started in your browser'}
                {progress.status === 'unconfigured' && 'Download currently unavailable'}
                {progress.status === 'error' && 'Download could not complete'}
                {progress.status === 'idle' && 'Preparing download...'}
              </p>

              <p className="mt-1 break-all text-xs leading-relaxed text-[#9BA5B7]">
                {progress.status === 'downloading' &&
                  (progress.totalBytes
                    ? `${formatBytes(progress.loadedBytes)} of ${formatBytes(progress.totalBytes)} downloaded`
                    : `${formatBytes(progress.loadedBytes)} downloaded`)}
                {progress.status === 'completed' &&
                  `Saved ${APK_FILENAME} (${formatBytes(progress.loadedBytes)}).`}
                {progress.status === 'browser-managed' &&
                  `Your browser is downloading ${APK_FILENAME} (${formatBytes(APK_FILE_SIZE_BYTES)}). Check your Downloads bar or notification tray for live progress.`}
                {progress.status === 'unconfigured' &&
                  `The direct download for ${APK_FILENAME} is not active yet. Please check back once the official release link is added.`}
                {progress.status === 'error' && (progress.errorMessage ?? 'Please check your connection and try again.')}
              </p>
            </div>
          </div>

          {/* Progress Bar */}
          {(progress.status === 'connecting' ||
            progress.status === 'downloading' ||
            progress.status === 'completed') && (
            <div className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full bg-[#0E1117]">
              {progress.percent !== null ? (
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${progress.percent}%` }}
                  transition={{ ease: 'easeOut', duration: 0.15 }}
                  className={`h-full ${
                    progress.status === 'completed' ? 'bg-[#36B37E]' : 'bg-[#5BC0EB]'
                  }`}
                />
              ) : (
                <motion.div
                  initial={{ x: '-60%' }}
                  animate={{ x: '220%' }}
                  transition={{ duration: 1.25, repeat: Infinity, ease: 'easeInOut' }}
                  className="h-full w-1/3 rounded-full bg-[#5BC0EB]"
                />
              )}
            </div>
          )}

          {/* Action Buttons */}
          {hasValidUrl && (
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              {(progress.status === 'error' ||
                progress.status === 'completed' ||
                progress.status === 'browser-managed') &&
                (supportsInlineProgress(apkUrl) ? (
                  <button
                    type="button"
                    onClick={() => {
                      arcadeAudio.playClick();
                      runDownload();
                    }}
                    className="arcade-btn inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-[#5BC0EB]/60 bg-[#1B3954] px-3.5 py-2 text-xs font-bold text-[#F2F4F8] hover:bg-[#244A6E] whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{progress.status === 'error' ? 'Retry Download' : 'Download Again'}</span>
                  </button>
                ) : (
                  <a
                    href={apkUrl}
                    download={APK_FILENAME}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => arcadeAudio.playClick()}
                    className="arcade-btn inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-[#5BC0EB]/60 bg-[#1B3954] px-3.5 py-2 text-xs font-bold text-[#F2F4F8] no-underline hover:bg-[#244A6E] whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Download Again</span>
                  </a>
                ))}

              <a
                href={apkUrl}
                download={APK_FILENAME}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-white/14 bg-[#141923] px-3.5 py-2 text-xs font-semibold text-[#C5CEDE] no-underline hover:border-[#F5B731] hover:text-[#F5B731] whitespace-nowrap shrink-0"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Direct APK Link</span>
              </a>
            </div>
          )}
        </section>
      </div>
    </ModalShell>
  );
}
