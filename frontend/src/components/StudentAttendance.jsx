import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { Calendar as CalendarIcon, CheckCircle, XCircle } from 'lucide-react';

export default function StudentAttendance() {
  const { profile } = useAuth();
  const [history, setHistory] = useState([]);
  const [stats, setStats] = useState({ total: 0, attended: 0, percent: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (profile?.student_id) {
      fetchHistory();
    } else if (profile && !profile.student_id) {
      setLoading(false);
    }
  }, [profile]);

  const fetchHistory = async () => {
    try {
      const { data: sess } = await supabase.from('sessions').select('*').order('date', { ascending: false });
      const { data: att } = await supabase.from('attendance').select('*').eq('student_id', profile.student_id);

      const attMap = {};
      att?.forEach(a => attMap[a.session_id] = a.present);

      const combined = sess?.map(s => ({
        ...s,
        present: attMap[s.id] !== undefined ? attMap[s.id] : null
      })) || [];

      setHistory(combined);
      
      const attended = att?.filter(a => a.present).length || 0;
      const total = att?.length || 0;
      setStats({
        total,
        attended,
        percent: total > 0 ? ((attended / total) * 100).toFixed(1) : 0
      });
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (percent) => {
    if (percent >= 75) return 'text-success';
    if (percent >= 60) return 'text-warning';
    return 'text-danger';
  };

  if (loading) return <div className="animate-pulse text-fg-tertiary">Loading your records...</div>;
  if (!profile?.student_id) return (
    <div className="card p-20 text-center border-danger/20 bg-danger/5">
      <h2 className="text-h2 text-danger mb-4">Account Not Linked</h2>
      <p className="text-fg-secondary">Your login is successful, but your account is not linked to a student record in the database. Please contact a mentor to fix your student ID mapping.</p>
    </div>
  );

  return (
    <div className="space-y-12">
      <header>
        <p className="text-label text-fg-tertiary mb-2">My Journey / Attendance</p>
        <h1 className="text-display-lg text-fg-primary">My Attendance</h1>
      </header>

      {/* Hero Percent Card */}
      <div className="card p-12 bg-surface-raised border-border-strong relative overflow-hidden group text-center">
        <div className="absolute inset-0 bg-cosmic-glow opacity-30 pointer-events-none" />
        <p className="text-label text-fg-tertiary mb-4 uppercase tracking-[0.2em]">Overall Attendance Rate</p>
        <div className={`text-display-hero tabular-nums ${getStatusColor(stats.percent)} mb-4 drop-shadow-[0_0_20px_rgba(16,185,129,0.2)]`}>
          {stats.percent}%
        </div>
        <p className="text-display-sm text-fg-primary">
          {stats.attended} <span className="text-fg-tertiary">of</span> {stats.total} <span className="text-fg-tertiary text-sm">sessions attended</span>
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Heatmap */}
        <div className="card p-8">
          <p className="text-label text-fg-tertiary mb-6">Attendance Heatmap</p>
          <div className="grid grid-cols-7 sm:grid-cols-10 md:grid-cols-14 lg:grid-cols-7 xl:grid-cols-10 gap-3">
            {history.slice().reverse().map((sess) => (
              <div 
                key={sess.id}
                title={`${new Date(sess.date).toLocaleDateString()}: ${sess.topic}`}
                className={`w-10 h-10 rounded-lg flex items-center justify-center transition-all ${
                  sess.present === true ? 'bg-success/10 border border-success/30 text-success' :
                  sess.present === false ? 'bg-danger/10 border border-danger/30 text-danger' :
                  'bg-surface-inset border border-border-subtle text-fg-tertiary opacity-40'
                }`}
              >
                {sess.present === true ? <CheckCircle size={16} /> :
                 sess.present === false ? <XCircle size={16} /> :
                 <div className="w-1.5 h-1.5 rounded-full bg-fg-tertiary" />}
              </div>
            ))}
          </div>
        </div>

        {/* History Table */}
        <div className="card p-0 overflow-hidden">
          <div className="p-6 border-b border-border-subtle bg-surface/30">
            <p className="text-label text-fg-tertiary uppercase">Recent Sessions</p>
          </div>
          <div className="max-h-[400px] overflow-y-auto divide-y divide-border-subtle no-scrollbar">
            {history.map(item => (
              <div key={item.id} className="flex items-center justify-between p-5 hover:bg-surface-raised transition-colors">
                <div>
                  <p className="text-sm font-medium text-fg-primary">{item.topic}</p>
                  <p className="text-micro text-fg-tertiary font-mono">{new Date(item.date).toLocaleDateString()}</p>
                </div>
                <div>
                  {item.present === true ? (
                    <span className="pill pill-success">Present</span>
                  ) : item.present === false ? (
                    <span className="pill pill-danger">Absent</span>
                  ) : (
                    <span className="text-micro text-fg-tertiary">N/A</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
