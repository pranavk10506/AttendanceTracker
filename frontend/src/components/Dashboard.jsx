import { useState, useEffect } from 'react';
import { Calendar, Users, CheckCircle, Clock, Activity } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { Link } from 'react-router-dom';

const StatItem = ({ label, value, loading }) => (
  <div className="flex items-center gap-4 whitespace-nowrap px-6 border-r border-border-subtle last:border-0">
    <span className="text-label text-fg-tertiary">{label}</span>
    {loading ? (
      <div className="w-16 h-8 bg-surface-raised animate-pulse rounded" />
    ) : (
      <span className="text-display-sm tabular-nums text-fg-primary">{value}</span>
    )}
  </div>
);

export default function Dashboard() {
  const { profile } = useAuth();
  const [stats, setStats] = useState({
    totalSessions: 0,
    avgAttendance: 0,
    activeStudents: 0,
    lastSession: '—',
  });
  const [todaySession, setTodaySession] = useState(null);
  const [attendanceStats, setAttendanceStats] = useState({ present: 0, total: 0, absentees: [] });
  const [recentActivity, setRecentActivity] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
    fetchTodaySession();
    fetchRecentActivity();
  }, []);

  const fetchStats = async () => {
    try {
      const { count: sessionCount } = await supabase.from('sessions').select('*', { count: 'exact', head: true });
      const { data: students } = await supabase.from('students').select('id, name').eq('is_active', true);
      const { data: lastSession } = await supabase.from('sessions').select('date').order('date', { ascending: false }).limit(1).single();
      const { data: attendanceData } = await supabase.from('attendance').select('present, student_id');
      
      const totalPresent = attendanceData?.filter(a => a.present).length || 0;
      const totalRecords = attendanceData?.length || 1;
      
      const studentStats = {};
      students?.forEach(s => {
        studentStats[s.id] = { name: s.name, present: 0, total: 0 };
      });

      attendanceData?.forEach(a => {
        if (studentStats[a.student_id]) {
          studentStats[a.student_id].total += 1;
          if (a.present) studentStats[a.student_id].present += 1;
        }
      });

      let highest = { name: '—', val: -1 };
      let lowest = { name: '—', val: 101 };

      Object.values(studentStats).forEach((s) => {
        if (s.total === 0) return;
        const pct = (s.present / s.total) * 100;
        if (pct > highest.val) highest = { name: s.name.split(' ')[0], val: pct };
        if (pct < lowest.val) lowest = { name: s.name.split(' ')[0], val: pct };
      });
      
      setStats({
        totalSessions: sessionCount || 0,
        avgAttendance: ((totalPresent / totalRecords) * 100).toFixed(1) + '%',
        activeStudents: students?.length || 0,
        lastSession: lastSession?.date ? new Date(lastSession.date).toLocaleDateString('en-GB') : '—',
        highest: highest.val >= 0 ? highest.name : '—',
        lowest: lowest.val <= 100 ? lowest.name : '—',
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const fetchTodaySession = async () => {
    const today = new Date().toISOString().split('T')[0];
    try {
      const { data: session } = await supabase.from('sessions').select('*').eq('date', today).single();
      setTodaySession(session);
      
      if (session) {
        const { data: att } = await supabase.from('attendance').select('present, students(name)').eq('session_id', session.id);
        const present = att?.filter(a => a.present).length || 0;
        const total = att?.length || 0;
        const absentees = att?.filter(a => !a.present).map(a => a.students?.name || 'Unknown Student') || [];
        setAttendanceStats({ present, total, absentees });
      }
    } catch (error) {
      console.error('Error fetching today session:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRecentActivity = async () => {
    try {
      const { data: attendanceLogs } = await supabase
        .from('attendance')
        .select('marked_at, marked_by, sessions(topic)')
        .order('marked_at', { ascending: false })
        .limit(3);
        
      const { data: importLogs } = await supabase
        .from('import_log')
        .select('uploaded_at, filename')
        .order('uploaded_at', { ascending: false })
        .limit(3);

      const combined = [
        ...(attendanceLogs?.map(l => ({ 
          type: 'attendance', 
          text: `Attendance marked for ${l.sessions?.topic}`, 
          time: l.marked_at 
        })) || []),
        ...(importLogs?.map(l => ({ 
          type: 'import', 
          text: `CSV Imported: ${l.filename}`, 
          time: l.uploaded_at 
        })) || [])
      ].sort((a, b) => new Date(b.time) - new Date(a.time)).slice(0, 5);

      setRecentActivity(combined);
    } catch (error) {
      console.error('Error fetching activity:', error);
    }
  };

  return (
    <div className="space-y-12">
      <header>
        <p className="text-label text-fg-tertiary mb-2">Overview / Dashboard</p>
        <h1 className="text-display-hero text-fg-primary mb-2">Welcome Back, {profile?.display_name}</h1>
        <p className="text-fg-secondary">The Forge AI-ML Engineering Bootcamp</p>
      </header>
      
      {/* Ticker Strip */}
      <div className="flex py-6 border-y border-border-subtle overflow-x-auto no-scrollbar">
        <StatItem label="Total Sessions" value={stats.totalSessions} loading={loading} />
        <StatItem label="Overall Attendance" value={stats.avgAttendance} loading={loading} />
        <StatItem label="Active Students" value={stats.activeStudents} loading={loading} />
        <StatItem label="Top Attendee" value={stats.highest} loading={loading} />
        <StatItem label="Needs Attention" value={stats.lowest} loading={loading} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Card 1: Today's Session */}
        <div className="card p-10 bg-surface-raised border-border-strong relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:opacity-20 transition-opacity">
            <Calendar size={120} />
          </div>
          <p className="text-label text-fg-tertiary mb-2">Today's Session</p>
          {todaySession ? (
            <>
              <h2 className="text-display-sm text-fg-primary mb-6">{todaySession.topic}</h2>
              <div className="flex gap-6 mb-8">
                <div className="pill pill-success">{todaySession.session_type}</div>
                <div className="text-fg-secondary text-sm font-mono flex items-center gap-2">
                  <Clock size={14} /> {todaySession.duration_hours} Hours
                </div>
              </div>
              <Link to="/attendance" className="btn-primary inline-flex items-center gap-2">
                Mark Attendance <CheckCircle size={18} />
              </Link>
            </>
          ) : (
            <>
              <h2 className="text-display-sm text-fg-tertiary mb-6">No Session Scheduled</h2>
              <p className="text-fg-secondary mb-8">Ready to start today's lesson?</p>
              <Link to="/attendance" className="btn-primary">Create Session</Link>
            </>
          )}
        </div>

        {/* Card 2: Today's Attendance Stats */}
        <div className="card p-10">
          <p className="text-label text-fg-tertiary mb-2">Today's Turnout</p>
          {!todaySession ? (
            <div className="h-full flex flex-col items-center justify-center text-fg-tertiary py-10">
              <Activity size={48} className="mb-4 opacity-20" />
              <p>Attendance tracking becomes active when a session is created.</p>
            </div>
          ) : (
            <div className="space-y-8 mt-4">
              <div>
                <div className="flex justify-between items-end mb-4">
                  <span className="text-display-md tabular-nums text-fg-primary">
                    {attendanceStats.present}/{attendanceStats.total || stats.activeStudents}
                  </span>
                  <span className="text-fg-secondary text-sm mb-2">Present</span>
                </div>
                <div className="w-full h-2 bg-surface-inset rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-accent-glow transition-all duration-1000" 
                    style={{ width: `${(attendanceStats.present / (attendanceStats.total || stats.activeStudents)) * 100}%` }}
                  />
                </div>
              </div>

              <div>
                <p className="text-micro text-fg-tertiary mb-3">Absentees</p>
                <div className="flex flex-wrap gap-2">
                  {attendanceStats.absentees.length > 0 ? (
                    attendanceStats.absentees.slice(0, 5).map((name, i) => (
                      <span key={i} className="pill pill-danger">{name}</span>
                    ))
                  ) : (
                    <span className="text-fg-tertiary text-sm italic">No absentees reported yet.</span>
                  )}
                  {attendanceStats.absentees.length > 5 && (
                    <span className="text-fg-tertiary text-xs py-1">+ {attendanceStats.absentees.length - 5} more</span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Card 4: Recent Activity */}
        <div className="card p-10 lg:col-span-2">
          <p className="text-label text-fg-tertiary mb-6">Recent Activity</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-6">
            {recentActivity.length > 0 ? (
              recentActivity.map((act, i) => (
                <div key={i} className="flex items-center gap-4 group cursor-default">
                  <div className={`w-2 h-2 rounded-full ${act.type === 'attendance' ? 'bg-success' : 'bg-accent-glow'} group-hover:scale-150 transition-transform`} />
                  <div className="flex-1">
                    <p className="text-sm text-fg-primary group-hover:text-accent-glow transition-colors">{act.text}</p>
                    <p className="text-micro text-fg-tertiary uppercase mt-1">
                      {new Date(act.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {new Date(act.time).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-fg-tertiary text-sm italic">No recent activity recorded.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
