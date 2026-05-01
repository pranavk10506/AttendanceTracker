import { Search, Bell, Menu } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function TopBar({ onMenuClick }) {
  const { profile } = useAuth();
  
  const initials = profile?.display_name
    ?.split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase() || 'U';

  return (
    <header className="h-16 border-b border-border-subtle flex items-center justify-between px-4 md:px-8 sticky top-0 bg-canvas/80 backdrop-blur-md z-10">
      <div className="flex items-center gap-4 flex-1">
        <button 
          onClick={onMenuClick}
          className="lg:hidden p-2 text-fg-secondary hover:text-fg-primary transition-colors"
        >
          <Menu size={20} />
        </button>
        <div className="relative max-w-md w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-tertiary" size={18} />
          <input 
            type="text" 
            placeholder="Search students, sessions, materials..."
            className="w-full bg-surface-inset border border-border-default rounded-lg pl-10 pr-4 py-2 text-sm text-fg-primary placeholder-fg-tertiary focus:outline-none focus:border-accent-glow focus:ring-2 focus:ring-accent-glow/20 transition-all"
          />
        </div>
      </div>

      <div className="flex items-center gap-6">
        <button className="text-fg-secondary hover:text-fg-primary transition-colors relative">
          <Bell size={20} />
          <div className="absolute top-0 right-0 w-2 h-2 bg-accent-glow rounded-full border-2 border-canvas" />
        </button>
        
        <div className="h-8 w-px bg-border-subtle" />
        
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-sm font-medium text-fg-primary">{profile?.display_name}</p>
            <p className="text-micro text-fg-tertiary">{profile?.role === 'mentor' ? 'Admin' : profile?.usn}</p>
          </div>
          <div className="w-9 h-9 rounded-full bg-surface-raised border border-border-strong flex items-center justify-center text-accent-glow font-bold text-sm shadow-inner">
            {initials}
          </div>
        </div>
      </div>
    </header>
  );
}
