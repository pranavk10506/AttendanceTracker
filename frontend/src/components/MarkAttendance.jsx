import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { Check, X, Save, Plus, AlertTriangle, Edit3 } from 'lucide-react';
import Modal from './Modal';

export default function MarkAttendance() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [session, setSession] = useState(null);
  const [students, setStudents] = useState([]);
  const [attendance, setAttendance] = useState({}); // { studentId: boolean }
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  // Create Session Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTopic, setNewTopic] = useState('');
  
  // Confirm Overwrite Modal state
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [hasExisting, setHasExisting] = useState(false);
  
  // Edit Session Modal state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editSessionData, setEditSessionData] = useState({ topic: '', session_type: 'offline', duration_hours: 2 });

  useEffect(() => {
    fetchData();
  }, [selectedDate]);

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
          date: selectedDate,
          topic: newTopic,
          month_number: 4, // Default or compute from date
          duration_hours: 2.0,
          session_type: 'offline'
        })
        .select()
        .single();
      
      if (error) throw error;
      setSession(data);
      setIsModalOpen(false);
    } catch (error) {
      alert(error.message);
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
    <div className="max-w-4xl mx-auto space-y-12">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <p className="text-label text-fg-tertiary mb-2">Activity / Attendance</p>
          <h1 className="text-display-lg text-fg-primary">Mark Attendance</h1>
        </div>
        
        <div className="flex items-center gap-4 bg-surface rounded-xl p-2 border border-border-subtle">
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
      <div className="card p-8 border-accent-glow/20">
        {!session ? (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-warning/10 text-warning flex items-center justify-center">
                <Plus size={24} />
              </div>
              <div>
                <h3 className="text-h3 text-fg-primary">No session found for this date</h3>
                <p className="text-sm text-fg-secondary">You need to create a session before marking attendance.</p>
              </div>
            </div>
            <button 
              onClick={() => setIsModalOpen(true)}
              className="btn-primary"
            >
              Create Session
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <div>
              <p className="text-micro text-fg-tertiary mb-1">Session Topic</p>
              <h3 className="text-h3 text-fg-primary">{session.topic}</h3>
            </div>
            <div className="flex items-center gap-4">
              <div className="pill pill-success">{session.session_type}</div>
              <div className="pill bg-surface-inset text-fg-tertiary border border-border-default">{session.duration_hours}h</div>
              <button 
                onClick={() => {
                  setEditSessionData({ topic: session.topic, session_type: session.session_type, duration_hours: session.duration_hours });
                  setIsEditModalOpen(true);
                }}
                className="p-2 text-fg-tertiary hover:text-accent-glow transition-colors"
              >
                <Edit3 size={18} />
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
            disabled={!newTopic}
            className="btn-primary"
          >
            Create Session
          </button>
        }
      >
        <div className="space-y-6">
          <div>
            <label className="text-label text-fg-secondary block mb-2">Session Topic</label>
            <input 
              type="text" 
              value={newTopic}
              onChange={(e) => setNewTopic(e.target.value)}
              placeholder="e.g. pgvector RAG implementation"
              className="w-full bg-surface-inset border border-border-default rounded-lg px-4 py-3 text-fg-primary focus:outline-none focus:border-accent-glow transition-all"
            />
          </div>
          <p className="text-xs text-fg-tertiary leading-relaxed">
            New sessions default to 2.0 hours offline. You can edit these details in the Materials section later.
          </p>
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
    </div>
  );
}
