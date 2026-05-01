import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Calendar, Clock, MapPin, BookOpen, ChevronRight, CheckCircle } from 'lucide-react';

export default function StudentUpcoming() {
  const [upcoming, setUpcoming] = useState([]);
  const [past, setPast] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSessions();
  }, []);

  const fetchSessions = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      
      const { data: up } = await supabase
        .from('sessions')
        .select('*')
        .gte('date', today)
        .order('date', { ascending: true })
        .limit(5);

      const { data: ps } = await supabase
        .from('sessions')
        .select('*')
        .lt('date', today)
        .order('date', { ascending: false })
        .limit(3);

      setUpcoming(up || []);
      setPast(ps || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const nextSession = upcoming[0];

  return (
    <div className="space-y-12">
      <header>
        <p className="text-label text-fg-tertiary mb-2">My Journey / Schedule</p>
        <h1 className="text-display-lg text-fg-primary">Upcoming Sessions</h1>
      </header>

      {/* Next Session Hero */}
      {nextSession ? (
        <div className="card p-12 bg-surface-raised border-accent-glow/20 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-12 opacity-5 group-hover:opacity-10 transition-opacity">
            <Calendar size={160} />
          </div>
          
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="pill pill-success px-4 py-1.5">Next Session</div>
                <span className="text-fg-secondary font-mono text-sm">
                  {new Date(nextSession.date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                </span>
              </div>
              <h2 className="text-display-md text-fg-primary">{nextSession.topic}</h2>
              <div className="flex flex-wrap gap-8 text-fg-secondary">
                <div className="flex items-center gap-2"><Clock size={18} /> 10:00 AM - 12:00 PM</div>
                <div className="flex items-center gap-2"><MapPin size={18} /> {nextSession.session_type === 'offline' ? 'The Forge Hub' : 'Online / Discord'}</div>
                <div className="flex items-center gap-2"><BookOpen size={18} /> Month {nextSession.month_number}</div>
              </div>
            </div>
            <button className="btn-primary flex items-center gap-2 px-8 py-4">
              Add to Calendar <ChevronRight size={18} />
            </button>
          </div>
        </div>
      ) : (
        <div className="card p-20 text-center bg-surface/20 border-dashed border-border-default">
          <Calendar size={48} className="mx-auto mb-4 opacity-10" />
          <h3 className="text-h3 text-fg-primary mb-2">No upcoming sessions</h3>
          <p className="text-fg-tertiary">Check back later for the next scheduled class.</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Upcoming List */}
        <div className="space-y-6">
          <p className="text-label text-fg-tertiary mb-2">Full Schedule</p>
          {upcoming.slice(1).map(sess => (
            <div key={sess.id} className="card p-6 flex items-center justify-between hover:bg-surface-raised transition-all group">
              <div>
                <p className="text-xs font-mono text-fg-tertiary mb-1 uppercase tracking-widest">{new Date(sess.date).toLocaleDateString()}</p>
                <h4 className="text-lg font-medium text-fg-primary group-hover:text-accent-glow transition-colors">{sess.topic}</h4>
              </div>
              <div className="pill bg-surface-inset text-fg-tertiary border border-border-default">{sess.session_type}</div>
            </div>
          ))}
          {upcoming.length <= 1 && <p className="text-sm text-fg-tertiary italic">No other sessions scheduled yet.</p>}
        </div>

        {/* Past Sessions */}
        <div className="space-y-6">
          <p className="text-label text-fg-tertiary mb-2">Recently Completed</p>
          {past.map(sess => (
            <div key={sess.id} className="card p-6 flex items-center justify-between opacity-60 hover:opacity-100 transition-all">
              <div>
                <p className="text-xs font-mono text-fg-tertiary mb-1 uppercase tracking-widest">{new Date(sess.date).toLocaleDateString()}</p>
                <h4 className="text-lg font-medium text-fg-primary">{sess.topic}</h4>
              </div>
              <div className="w-8 h-8 rounded-full bg-success/10 text-success flex items-center justify-center">
                <CheckCircle size={18} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
