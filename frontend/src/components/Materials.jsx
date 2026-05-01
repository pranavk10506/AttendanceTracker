import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { Search, Plus, ExternalLink, Video, FileText, Link as LinkIcon, BookOpen, Trash2 } from 'lucide-react';
import Modal from './Modal';

const TypeIcon = ({ type }) => {
  switch (type) {
    case 'recording': return <Video size={16} />;
    case 'slides': return <FileText size={16} />;
    case 'document': return <BookOpen size={16} />;
    default: return <LinkIcon size={16} />;
  }
};

export default function Materials() {
  const { profile } = useAuth();
  const [materials, setMaterials] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newMaterial, setNewMaterial] = useState({
    session_id: '',
    title: '',
    type: 'slides',
    url: '',
    description: ''
  });
  
  const [deleteId, setDeleteId] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data: mats } = await supabase.from('materials').select('*, sessions(topic, date, month_number)');
      const { data: sess } = await supabase.from('sessions').select('*').order('date', { ascending: false });
      
      setMaterials(mats || []);
      setSessions(sess || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddMaterial = async () => {
    try {
      if (!newMaterial.url.startsWith('http://') && !newMaterial.url.startsWith('https://')) {
        throw new Error('Please enter a valid URL starting with http:// or https://');
      }
      
      const { error } = await supabase.from('materials').insert(newMaterial);
      if (error) throw error;
      
      setIsModalOpen(false);
      setNewMaterial({ session_id: '', title: '', type: 'slides', url: '', description: '' });
      fetchData();
    } catch (error) {
      alert(error.message);
    }
  };

  const handleDeleteRequest = (id) => {
    setDeleteId(id);
  };

  const confirmDelete = async () => {
    try {
      const { error } = await supabase.from('materials').delete().eq('id', deleteId);
      if (error) throw error;
      setDeleteId(null);
      fetchData();
    } catch (error) {
      alert(error.message);
    }
  };

  const filteredMaterials = materials.filter(m => {
    const matchesSearch = m.title.toLowerCase().includes(search.toLowerCase()) || 
                         m.sessions?.topic.toLowerCase().includes(search.toLowerCase());
    const matchesMonth = monthFilter === 'all' || m.sessions?.month_number.toString() === monthFilter;
    return matchesSearch && matchesMonth;
  });

  // Group by session
  const grouped = filteredMaterials.reduce((acc, m) => {
    const sid = m.session_id;
    if (!acc[sid]) acc[sid] = { 
      session: m.sessions, 
      items: [] 
    };
    acc[sid].items.push(m);
    return acc;
  }, {});

  return (
    <div className="space-y-12">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <p className="text-label text-fg-tertiary mb-2">Resources / Library</p>
          <h1 className="text-display-lg text-fg-primary">Materials Library</h1>
        </div>
        
        {profile?.role === 'mentor' && (
          <button 
            onClick={() => setIsModalOpen(true)}
            className="btn-primary flex items-center gap-2"
          >
            <Plus size={18} /> Add Material
          </button>
        )}
      </header>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-tertiary" size={18} />
          <input 
            type="text" 
            placeholder="Search topics or resource titles..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-surface-inset border border-border-default rounded-lg pl-10 pr-4 py-3 text-fg-primary focus:outline-none focus:border-accent-glow transition-all"
          />
        </div>
        
        <select 
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          className="bg-surface-inset border border-border-default rounded-lg px-4 py-3 text-fg-primary focus:outline-none focus:border-accent-glow"
        >
          <option value="all">All Months</option>
          <option value="4">Month 4</option>
          <option value="5">Month 5</option>
          <option value="6">Month 6</option>
        </select>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
        {Object.values(grouped).map(({ session, items }) => (
          <div key={session.topic} className="card p-0 overflow-hidden flex flex-col">
            <div className="p-6 border-b border-border-subtle bg-surface/30">
              <p className="text-micro text-fg-tertiary mb-1 uppercase tracking-widest">
                {new Date(session.date).toLocaleDateString('en-GB')} • Month {session.month_number}
              </p>
              <h3 className="text-h3 text-fg-primary leading-snug">{session.topic}</h3>
            </div>
            
            <div className="flex-1 p-4 space-y-2">
              {items.map(item => (
                <div key={item.id} className="flex items-center gap-3 p-3 rounded-lg hover:bg-surface-raised group transition-colors">
                  <div className="w-8 h-8 rounded bg-surface-inset flex items-center justify-center text-fg-tertiary group-hover:text-accent-glow">
                    <TypeIcon type={item.type} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-fg-primary truncate">{item.title}</p>
                    <p className="text-micro text-fg-tertiary truncate">{item.description || 'No description'}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <a 
                      href={item.url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="p-2 text-fg-tertiary hover:text-accent-glow transition-colors"
                      title="Open Link"
                    >
                      <ExternalLink size={16} />
                    </a>
                    {profile?.role === 'mentor' && (
                      <button 
                        onClick={() => handleDeleteRequest(item.id)}
                        className="p-2 text-fg-tertiary hover:text-danger transition-colors opacity-0 group-hover:opacity-100"
                        title="Delete"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
        
        {Object.keys(grouped).length === 0 && !loading && (
          <div className="col-span-full py-20 text-center card bg-surface/20 border-dashed border-border-default">
            <BookOpen size={48} className="mx-auto mb-4 opacity-10" />
            <p className="text-fg-tertiary">No materials found matching your filters.</p>
          </div>
        )}
      </div>

      {/* Modal: Add Material */}
      <Modal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Add Material"
        actions={
          <button onClick={handleAddMaterial} className="btn-primary" disabled={!newMaterial.session_id || !newMaterial.url || !newMaterial.title}>
            Save Material
          </button>
        }
      >
        <div className="space-y-6">
          <div>
            <label className="text-label text-fg-secondary block mb-2">Select Session</label>
            <select 
              value={newMaterial.session_id}
              onChange={(e) => setNewMaterial({...newMaterial, session_id: e.target.value})}
              className="w-full bg-surface-inset border border-border-default rounded-lg px-4 py-3 text-fg-primary focus:outline-none focus:border-accent-glow"
            >
              <option value="">Select a session...</option>
              {sessions.map(s => (
                <option key={s.id} value={s.id}>{new Date(s.date).toLocaleDateString()} - {s.topic}</option>
              ))}
            </select>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-label text-fg-secondary block mb-2">Title</label>
              <input 
                type="text" 
                value={newMaterial.title}
                onChange={(e) => setNewMaterial({...newMaterial, title: e.target.value})}
                placeholder="Slide Deck v1"
                className="w-full bg-surface-inset border border-border-default rounded-lg px-4 py-3 text-fg-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="text-label text-fg-secondary block mb-2">Type</label>
              <select 
                value={newMaterial.type}
                onChange={(e) => setNewMaterial({...newMaterial, type: e.target.value})}
                className="w-full bg-surface-inset border border-border-default rounded-lg px-4 py-3 text-fg-primary focus:outline-none"
              >
                <option value="slides">Slides</option>
                <option value="recording">Recording</option>
                <option value="document">Document</option>
                <option value="link">Link</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-label text-fg-secondary block mb-2">URL</label>
            <input 
              type="url" 
              value={newMaterial.url}
              onChange={(e) => setNewMaterial({...newMaterial, url: e.target.value})}
              placeholder="https://drive.google.com/..."
              className="w-full bg-surface-inset border border-border-default rounded-lg px-4 py-3 text-fg-primary focus:outline-none"
            />
          </div>
        </div>
      </Modal>

      {/* Modal: Confirm Delete */}
      <Modal 
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        title="Delete Material"
        actions={
          <div className="flex gap-3">
            <button onClick={() => setDeleteId(null)} className="btn-secondary">Cancel</button>
            <button onClick={confirmDelete} className="btn-primary bg-danger text-fg-primary border-0 hover:bg-danger/90">Delete Forever</button>
          </div>
        }
      >
        <div className="flex items-center gap-4 text-danger mb-4">
          <Trash2 size={32} />
          <h3 className="text-h3">Are you absolutely sure?</h3>
        </div>
        <p className="text-fg-secondary leading-relaxed">
          This material will be removed from the library for everyone. This action cannot be undone.
        </p>
      </Modal>
    </div>
  );
}
