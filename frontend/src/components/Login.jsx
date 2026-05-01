import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LogIn, User, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function Login() {
  const navigate = useNavigate();
  const [isMentor, setIsMentor] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [usn, setUsn] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  
  const { user, signIn } = useAuth();

  useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY) {
      setError("System Configuration Error: Missing Supabase Environment Variables. Please check .env.local and restart the server.");
      setLoading(false);
      return;
    }
    
    // For students, login identifier is USN@forge.local. Enforce uppercase USN.
    const loginEmail = isMentor ? email : `${usn.toUpperCase()}@forge.local`;
    
    try {
      const { error } = await signIn(loginEmail, password);
      
      if (error) {
        setError(error.message);
        setLoading(false);
      } else {
        // If student logged in with default password (USN), flag for reset
        if (!isMentor && password.toUpperCase() === usn.toUpperCase()) {
          sessionStorage.setItem('needsPasswordReset', 'true');
        }
      }
      // If success, the AuthProvider will handle the redirect
    } catch (err) {
      console.error("Login crash:", err);
      setError("A connection error occurred. Check your Supabase keys.");
      setLoading(false);
    }
  };

  return (
    <div className="app-main flex items-center justify-center p-4">
      <div className="card max-w-[440px] w-full p-12 bg-surface rounded-2xl shadow-xl">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-accent-glow/10 text-accent-glow mb-6">
            <LogIn size={32} />
          </div>
          <h1 className="text-display-sm text-fg-primary">ForgeTrack</h1>
          <p className="text-fg-tertiary text-label mt-2">Attendance & Materials</p>
        </div>

        {/* Role Toggle */}
        <div className="flex p-1 bg-surface-inset rounded-xl mb-8">
          <button 
            onClick={() => setIsMentor(false)}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${!isMentor ? 'bg-surface-raised text-fg-primary shadow-sm' : 'text-fg-tertiary hover:text-fg-secondary'}`}
          >
            <User size={16} />
            Student
          </button>
          <button 
            onClick={() => setIsMentor(true)}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${isMentor ? 'bg-surface-raised text-fg-primary shadow-sm' : 'text-fg-tertiary hover:text-fg-secondary'}`}
          >
            <ShieldCheck size={16} />
            Mentor
          </button>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          {isMentor ? (
            <div>
              <label className="text-label text-fg-secondary block mb-2">Mentor Email</label>
              <input 
                type="email" 
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nischay@theboringpeople.in"
                className="w-full bg-surface-inset border border-border-default rounded-md px-4 py-3 text-fg-primary placeholder-fg-tertiary focus:outline-none focus:border-accent-glow focus:ring-3 focus:ring-accent-glow/25 transition-all"
              />
            </div>
          ) : (
            <div>
              <label className="text-label text-fg-secondary block mb-2">Student USN</label>
              <input 
                type="text" 
                required
                value={usn}
                onChange={(e) => setUsn(e.target.value)}
                placeholder="4SH24CS001"
                className="w-full bg-surface-inset border border-border-default rounded-md px-4 py-3 text-fg-primary placeholder-fg-tertiary focus:outline-none focus:border-accent-glow focus:ring-3 focus:ring-accent-glow/25 transition-all"
              />
            </div>
          )}

          <div>
            <div className="flex justify-between mb-2">
              <label className="text-label text-fg-secondary">Password</label>
              {isMentor && (
                <a href="#" className="text-[10px] uppercase tracking-wider text-accent-glow hover:underline">Forgot?</a>
              )}
            </div>
            <div className="relative">
              <input 
                type={showPassword ? "text" : "password"} 
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-surface-inset border border-border-default rounded-md px-4 py-3 text-fg-primary placeholder-fg-tertiary focus:outline-none focus:border-accent-glow focus:ring-3 focus:ring-accent-glow/25 transition-all pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-fg-tertiary hover:text-fg-secondary transition-colors"
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3 bg-danger-bg border border-danger-border rounded-lg text-danger text-xs text-center">
              {error}
            </div>
          )}

          <button 
            type="submit" 
            disabled={loading}
            className="btn-primary w-full py-4 flex items-center justify-center gap-2"
          >
            {loading ? 'Signing in...' : 'Sign In'}
            {!loading && <LogIn size={18} />}
          </button>
        </form>

        <div className="mt-8 pt-8 border-t border-border-subtle text-center">
          <p className="text-xs text-fg-tertiary mb-4 italic">Having trouble? Create a fresh mentor account:</p>
          <button 
            onClick={async () => {
              const newEmail = prompt("Enter your Mentor Email:", "mentor@forgetrack.io");
              if (!newEmail) return;
              const newPass = prompt("Set your Mentor Password:", "Forge@123");
              if (!newPass) return;
              
              setLoading(true);
              try {
                const { data, error } = await supabase.auth.signUp({
                  email: newEmail,
                  password: newPass,
                  options: {
                    data: {
                      role: 'mentor',
                      display_name: 'Lead Mentor'
                    }
                  }
                });
                
                if (error) throw error;
                alert(`Account created for ${newEmail}! You can now sign in.`);
              } catch (err) {
                alert('Signup failed: ' + err.message);
              } finally {
                setLoading(false);
              }
            }}
            className="text-micro text-accent-glow hover:underline uppercase tracking-widest"
          >
            Create Your Mentor Account
          </button>
        </div>

        <p className="text-center text-fg-tertiary text-[11px] mt-8 uppercase tracking-widest">
          The Forge AI-ML Engineering bootcamp
        </p>
      </div>
    </div>
  );
}
