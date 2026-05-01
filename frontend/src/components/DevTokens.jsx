import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Calendar } from 'lucide-react';

export default function DevTokensPage() {
  const [dbStatus, setDbStatus] = useState('checking');
  const [dbError, setDbError] = useState(null);

  useEffect(() => {
    async function checkConnection() {
      try {
        const { error } = await supabase.from('students').select('count', { count: 'exact', head: true });
        if (error) throw error;
        setDbStatus('connected');
      } catch (err) {
        console.error('DB Connection Error:', err);
        setDbStatus('error');
        setDbError(err.message);
      }
    }
    checkConnection();
  }, []);

  return (
    <div className="space-y-12">
      <header className="flex justify-between items-start">
        <div>
          <p className="text-label text-fg-tertiary mb-2">Design System / Tokens</p>
          <h1 className="text-display-lg text-fg-primary mb-4">ForgeTrack Foundation</h1>
        </div>
        
        <div className={`pill ${dbStatus === 'connected' ? 'pill-success' : dbStatus === 'error' ? 'pill-danger' : 'bg-surface-inset text-fg-tertiary border border-border-default'}`}>
          <div className={`w-1.5 h-1.5 rounded-full ${dbStatus === 'connected' ? 'bg-success' : dbStatus === 'error' ? 'bg-danger' : 'bg-fg-tertiary'}`}></div>
          {dbStatus === 'connected' ? 'Supabase Connected' : dbStatus === 'error' ? 'Connection Failed' : 'Checking Supabase...'}
        </div>
      </header>

      {dbStatus === 'error' && (
        <div className="card p-6 bg-danger/10 border-danger/20">
          <h4 className="text-danger font-bold mb-2">Database Error</h4>
          <p className="text-fg-secondary text-sm font-mono">{dbError}</p>
          <p className="text-fg-tertiary text-xs mt-4">
            Tip: Ensure you have run backend/schema.sql in the Supabase SQL Editor and that your .env.local keys are correct.
          </p>
        </div>
      )}

      <section className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="card p-8">
          <p className="text-label text-fg-tertiary mb-2">Default Card</p>
          <h3 className="text-display-sm mb-4">Glass Surface</h3>
          <p className="text-fg-secondary mb-8">
            Cards use --bg-surface with a subtle gradient and 1px borders.
          </p>
          
          <div className="space-y-6">
            <div>
              <label className="text-label text-fg-secondary block mb-2">Input Label</label>
              <input 
                type="text" 
                placeholder="Focus me for glow..."
                className="w-full bg-surface-inset border border-border-default rounded-md px-4 py-3 text-fg-primary placeholder-fg-tertiary focus:outline-none focus:border-accent-glow focus:ring-3 focus:ring-accent-glow/25 transition-all"
              />
            </div>

            <div className="flex flex-wrap gap-4">
              <button className="btn-primary">Primary Action</button>
              <button className="btn-secondary">Secondary</button>
            </div>
          </div>
        </div>

        <div className="space-y-8">
          <div className="card p-8 bg-surface-raised border-border-default">
            <p className="text-label text-fg-tertiary mb-2">Metrics</p>
            <div className="text-display-md tabular-nums text-fg-primary mb-2">84.2%</div>
            <p className="text-fg-secondary">Overall Attendance</p>
          </div>

          <div className="card p-8">
            <p className="text-label text-fg-tertiary mb-4">Status Indicators</p>
            <div className="flex flex-wrap gap-4">
              <span className="pill pill-success">
                <div className="w-1.5 h-1.5 rounded-full bg-success"></div>
                Present
              </span>
              <span className="pill pill-danger">
                <div className="w-1.5 h-1.5 rounded-full bg-danger"></div>
                Absent
              </span>
              <span className="pill bg-surface-inset text-fg-tertiary border border-border-default">
                No Record
              </span>
            </div>
          </div>
        </div>
      </section>

      <footer className="pt-12 border-t border-border-subtle">
        <Link to="/" className="text-accent-glow hover:underline font-medium">
          &larr; Back to Dashboard
        </Link>
      </footer>
    </div>
  );
}
