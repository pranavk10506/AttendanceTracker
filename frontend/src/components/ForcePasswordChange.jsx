import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Key, Shield, AlertTriangle } from 'lucide-react';

export default function ForcePasswordChange() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { error } = await supabase.auth.updateUser({
        password: password
      });

      if (error) throw error;
      
      sessionStorage.removeItem('needsPasswordReset');
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-main flex items-center justify-center p-4 min-h-screen relative overflow-hidden">
      <div className="absolute inset-0 bg-cosmic-glow opacity-30 pointer-events-none" />
      
      <div className="card max-w-[480px] w-full p-12 bg-surface relative z-10">
        <div className="flex justify-center mb-6">
          <div className="w-16 h-16 rounded-2xl bg-warning/10 text-warning flex items-center justify-center shadow-[0_0_20px_rgba(245,158,11,0.2)]">
            <AlertTriangle size={32} />
          </div>
        </div>
        
        <h1 className="text-display-sm text-center text-fg-primary mb-2">Action Required</h1>
        <p className="text-center text-fg-secondary mb-8">
          You are using the default password (your USN). For security reasons, you must set a new password before accessing your student portal.
        </p>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="text-label text-fg-secondary block mb-2">New Password</label>
            <input 
              type="password" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-surface-inset border border-border-default rounded-lg px-4 py-3 text-fg-primary focus:outline-none focus:border-accent-glow"
              required
            />
          </div>

          <div>
            <label className="text-label text-fg-secondary block mb-2">Confirm New Password</label>
            <input 
              type="password" 
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-surface-inset border border-border-default rounded-lg px-4 py-3 text-fg-primary focus:outline-none focus:border-accent-glow"
              required
            />
          </div>

          {error && (
            <div className="p-3 bg-danger-bg border border-danger-border rounded-lg text-danger text-sm text-center">
              {error}
            </div>
          )}

          <button 
            type="submit" 
            disabled={loading || !password || !confirmPassword}
            className="btn-primary w-full py-4 flex items-center justify-center gap-2 mt-4"
          >
            {loading ? 'Securing Account...' : 'Set New Password'}
            {!loading && <Shield size={18} />}
          </button>
        </form>
      </div>
    </div>
  );
}
