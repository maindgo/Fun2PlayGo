import { X } from 'lucide-react';
import { motion } from 'motion/react';
import { ReactNode, useEffect } from 'react';

interface ModalShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  maxWidthClass?: string;
}

export function ModalShell({
  title,
  subtitle,
  onClose,
  children,
  maxWidthClass = 'max-w-2xl',
}: ModalShellProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className={`relative flex max-h-[88dvh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-[6px] border border-white/14 bg-[#161B25] shadow-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div className="min-w-0">
            <h2 className="font-pixel text-lg font-bold tracking-wide text-[#F2F4F8] sm:text-xl">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1 text-xs text-[#9BA5B7] sm:text-sm">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[4px] border border-white/12 bg-[#1E2533] text-[#C5CEDE] transition-colors hover:border-[#F5B731] hover:text-[#F5B731] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5B731]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </motion.div>
    </div>
  );
}
