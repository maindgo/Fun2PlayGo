import { ArrowLeft, LogIn, ShieldAlert, ShieldCheck } from 'lucide-react';
import { AUTHORIZED_ADMIN_EMAIL } from '../firebase/config';

interface AdminLoginProps {
  loading: boolean;
  deniedEmail: string | null;
  errorMessage: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function AdminLogin({
  loading,
  deniedEmail,
  errorMessage,
  onSignIn,
  onSignOut,
}: AdminLoginProps) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#0B0F17] px-6 py-12 text-[#F2F4F8]">
      <div className="w-full max-w-md rounded-xl border border-white/10 bg-[#111827] p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/12 text-sky-400">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-[#F2F4F8]">
              Fun2PlayGo Admin
            </h1>
            <p className="text-xs text-[#94A3B8]">Authorized Control Center</p>
          </div>
        </div>

        <p className="mt-5 text-sm leading-relaxed text-[#94A3B8]">
          Sign in with your authorized Google account. Access is verified through Firebase Authentication and enforced by Firestore Security Rules.
        </p>

        {deniedEmail && (
          <div className="mt-5 rounded-md border border-red-500/35 bg-red-500/10 p-4">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-4.5 w-4.5 shrink-0 text-red-400" aria-hidden="true" />
              <div className="text-xs leading-relaxed text-red-200">
                <p className="font-semibold text-red-300">Access denied</p>
                <p className="mt-1">
                  <strong>{deniedEmail}</strong> is not authorized to open the Fun2PlayGo Admin Control Center.
                  Expected administrator: <code className="font-mono text-red-100">{AUTHORIZED_ADMIN_EMAIL}</code>.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="mt-3 rounded-md border border-red-400/30 px-3 py-1.5 text-xs font-medium text-red-200 hover:bg-red-500/15 cursor-pointer"
            >
              Sign out &amp; switch account
            </button>
          </div>
        )}

        {errorMessage && !deniedEmail && (
          <div className="mt-5 rounded-md border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-200">
            {errorMessage}
          </div>
        )}

        <button
          type="button"
          onClick={onSignIn}
          disabled={loading}
          className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-md bg-sky-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
        >
          <LogIn className="h-4 w-4" aria-hidden="true" />
          <span>{loading ? 'Verifying access...' : 'Sign in with Google'}</span>
        </button>

        <div className="mt-6 border-t border-white/8 pt-4 flex items-center justify-between text-xs text-[#64748B]">
          <span>No login required for players</span>
          <a
            href="/"
            className="inline-flex items-center gap-1 text-[#94A3B8] hover:text-[#F2F4F8]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to game</span>
          </a>
        </div>
      </div>
    </div>
  );
}
