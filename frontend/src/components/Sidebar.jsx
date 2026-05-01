import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  LayoutDashboard, 
  CheckSquare, 
  Users, 
  BookOpen, 
  Upload, 
  Settings, 
  LogOut,
  X,
  UserCheck,
  Calendar
} from 'lucide-react';

const NavItem = ({ to, icon: Icon, label, active }) => (
  <Link 
    to={to}
    className={`flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all relative group ${
      active 
        ? 'bg-surface-raised text-fg-primary' 
        : 'text-fg-secondary hover:bg-surface hover:text-fg-primary'
    }`}
  >
    {active && (
      <div className="absolute left-0 top-2 bottom-2 w-0.5 bg-accent-glow rounded-full shadow-[0_0_8px_rgba(99,102,241,0.6)]" />
    )}
    <Icon size={20} className={active ? 'text-fg-primary' : 'text-fg-secondary group-hover:text-fg-primary'} />
    <span className="text-sm font-medium">{label}</span>
  </Link>
);

const NavLabel = ({ children }) => (
  <p className="text-label text-fg-tertiary px-4 mt-8 mb-4">{children}</p>
);

export default function Sidebar({ isOpen, onClose }) {
  const { profile, signOut } = useAuth();
  const location = useLocation();
  const isMentor = profile?.role === 'mentor';

  const mentorLinks = [
    { to: '/', icon: LayoutDashboard, label: 'Dashboard', group: 'Overview' },
    { to: '/attendance', icon: CheckSquare, label: 'Mark Attendance', group: 'Activity' },
    { to: '/history', icon: Users, label: 'Student History', group: 'Activity' },
    { to: '/materials', icon: BookOpen, label: 'Materials', group: 'Activity' },
    { to: '/upload', icon: Upload, label: 'Upload CSV', group: 'Data' },
  ];

  const studentLinks = [
    { to: '/me/attendance', icon: UserCheck, label: 'My Attendance', group: 'Overview' },
    { to: '/me/upcoming', icon: Calendar, label: 'Upcoming', group: 'Activity' },
    { to: '/me/materials', icon: BookOpen, label: 'Materials', group: 'Activity' },
  ];

  const links = isMentor ? mentorLinks : studentLinks;
  const groups = [...new Set(links.map(l => l.group))];

  return (
    <aside className={`fixed inset-y-0 left-0 z-50 w-[260px] bg-canvas border-r border-border-subtle flex flex-col transform transition-transform duration-300 lg:translate-x-0 lg:static lg:h-screen lg:sticky top-0 ${
      isOpen ? 'translate-x-0 shadow-2xl shadow-void/50' : '-translate-x-full'
    }`}>
      <div className="p-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-accent-glow rounded-lg flex items-center justify-center text-void font-bold shadow-lg shadow-accent-glow/20">
            F
          </div>
          <span className="font-display font-bold text-lg tracking-tight">ForgeTrack</span>
        </div>
        <button 
          onClick={onClose}
          className="lg:hidden text-fg-tertiary hover:text-fg-secondary transition-colors"
        >
          <X size={18} />
        </button>
      </div>

      <div className="px-6 py-4 mb-4 border-y border-border-subtle/50">
        <p className="text-micro text-fg-tertiary mb-1">Welcome back</p>
        <p className="font-medium text-fg-primary truncate">{profile?.display_name || 'User'}</p>
        <p className="text-xs text-fg-tertiary mt-0.5">{isMentor ? 'Mentor' : 'Student'}</p>
      </div>

      <nav className="flex-1 px-3">
        {groups.map(group => (
          <div key={group}>
            <NavLabel>{group}</NavLabel>
            <div className="space-y-1">
              {links.filter(l => l.group === group).map(link => (
                <NavItem 
                  key={link.to} 
                  {...link} 
                  active={location.pathname === link.to} 
                />
              ))}
            </div>
          </div>
        ))}

        <NavLabel>Account</NavLabel>
        <div className="space-y-1">
          <NavItem to="/settings" icon={Settings} label="Settings" active={location.pathname === '/settings'} />
          <button 
            onClick={signOut}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-fg-secondary hover:bg-danger-bg hover:text-danger transition-all group"
          >
            <LogOut size={20} className="group-hover:text-danger" />
            <span className="text-sm font-medium">Logout</span>
          </button>
        </div>
      </nav>

      <div className="p-6 mt-auto">
        <div className="card p-4 bg-surface-inset border-border-subtle">
          <p className="text-micro text-fg-tertiary mb-2">Support</p>
          <p className="text-xs text-fg-secondary leading-relaxed">
            Need help? Contact the Forge Facilitators.
          </p>
        </div>
      </div>
    </aside>
  );
}
