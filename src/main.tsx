import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const AdminApp = lazy(() => import('./admin/AdminApp.tsx'));

function isAdminRoute(): boolean {
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  return path === '/admin' || path.startsWith('/admin/') || hash === '#/admin' || hash.startsWith('#/admin/');
}

const root = createRoot(document.getElementById('root')!);

root.render(
  <StrictMode>
    {isAdminRoute() ? (
      <Suspense
        fallback={
          <div className="flex min-h-dvh items-center justify-center bg-[#0B0F17] text-sm text-[#94A3B8]">
            Loading Fun2PlayGo Admin Control Center...
          </div>
        }
      >
        <AdminApp />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
