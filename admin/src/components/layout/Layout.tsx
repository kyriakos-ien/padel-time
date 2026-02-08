import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import PageErrorBoundary from '../ui/PageErrorBoundary';

export default function Layout() {
  const { pathname } = useLocation();

  return (
    <div className="flex h-screen bg-background-secondary">
      <Sidebar />
      <main className="flex-1 overflow-auto">
        <PageErrorBoundary key={pathname}>
          <div className="page-enter h-full">
            <Outlet />
          </div>
        </PageErrorBoundary>
      </main>
    </div>
  );
}
