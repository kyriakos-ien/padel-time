import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import PageErrorBoundary from '../ui/PageErrorBoundary';

export interface LayoutContext {
  onMenuClick: () => void;
}

export default function Layout() {
  const { pathname } = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex h-screen bg-background-secondary">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onMobileClose={() => setMobileMenuOpen(false)}
      />
      <main className="flex-1 overflow-auto">
        <PageErrorBoundary key={pathname}>
          <div className="page-enter h-full">
            <Outlet context={{ onMenuClick: () => setMobileMenuOpen(true) } satisfies LayoutContext} />
          </div>
        </PageErrorBoundary>
      </main>
    </div>
  );
}
