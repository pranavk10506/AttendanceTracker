import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { Check, X, Save, Plus, AlertTriangle, Edit3 } from 'lucide-react';
import Modal from './Modal';

export default function MarkAttendance() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [allSessions, setAllSessions] = useState([]);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [session, setSession] = useState(null);
  const [students, setStudents] = useState([]);
  const [attendance, setAttendance] = useState({}); // { studentId: boolean }
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  
  // Create Session Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newSessionData, setNewSessionData] = useState({ topic: '', date: new Date().toISOString().split('T')[0], type: 'offline', duration: 2 });
  
  // Confirm Overwrite Modal state
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [hasExisting, setHasExisting] = useState(false);
  
  // Edit Session Modal state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editSessionData, setEditSessionData] = useState({ topic: '', session_type: 'offline', duration_hours: 2 });

  // Delete Session Modal state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  useEffect(() => {
    fetchAllSessions();
    fetchData();
  }, [selectedDate]);

  const fetchAllSessions = async () => {
    const { data } = await supabase
      .from('sessions')
      .select('*')
      .order('date', { ascending: false });
    setAllSessions(data || []);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      // 1. Fetch Students
      const { data: stds } = await supabase
        .from('students')
        .select('*')
        .eq('is_active', true)
        .order('name');
      setStudents(stds || []);

      // 2. Fetch Session for date
      const { data: sess } = await supabase
        .from('sessions')
        .select('*')
        .eq('date', selectedDate)
        .single();
      setSession(sess);

      // 3. Fetch existing attendance if session exists
      if (sess) {
        const { data: att } = await supabase
          .from('attendance')
          .select('student_id, present')
          .eq('session_id', sess.id);
        
        if (att && att.length > 0) {
          const map = {};
          att.forEach(a => map[a.student_id] = a.present);
          setAttendance(map);
          setHasExisting(true);
        } else {
          setAttendance({});
          setHasExisting(false);
        }
      } else {
        setAttendance({});
        setHasExisting(false);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = (id) => {
    setAttendance(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const selectAll = (status) => {
    const map = {};
    students.forEach(s => map[s.id] = status);
    setAttendance(map);
  };

  const handleCreateSession = async () => {
    try {
      const { data, error } = await supabase
        .from('sessions')
        .insert({
          date: newSessionData.date,
          topic: newSessionData.topic,
          month_number: 4, 
          duration_hours: newSessionData.duration,
          session_type: newSessionData.type
        })
        .select()
        .single();
      
      if (error) throw error;
      
      fetchAllSessions();
      setSelectedDate(newSessionData.date);
      setSession(data);
      setIsModalOpen(false);
      setNewSessionData({ topic: '', date: new Date().toISOString().split('T')[0], type: 'offline', duration: 2 });
    } catch (error) {
      if (error.code === '23505') {
        alert("A session for this date already exists! Please select it from the 'History' sidebar on the left.");
      } else {
        alert(error.message);
      }
    }
  };

  const handleDeleteSession = async () => {
    setDeleting(true);
    try {
      // 1. Delete associated attendance first (if not cascading)
      await supabase.from('attendance').delete().eq('session_id', session.id);
      
      // 2. Delete session
      const { error } = await supabase.from('sessions').delete().eq('id', session.id);
      if (error) throw error;

      await fetchAllSessions();
      setSession(null);
      setIsDeleteModalOpen(false);
    } catch (error) {
      alert(error.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleUpdateSession = async () => {
    try {
      const { data, error } = await supabase
        .from('sessions')
        .update(editSessionData)
        .eq('id', session.id)
        .select()
        .single();
      
      if (error) throw error;
      setSession(data);
      setIsEditModalOpen(false);
    } catch (error) {
      alert(error.message);
    }
  };

  const handleSaveClick = () => {
    setIsConfirmOpen(true);
  };

  const executeSave = async () => {
    setSaving(true);
    try {
      const rows = students.map(s => ({
        student_id: s.id,
        session_id: session.id,
        present: !!attendance[s.id],
        marked_by: profile?.display_name || 'Mentor'
      }));

      const { error } = await supabase
        .from('attendance')
        .upsert(rows, { onConflict: 'student_id,session_id' });

      if (error) throw error;
      
      navigate('/');
    } catch (error) {
      alert(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-4 gap-8">
      {/* Left Sidebar: Session List */}
      <aside className="lg:col-span-1 space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-h3 text-fg-primary">History</h2>
          <button 
            onClick={() => setIsModalOpen(true)}
            className="p-1.5 bg-accent-glow/10 text-accent-glow rounded-lg hover:bg-accent-glow/20 transition-colors"
          >
            <Plus size={20} />
          </button>
        </div>
        
        <div className="space-y-3 max-h-[calc(100vh-250px)] overflow-y-auto pr-2 custom-scrollbar">
          {allSessions.map(s => (
            <button
              key={s.id}
              onClick={() => setSelectedDate(s.date)}
              className={`w-full text-left p-4 rounded-xl border transition-all ${
                selectedDate === s.date 
                  ? 'bg-surface-raised border-accent-glow/50 shadow-lg shadow-accent-glow/5' 
                  : 'bg-surface/50 border-border-subtle hover:border-fg-tertiary'
              }`}
            >
              <p className="text-micro text-fg-tertiary mb-1">{s.date}</p>
              <p className={`text-sm font-medium line-clamp-1 ${selectedDate === s.date ? 'text-fg-primary' : 'text-fg-secondary'}`}>
                {s.topic}
              </p>
            </button>
          ))}
          {allSessions.length === 0 && (
            <p className="text-xs text-fg-tertiary italic text-center py-8">No sessions yet</p>
          )}
        </div>
      </aside>

      {/* Main Content: Marking Area */}
      <div className="lg:col-span-3 space-y-8">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <p className="text-label text-fg-tertiary mb-2">Activity / Attendance</p>
            <h1 className="text-display-lg text-fg-primary">Mark Attendance</h1>
          </div>
          
          <div className="flex items-center gap-4 bg-surface rounded-xl p-2 border border-border-subtle shadow-sm">
            <span className="text-xs text-fg-tertiary pl-3">Active Date:</span>
            <input 
              type="date" 
              value={selectedDate}
              max={new Date().toISOString().split('T')[0]}
              min="2025-08-04"
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-fg-primary focus:outline-none px-3 font-mono text-sm"
            />
          </div>
        </header>

      {/* Session Info / Create */}
        <div className="card p-8 border-accent-glow/20 bg-surface-raised/30">
          {!session ? (
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-warning/10 text-warning flex items-center justify-center">
                  <AlertTriangle size={24} />
                </div>
                <div>
                  <h3 className="text-h3 text-fg-primary">No session on this date</h3>
                  <p className="text-sm text-fg-secondary">Create a session for {selectedDate} to start marking.</p>
                </div>
              </div>
              <button 
                onClick={() => {
                  setNewSessionData({ ...newSessionData, date: selectedDate });
                  setIsModalOpen(true);
                }}
                className="btn-primary"
              >
                Create Session
              </button>
            </div>
          ) : (
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="flex-1">
                <p className="text-micro text-fg-tertiary mb-1">Current Session</p>
                <h3 className="text-h3 text-fg-primary">{session.topic}</h3>
                <div className="flex items-center gap-4 mt-3">
                  <div className="pill pill-success">{session.session_type}</div>
                  <div className="pill bg-surface-inset text-fg-tertiary border border-border-default">{session.duration_hours}h</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => {
                    setEditSessionData({ topic: session.topic, session_type: session.session_type, duration_hours: session.duration_hours });
                    setIsEditModalOpen(true);
                  }}
                  className="p-3 bg-surface-inset text-fg-tertiary hover:text-accent-glow rounded-xl border border-border-subtle transition-all"
                  title="Edit Details"
                >
                  <Edit3 size={20} />
                </button>
                <button 
                  onClick={() => setIsDeleteModalOpen(true)}
                  className="p-3 bg-danger/10 text-danger hover:bg-danger/20 rounded-xl border border-danger/20 transition-all"
                  title="Delete Session"
                >
                  <X size={20} />
                </button>
              </div>
            </div>
          )}
        </div>

      {/* Student List */}
      {session && (
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between p-6 border-b border-border-subtle bg-surface/30">
            <p className="text-label text-fg-secondary">{students.length} Students Active</p>
            <div className="flex gap-2">
              <button 
                onClick={() => selectAll(true)}
                className="text-micro text-success hover:bg-success/10 px-3 py-1.5 rounded transition-colors"
              >
                All Present
              </button>
              <button 
                onClick={() => selectAll(false)}
                className="text-micro text-danger hover:bg-danger/10 px-3 py-1.5 rounded transition-colors"
              >
                All Absent
              </button>
            </div>
          </div>

          <div className="divide-y divide-border-subtle">
            {students.map(student => (
              <div 
                key={student.id}
                onClick={() => handleToggle(student.id)}
                className="flex items-center gap-6 p-5 hover:bg-surface-raised cursor-pointer transition-colors group"
              >
                <div className={`w-6 h-6 rounded-md border flex items-center justify-center transition-all ${
                  attendance[student.id] 
                    ? 'bg-success border-success text-void' 
                    : 'border-border-strong group-hover:border-fg-tertiary'
                }`}>
                  {attendance[student.id] && <Check size={18} strokeWidth={3} />}
                </div>
                
                <div className="flex-1">
                  <p className="font-medium text-fg-primary">{student.name}</p>
                  <p className="text-xs font-mono text-fg-tertiary">{student.usn}</p>
                </div>
                
                <div className="text-micro text-fg-tertiary bg-surface-inset px-2 py-1 rounded">
                  {student.branch_code}
                </div>
              </div>
            ))}
          </div>

          <div className="p-8 bg-surface-raised/50 flex items-center justify-between">
            <div className="flex items-baseline gap-2">
              <span className="text-display-sm text-fg-primary tabular-nums">
                {Object.values(attendance).filter(Boolean).length}
              </span>
              <span className="text-fg-tertiary text-sm">Present</span>
            </div>
            
            <button 
              onClick={handleSaveClick}
              disabled={saving}
              className="btn-primary min-w-[160px] flex items-center justify-center gap-2 h-12"
            >
              {saving ? 'Saving...' : (
                <>
                  <Save size={18} /> {hasExisting ? 'Update Record' : 'Save Attendance'}
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Modal: Create Session */}
      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)}
        title="Create Session"
        actions={
          <button 
            onClick={handleCreateSession}
            disabled={!newSessionData.topic || !newSessionData.date}
            className="btn-primary"
          >
            Create Session
          </button>
        }
      >
        <div className="space-y-6">
          <div>
            <label className="text-label text-fg-secondary block mb-2">Session Date</label>
            <input 
              type="date" 
              value={newSessionData.date}
              onChange={(e) => setNewSessionData({...newSessionData, date: e.target.value})}
              className="w-full bg-surface-inset border border-border-default rounded-lg px-4 py-3 text-fg-primary focus:outline-none focus:border-accent-glow"
            />
          </div>
          <div>
            <label className="text-label text-fg-secondary block mb-2">Session Topic</label>
            <input 
              type="text" 
              value={newSessionData.topic}
              onChange={(e) => setNewSessionData({...newSessionData, topic: e.target.value})}
              placeholder="e.g. pgvector RAG implementation"
              className="w-full bg-surface-inset border border-border-default rounded-lg px-4 py-3 text-fg-primary focus:outline-none focus:border-accent-glow"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-label text-fg-secondary block mb-2">Type</label>
              <select 
                value={newSessionData.type}
                onChange={(e) => setNewSessionData({...newSessionData, type: e.target.value})}
                className="w-full bg-surface-inset border border-border-default rounded-lg px-4 py-3 text-fg-primary"
              >
                <option value="offline">Offline</option>
                <option value="online">Online</option>
              </select>
            </div>
            <div>
              <label className="text-label text-fg-secondary block mb-2">Duration (H)</label>
              <input 
                type="number" 
                step="0.5"
                value={newSessionData.duration}
                onChange={(e) => setNewSessionData({...newSessionData, duration: parseFloat(e.target.value)})}
                className="w-full bg-surface-inset border border-border-default rounded-lg px-4 py-3 text-fg-primary"
              />
            </div>
          </div>
        </div>
      </Modal>

      {/* Modal: Edit Session */}
      <Modal 
        isOpen={isEditModalOpen} 
        onClose={() => setIsEditModalOpen(false)}
        title="Edit Session Details"
        actions={
          <button 
            onClick={handleUpdateSession}
            className="btn-primary"
          >
            Update Session
          </button>
        }
      >
        <div className="space-y-6">
          <div>
            <label className="text-label text-fg-secondary block mb-2">Session Topic</label>
            <input 
              type="text" 
              value={editSessionData.topic}
              onChange={(e) => setEditSessionData({...editSessionData, topic: e.target.value})}
              className="w-full bg-surface-inset border border-border-default rounded-lg px-4 py-3 text-fg-primary focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-label text-fg-secondary block mb-2">Type</label>
              <select 
                value={editSessionData.session_type}
                onChange={(e) => setEditSessionData({...editSessionData, session_type: e.target.value})}
                className="w-full bg-surface-inset border border-border-default rounded-lg px-4 py-3 text-fg-primary focus:outline-none"
              >
                <option value="offline">Offline</option>
                <option value="online">Online</option>
                <option value="recorded">Recorded</option>
              </select>
            </div>
            <div>
              <label className="text-label text-fg-secondary block mb-2">Duration (Hours)</label>
              <input 
                type="number" 
                step="0.5"
                value={editSessionData.duration_hours}
                onChange={(e) => setEditSessionData({...editSessionData, duration_hours: parseFloat(e.target.value)})}
                className="w-full bg-surface-inset border border-border-default rounded-lg px-4 py-3 text-fg-primary focus:outline-none"
              />
            </div>
          </div>
        </div>
      </Modal>

      {/* Modal: Confirm Overwrite */}
      <Modal 
        isOpen={isConfirmOpen} 
        onClose={() => setIsConfirmOpen(false)}
        title="Confirm Update"
        actions={
          <div className="flex gap-3">
            <button onClick={() => setIsConfirmOpen(false)} className="btn-secondary">Cancel</button>
            <button onClick={() => { setIsConfirmOpen(false); executeSave(); }} className="btn-primary bg-danger text-fg-primary border-0 hover:bg-danger/90">Overwrite</button>
          </div>
        }
      >
        <div className="flex items-center gap-4 text-accent-glow mb-4">
          <AlertTriangle size={32} />
          <h3 className="text-h3">{hasExisting ? 'Confirm Update' : 'Confirm Save'}</h3>
        </div>
        <p className="text-fg-secondary leading-relaxed">
          {hasExisting 
            ? 'Attendance has already been marked for this session. Saving now will overwrite the previous record.' 
            : 'Are you sure you want to save the attendance for this session? This will create a permanent record in the system.'}
        </p>
      </Modal>
      {/* Modal: Delete Session */}
      <Modal 
        isOpen={isDeleteModalOpen} 
        onClose={() => setIsDeleteModalOpen(false)}
        title="Delete Session"
        actions={
          <div className="flex gap-3">
            <button onClick={() => setIsDeleteModalOpen(false)} className="btn-secondary">Cancel</button>
            <button 
              onClick={handleDeleteSession} 
              disabled={deleting}
              className="btn-primary bg-danger text-fg-primary border-0 hover:bg-danger/90"
            >
              {deleting ? 'Deleting...' : 'Delete Permanently'}
            </button>
          </div>
        }
      >
        <div className="flex items-center gap-4 text-danger mb-4">
          <AlertTriangle size={32} />
          <h3 className="text-h3">Warning: Irreversible Action</h3>
        </div>
        <p className="text-fg-secondary leading-relaxed">
          You are about to delete the session <strong>"{session?.topic}"</strong> and ALL associated attendance records for all students. This data cannot be recovered.
        </p>
      </Modal>
      </div>
    </div>
  );
}
