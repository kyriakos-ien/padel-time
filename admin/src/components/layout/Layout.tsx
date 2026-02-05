import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';

export default function Layout() {
  const { pathname } = useLocation();

  return (
    <div className="flex h-screen bg-background-secondary">
      <Sidebar />
      <main className="flex-1 overflow-auto">
        <div key={pathname} className="page-enter h-full">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
