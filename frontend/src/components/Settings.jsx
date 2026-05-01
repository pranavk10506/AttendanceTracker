import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { Key, Shield, User, Mail, Save, CheckCircle2, UserCircle } from 'lucide-react';

export default function Settings() {
  const { profile, user, refreshProfile } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.display_name || '');
    }
  }, [profile]);

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    setProfileLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const { error } = await supabase
        .from('users')
        .update({ display_name: displayName })
        .eq('id', user.id);

      if (error) throw error;
      
      await refreshProfile(user.id);
      setMessage({ type: 'success', text: 'Profile updated successfully!' });
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setProfileLoading(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setMessage({ type: 'error', text: 'Passwords do not match.' });
      return;
    }
    if (password.length < 6) {
      setMessage({ type: 'error', text: 'Password must be at least 6 characters.' });
      return;
    }

    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const { error } = await supabase.auth.updateUser({
        password: password
      });

      if (error) throw error;
      
      setMessage({ type: 'success', text: 'Password successfully updated!' });
      setPassword('');
      setConfirmPassword('');
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-12">
      <header>
        <p className="text-label text-fg-tertiary mb-2">Account / Configuration</p>
        <h1 className="text-display-lg text-fg-primary">Settings</h1>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Summary Card */}
        <div className="lg:col-span-1 space-y-6">
          <div className="card p-8 bg-surface-raised border-border-strong relative overflow-hidden">
            <div className="absolute top-0 right-0 p-6 opacity-5">
              <Shield size={100} />
            </div>
            
            <div className="w-16 h-16 bg-accent-glow/10 text-accent-glow rounded-2xl flex items-center justify-center mb-6">
              <UserCircle size={32} />
            </div>
            
            <h3 className="text-lg font-bold text-fg-primary mb-1">{profile?.display_name}</h3>
            <div className="flex items-center gap-2 text-xs text-fg-tertiary font-mono mb-6">
              <Mail size={12} /> {user?.email}
            </div>

            <div className="space-y-4 pt-6 border-t border-border-subtle">
              <div>
                <p className="text-micro text-fg-tertiary uppercase mb-1">Account Role</p>
                <div className="pill bg-surface-inset text-fg-primary inline-flex">
                  {profile?.role === 'mentor' ? 'Mentor' : 'Student'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Edit Forms */}
        <div className="lg:col-span-2 space-y-8">
          {/* Profile Details Form */}
          <div className="card p-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-surface-inset rounded-lg text-fg-secondary">
                <User size={20} />
              </div>
              <h3 className="text-display-xs text-fg-primary">Profile Details</h3>
            </div>

            <form onSubmit={handleProfileUpdate} className="space-y-6">
              <div>
                <label className="text-label text-fg-secondary block mb-2">Display Name</label>
                <input 
                  type="text" 
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your Name"
                  className="w-full bg-surface-inset border border-border-default rounded-lg px-4 py-3 text-fg-primary focus:outline-none focus:border-accent-glow transition-all"
                  required
                />
              </div>

              <button 
                type="submit" 
                disabled={profileLoading || displayName === profile?.display_name}
                className="btn-primary flex items-center justify-center gap-2"
              >
                {profileLoading ? 'Saving...' : (
                  <>
                    <Save size={18} /> Save Profile
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Password Change Form */}
          <div className="card p-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-surface-inset rounded-lg text-fg-secondary">
                <Key size={20} />
              </div>
              <h3 className="text-display-xs text-fg-primary">Change Password</h3>
            </div>
            
            <form onSubmit={handlePasswordChange} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="text-label text-fg-secondary block mb-2">New Password</label>
                  <input 
                    type="password" 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-surface-inset border border-border-default rounded-lg px-4 py-3 text-fg-primary focus:outline-none focus:border-accent-glow transition-all"
                    required
                  />
                </div>

                <div>
                  <label className="text-label text-fg-secondary block mb-2">Confirm Password</label>
                  <input 
                    type="password" 
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-surface-inset border border-border-default rounded-lg px-4 py-3 text-fg-primary focus:outline-none focus:border-accent-glow transition-all"
                    required
                  />
                </div>
              </div>

              <button 
                type="submit" 
                disabled={loading || !password || !confirmPassword}
                className="btn-primary flex items-center justify-center gap-2"
              >
                {loading ? 'Updating...' : (
                  <>
                    <Save size={18} /> Update Password
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Status Message */}
          {message.text && (
            <div className={`p-4 rounded-xl text-sm flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2 ${
              message.type === 'error' ? 'bg-danger-bg text-danger border border-danger-border' : 'bg-success-bg text-success border border-success-border'
            }`}>
              {message.type === 'error' ? <Shield size={16} /> : <CheckCircle2 size={16} />}
              {message.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
