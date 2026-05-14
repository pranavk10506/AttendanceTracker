import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Search, User, TrendingUp, Calendar as CalendarIcon, CheckCircle, XCircle, Activity, Trash2 } from 'lucide-react';

export default function StudentHistory() {
  const [students, setStudents] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [history, setHistory] = useState([]);
  const [stats, setStats] = useState({ total: 0, attended: 0, percent: 0 });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStudents();
  }, []);

  useEffect(() => {
    if (selectedStudent) {
      fetchHistory(selectedStudent.id);
    }
  }, [selectedStudent]);

  const fetchStudents = async () => {
    try {
      const { data } = await supabase.from('students').select('*').order('name');
      setStudents(data || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteStudent = async (e, studentId, studentName) => {
    e.stopPropagation(); // Prevent selecting the student when clicking delete
    if (window.confirm(`Are you sure you want to delete student "${studentName}"? This action cannot be undone.`)) {
      try {
        setLoading(true);
        // 1. Delete dependent attendance records first
        const { error: attError } = await supabase.from('attendance').delete().eq('student_id', studentId);
        if (attError) throw attError;

        // 2. Delete the student record
        const { error } = await supabase.from('students').delete().eq('id', studentId);
        if (error) throw error;
        
        setStudents(students.filter(s => s.id !== studentId));
        if (selectedStudent?.id === studentId) {
          setSelectedStudent(null);
        }
      } catch (error) {
        console.error('Error deleting student:', error);
        alert('Failed to delete student. There might be linked records preventing deletion.');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleDeleteAllStudents = async () => {
    if (window.confirm('WARNING: Are you sure you want to delete ALL students? This will permanently remove all student records and their attendance history. This action cannot be undone.')) {
      try {
        setLoading(true);
        // 1. Delete all attendance records
        const { error: attError } = await supabase.from('attendance').delete().neq('id', 0);
        if (attError) throw attError;

        // 2. Delete all students
        const { error } = await supabase.from('students').delete().neq('id', 0);
        if (error) throw error;
        
        setStudents([]);
        setSelectedStudent(null);
        setHistory([]);
      } catch (error) {
        console.error('Error deleting all students:', error);
        alert('Failed to delete all students.');
      } finally {
        setLoading(false);
      }
    }
  };

  const fetchHistory = async (studentId) => {
    try {
      // Fetch all sessions and attendance for this student
      const { data: sess } = await supabase.from('sessions').select('*').order('date', { ascending: false });
      const { data: att } = await supabase.from('attendance').select('*').eq('student_id', studentId);

      const attMap = {};
      att?.forEach(a => attMap[a.session_id] = a.present);

      const combined = sess?.map(s => ({
        ...s,
        present: attMap[s.id] !== undefined ? attMap[s.id] : null
      })) || [];

      setHistory(combined);
      
      // Calculate Streaks
      let currentStreak = 0;
      let maxStreak = 0;
      let tempStreak = 0;
      
      const ascHistory = [...combined].reverse();
      ascHistory.forEach(s => {
        if (s.present === true) {
          tempStreak++;
          if (tempStreak > maxStreak) maxStreak = tempStreak;
        } else if (s.present === false) {
          tempStreak = 0;
        }
      });

      for (const s of combined) {
        if (s.present === true) currentStreak++;
        else if (s.present === false) break;
      }
      
      const attended = att?.filter(a => a.present).length || 0;
      const total = att?.length || 0;
      setStats({
        total,
        attended,
        percent: total > 0 ? ((attended / total) * 100).toFixed(1) : 0,
        currentStreak,
        maxStreak
      });
    } catch (error) {
      console.error(error);
    }
  };

  const groupedByMonth = history.reduce((acc, curr) => {
    const m = curr.month_number;
    if (!acc[m]) acc[m] = [];
    acc[m].push(curr);
    return acc;
  }, {});

  const filteredStudents = students.filter(s => 
    s.name.toLowerCase().includes(search.toLowerCase()) || 
    s.usn.toLowerCase().includes(search.toLowerCase())
  );

  const getStatusColor = (percent) => {
    if (percent >= 75) return 'text-success';
    if (percent >= 60) return 'text-warning';
    return 'text-danger';
  };

  return (
    <div className="space-y-12">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-label text-fg-tertiary mb-2">Analysis / History</p>
          <h1 className="text-display-lg text-fg-primary">Student Records</h1>
        </div>
        {students.length > 0 && (
          <button 
            onClick={handleDeleteAllStudents}
            className="btn-ghost text-danger border-danger/20 hover:bg-danger/10 flex items-center gap-2 text-sm py-2"
          >
            <Trash2 size={16} />
            Delete All Students
          </button>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: Student Selector */}
        <div className="card h-[calc(100vh-300px)] flex flex-col p-0 overflow-hidden">
          <div className="p-6 border-b border-border-subtle bg-surface/30">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-tertiary" size={16} />
              <input 
                type="text" 
                placeholder="Search USN or name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-surface-inset border border-border-default rounded-lg pl-10 pr-4 py-2.5 text-sm text-fg-primary focus:outline-none focus:border-accent-glow transition-all"
              />
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto divide-y divide-border-subtle no-scrollbar">
            {filteredStudents.map(student => (
              <div 
                key={student.id}
                onClick={() => setSelectedStudent(student)}
                className={`w-full flex items-center justify-between p-4 hover:bg-surface-raised transition-colors cursor-pointer group ${
                  selectedStudent?.id === student.id ? 'bg-surface-raised border-l-2 border-accent-glow' : ''
                }`}
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-surface flex items-center justify-center text-fg-tertiary shrink-0">
                    <User size={20} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-fg-primary truncate">{student.name}</p>
                    <p className="text-micro text-fg-tertiary">{student.usn}</p>
                  </div>
                </div>
                <button
                  onClick={(e) => handleDeleteStudent(e, student.id, student.name)}
                  className="p-2 text-fg-tertiary hover:text-danger hover:bg-danger/10 rounded-lg transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100"
                  title="Delete Student"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Right: History View */}
        <div className="lg:col-span-2 space-y-8">
          {!selectedStudent ? (
            <div className="card h-full flex flex-col items-center justify-center text-fg-tertiary py-20 text-center">
              <TrendingUp size={64} className="mb-6 opacity-10" />
              <h3 className="text-h3 mb-2">Select a student</h3>
              <p className="max-w-xs mx-auto">Choose a student from the list to view their attendance history and performance metrics.</p>
            </div>
          ) : (
            <>
              {/* Profile Card */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="card p-8 flex flex-col justify-between">
                  <div>
                    <p className="text-label text-fg-tertiary mb-4">Student Profile</p>
                    <h2 className="text-display-sm text-fg-primary mb-1">{selectedStudent.name}</h2>
                    <p className="text-fg-secondary font-mono text-sm mb-4">{selectedStudent.usn}</p>
                    <div className="flex gap-3">
                      <div className="pill bg-surface-inset text-fg-tertiary border border-border-default">{selectedStudent.branch_code}</div>
                      <div className="pill bg-surface-inset text-fg-tertiary border border-border-default">{selectedStudent.batch}</div>
                    </div>
                  </div>
                </div>

                <div className="card p-8 bg-surface-raised border-border-strong relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-10 transition-opacity">
                    <Activity size={100} />
                  </div>
                  <p className="text-label text-fg-tertiary mb-2">Program Health</p>
                  <div className={`text-display-md tabular-nums ${getStatusColor(stats.percent)} mb-2`}>
                    {stats.percent}%
                  </div>
                  <p className="text-fg-secondary text-sm mb-4">
                    Attended {stats.attended} of {stats.total} sessions
                  </p>
                  
                  <div className="grid grid-cols-2 gap-4 mt-auto pt-4 border-t border-border-subtle">
                    <div>
                      <p className="text-micro text-fg-tertiary uppercase mb-1">Current Streak</p>
                      <p className="text-xl tabular-nums text-fg-primary">{stats.currentStreak} 🔥</p>
                    </div>
                    <div>
                      <p className="text-micro text-fg-tertiary uppercase mb-1">Longest Streak</p>
                      <p className="text-xl tabular-nums text-fg-primary">{stats.maxStreak}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Heatmap Grid */}
              <div className="card p-8">
                <p className="text-label text-fg-tertiary mb-6">Attendance Heatmap</p>
                <div className="grid grid-cols-7 sm:grid-cols-10 md:grid-cols-14 lg:grid-cols-7 xl:grid-cols-14 gap-3">
                  {history.slice().reverse().map((sess, i) => (
                    <div 
                      key={sess.id}
                      title={`${new Date(sess.date).toLocaleDateString()}: ${sess.topic}`}
                      className={`w-10 h-10 rounded-lg flex items-center justify-center transition-all cursor-help ${
                        sess.present === true ? 'bg-success/10 border border-success/30 text-success shadow-[0_0_10px_rgba(16,185,129,0.1)]' :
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
                <div className="mt-8 flex gap-6 text-micro text-fg-tertiary">
                  <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-sm bg-success/20 border border-success/40" /> Present</div>
                  <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-sm bg-danger/20 border border-danger/40" /> Absent</div>
                  <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-sm bg-surface-inset border border-border-default" /> No Record</div>
                </div>
              </div>

              {/* Monthly Breakdown */}
              <div className="space-y-4">
                {Object.keys(groupedByMonth).sort((a,b) => b-a).map(m => {
                  const items = groupedByMonth[m];
                  const attended = items.filter(i => i.present).length;
                  const total = items.filter(i => i.present !== null).length;
                  const pct = total > 0 ? Math.round((attended / total) * 100) : 0;
                  
                  return (
                    <details key={m} className="card p-0 overflow-hidden group" open={m === Object.keys(groupedByMonth).sort((a,b) => b-a)[0]}>
                      <summary className="p-6 cursor-pointer flex items-center justify-between list-none hover:bg-surface/30">
                        <div className="flex items-center gap-4">
                          <h3 className="text-h3 text-fg-primary">Month {m}</h3>
                          <span className="pill bg-surface-inset text-fg-tertiary border border-border-default">
                            {attended}/{total} Sessions ({pct}%)
                          </span>
                        </div>
                        <div className="text-fg-tertiary group-open:rotate-180 transition-transform">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6"/></svg>
                        </div>
                      </summary>
                      <div className="p-0 border-t border-border-subtle overflow-x-auto">
                        <table className="w-full text-left border-collapse min-w-[600px]">
                          <thead>
                            <tr className="bg-surface/30 border-b border-border-subtle">
                              <th className="px-6 py-4 text-label text-fg-tertiary">Date</th>
                              <th className="px-6 py-4 text-label text-fg-tertiary">Topic</th>
                              <th className="px-6 py-4 text-label text-fg-tertiary">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border-subtle">
                            {items.map(item => (
                              <tr key={item.id} className="hover:bg-surface-raised transition-colors group-row">
                                <td className="px-6 py-4 text-sm font-mono text-fg-secondary">
                                  {new Date(item.date).toLocaleDateString('en-GB')}
                                </td>
                                <td className="px-6 py-4 text-sm text-fg-primary font-medium">{item.topic}</td>
                                <td className="px-6 py-4">
                                  {item.present === true ? (
                                    <span className="pill pill-success">Present</span>
                                  ) : item.present === false ? (
                                    <span className="pill pill-danger">Absent</span>
                                  ) : (
                                    <span className="text-micro text-fg-tertiary uppercase tracking-widest">N/A</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </details>
                  )
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
