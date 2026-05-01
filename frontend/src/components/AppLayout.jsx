import { useState } from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Sidebar from './Sidebar';
import TopBar from './TopBar';

export default function AppLayout() {
  const { user, loading } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  if (loading) {
    return (
      <div className="app-main flex items-center justify-center">
        <div className="text-accent-glow animate-pulse font-display text-xl">Initializing ForgeTrack...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const { profile, signOut } = useAuth();
  if (!profile && !loading) {
    return (
      <div className="app-main flex flex-col items-center justify-center p-8 text-center">
        <h2 className="text-display-sm text-danger mb-4">Profile Not Found</h2>
        <p className="text-fg-secondary mb-8 max-w-md">
          Your account exists but your mentor profile was not initialized correctly in the database.
          Please try logging out and signing up again, or contact the administrator.
        </p>
        <button onClick={signOut} className="btn-secondary">Logout</button>
      </div>
    );
  }

  if (sessionStorage.getItem('needsPasswordReset') === 'true') {
    return <Navigate to="/force-password-change" replace />;
  }

  return (
    <div className="flex min-h-screen bg-void text-fg-primary overflow-x-hidden">
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      
      {/* Mobile Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-void/80 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar onMenuClick={() => setIsSidebarOpen(true)} />
        <main className="flex-1 relative overflow-y-auto app-main">
          {/* One radial glow per page as per design system */}
          <div className="absolute inset-0 bg-cosmic-glow pointer-events-none opacity-50" />
          <div className="relative z-0 p-6 md:p-12 max-w-[1440px] mx-auto w-full">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
