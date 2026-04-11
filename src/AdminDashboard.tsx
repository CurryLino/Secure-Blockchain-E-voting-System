import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, Plus, Clock, Play, Pause, Trash2, BarChart3, ChevronDown, ChevronUp, AlertCircle, CheckCircle2 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell 
} from 'recharts';
import { Card } from './components/Card';
import { Button } from './components/Button';
import { cn } from './utils';
import type { Election, Position, Candidate } from './types';

const COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899', '#f43f5e'];

interface PositionForm {
  title: string;
  candidates: Array<{ name: string; pictureUrl?: string; manifesto?: string; assistantName?: string; assistantPictureUrl?: string }>;
}

const AdminDashboard: React.FC = () => {
  const [elections, setElections] = useState<Election[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [createFormOpen, setCreateFormOpen] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    startDate: new Date(Date.now() + 3600000).toISOString().slice(0, 16), // 1h from now
    endDate: new Date(Date.now() + 24 * 3600000).toISOString().slice(0, 16), // 24h
    positions: [{ title: '', candidates: [{ name: '' }, { name: '' }] }] as PositionForm[]
  });
  const [viewEnded, setViewEnded] = useState(false);

  const formatDuration = (ms: number) => {
    if (ms < 0) return 'Ended';
    const seconds = Math.floor((ms / 1000) % 60);
    const minutes = Math.floor((ms / (1000 * 60)) % 60);
    const hours = Math.floor((ms / (1000 * 60 * 60)) % 24);
    const days = Math.floor(ms / (1000 * 60 * 60 * 24));
    const parts = [];
    if (days) parts.push(`${days}d`);
    if (hours) parts.push(`${hours}h`);
    if (minutes) parts.push(`${minutes}m`);
    parts.push(`${seconds}s`);
    return parts.join(' ');
  };

  const fetchElections = async () => {
    try {
      const res = await fetch('/api/status');
      if (res.ok) {
        const data = await res.json();
        setElections(data.elections || []);
      }
    } catch {}
  };

  useEffect(() => {
    fetchElections();
    const interval = setInterval(fetchElections, 30000);
    return () => clearInterval(interval);
  }, []);

  const dismissMessage = () => setMessage(null);

  const addPosition = () => setFormData(prev => ({
    ...prev,
    positions: [...prev.positions, { title: '', candidates: [{ name: '' }, { name: '' }] }]
  }));

  const addCandidate = (posIndex: number) => setFormData(prev => {
    const positions = [...prev.positions];
    positions[posIndex].candidates.push({ name: '' });
    return { ...prev, positions };
  });

  const updateFormField = (posIndex: number, candIndex: number | null, field: string, value: string) => {
    setFormData(prev => {
      if (candIndex === null) { // position field
        const positions = [...prev.positions];
        (positions[posIndex] as any)[field] = value;
        return { ...prev, positions };
      } else { // candidate field
        const positions = [...prev.positions];
        (positions[posIndex].candidates[candIndex] as any)[field] = value;
        return { ...prev, positions };
      }
    });
  };

  const removePosition = (index: number) => {
    if (formData.positions.length > 1) {
      setFormData(prev => ({
        ...prev,
        positions: prev.positions.filter((_, i) => i !== index)
      }));
    }
  };

  const removeCandidate = (posIndex: number, candIndex: number) => {
    if (formData.positions[posIndex].candidates.length > 1) {
      setFormData(prev => {
        const positions = [...prev.positions];
        positions[posIndex].candidates.splice(candIndex, 1);
        return { ...prev, positions };
      });
    }
  };

  const handleCreateElection = async () => {
    const valid = formData.positions.every(pos => 
      pos.title.trim() && pos.candidates.every(c => c.name.trim())
    );
    if (!formData.title.trim() || !valid) {
      setMessage({ type: 'error', text: 'All fields required' });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/admin/create-election', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ type: 'success', text: 'Election created!' });
        setCreateFormOpen(false);
        setFormData({
          title: '',
          startDate: new Date(Date.now() + 3600000).toISOString().slice(0, 16),
          endDate: new Date(Date.now() + 24 * 3600000).toISOString().slice(0, 16),
          positions: [{ title: '', candidates: [{ name: '' }, { name: '' }] }]
        });
        fetchElections();
      } else {
        setMessage({ type: 'error', text: data.error || 'Creation failed' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Creation failed' });
    } finally {
      setLoading(false);
    }
  };

  const handleToggleElection = async (electionId: string) => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/toggle-election', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ electionId })
      });
      if (res.ok) {
        fetchElections();
        setMessage({ type: 'success', text: 'Election toggled' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Toggle failed' });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteElection = async (electionId: string) => {
    if (!confirm('Delete election and all votes?')) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/delete-election', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ electionId })
      });
      if (res.ok) {
        fetchElections();
        setMessage({ type: 'success', text: 'Election deleted' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Delete failed' });
    } finally {
      setLoading(false);
    }
  };

  const filteredElections = elections.filter(e => {
    const now = Date.now();
    return viewEnded ? (now > e.endTime) : !(now > e.endTime);
  });

  const electionDataForChart = (election: Election) => 
    election.positions.flatMap(pos => pos.candidates.map((cand, i) => ({
      name: cand.name,
      votes: cand.voteCount,
      fill: COLORS[i % COLORS.length]
    })));

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-50 to-emerald-50/30 p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <motion.header initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="mb-12 pb-8 border-b border-zinc-200">
          <div className="flex items-center gap-3 mb-4">
            <ShieldCheck className="text-emerald-600 w-10 h-10" />
            <div>
              <h1 className="text-4xl font-black bg-gradient-to-r from-zinc-900 via-zinc-800 to-emerald-700 bg-clip-text">Admin Portal</h1>
              <p className="text-zinc-500 font-medium">Manage elections • {elections.length} active</p>
            </div>
          </div>
          <Button onClick={() => setCreateFormOpen(!createFormOpen)} className="w-fit flex items-center gap-2">
            {createFormOpen ? <ChevronUp className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {createFormOpen ? 'Cancel' : 'Create Election'}
          </Button>
        </motion.header>

        {/* Messages */}
        <AnimatePresence>
          {message && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              className={cn(
                'fixed top-4 left-4 md:right-4 z-50 max-w-sm p-4 rounded-2xl shadow-2xl border',
                message.type === 'success' ? 'bg-emerald-500/10 border-emerald-200 text-emerald-900' : 'bg-rose-500/10 border-rose-200 text-rose-900'
              )}
            >
              <div className="flex items-start gap-3">
                {message.type === 'success' ? (
                  <CheckCircle2 className="w-5 h-5 mt-0.5 flex-shrink-0 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0 text-rose-600" />
                )}
                <p className="text-sm font-medium leading-relaxed">{message.text}</p>
              </div>
              <Button variant="outline" size="sm" className="mt-2 ml-auto h-6 px-2 text-xs" onClick={dismissMessage}>
                Dismiss
              </Button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Create Form */}
        <AnimatePresence>
          {createFormOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mb-12"
            >
              <Card className="p-8">
                <h2 className="text-2xl font-bold mb-6">New Election</h2>
                <div className="grid md:grid-cols-2 gap-6 mb-6">
                  <div>
                    <label className="block text-sm font-medium mb-2">Title</label>
                    <input
                      className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-emerald-500"
                      value={formData.title}
                      onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">Start</label>
                      <input type="datetime-local" className="w-full px-4 py-3 bg-zinc-50 border rounded-xl focus:ring-2 focus:ring-emerald-500"
                        value={formData.startDate}
                        onChange={(e) => setFormData(prev => ({ ...prev, startDate: e.target.value }))}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">End</label>
                      <input type="datetime-local" className="w-full px-4 py-3 bg-zinc-50 border rounded-xl focus:ring-2 focus:ring-emerald-500"
                        value={formData.endDate}
                        onChange={(e) => setFormData(prev => ({ ...prev, endDate: e.target.value }))}
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-4 mb-8">
                  {formData.positions.map((pos, posIdx) => (
                    <div key={posIdx} className="border p-6 rounded-2xl bg-zinc-50">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="font-bold">Position {posIdx + 1}</h3>
                        {formData.positions.length > 1 && (
                          <Button variant="outline" size="sm" onClick={() => removePosition(posIdx)}><Trash2 className="w-4 h-4" /></Button>
                        )}
                      </div>
                      <input
                        placeholder="Position title"
                        className="w-full px-4 py-3 mb-4 bg-white border rounded-xl"
                        value={pos.title}
                        onChange={(e) => updateFormField(posIdx, null, 'title', e.target.value)}
                      />
                      <div className="space-y-2">
                        {pos.candidates.map((cand, candIdx) => (
                          <div key={candIdx} className="flex gap-3 p-3 bg-white rounded-xl items-end">
                            <input
                              placeholder={`Candidate ${candIdx + 1} name`}
                              className="flex-1 px-4 py-2 border rounded-lg"
                              value={cand.name}
                              onChange={(e) => updateFormField(posIdx, candIdx, 'name', e.target.value)}
                            />
                            {pos.candidates.length > 2 && (
                              <Button variant="outline" size="sm" onClick={() => removeCandidate(posIdx, candIdx)}><Trash2 className="w-4 h-4" /></Button>
                            )}
                          </div>
                        ))}
                        <Button variant="outline" size="sm" onClick={() => addCandidate(posIdx)} className="w-fit">
                          + Add Candidate
                        </Button>
                      </div>
                    </div>
                  ))}
                  <Button variant="outline" size="sm" onClick={addPosition} className="w-fit">
                    + Add Position
                  </Button>
                </div>

                <div className="flex gap-3">
                  <Button loading={loading} onClick={handleCreateElection} className="flex-1">
                    Create Election
                  </Button>
                  <Button variant="outline" onClick={() => setCreateFormOpen(false)} disabled={loading}>
                    Cancel
                  </Button>
                </div>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Elections Grid */}
        <div className="flex gap-2 mb-8">
          <h2 className="text-2xl font-bold flex-1">Elections</h2>
          <div className="flex gap-1">
            <Button 
              variant={!viewEnded ? 'secondary' : 'outline'}
              onClick={() => setViewEnded(false)}
              size="sm"
            >
              <Clock className="w-4 h-4" /> Active
            </Button>
            <Button 
              variant={viewEnded ? 'secondary' : 'outline'}
              onClick={() => setViewEnded(true)}
              size="sm"
            >
              <BarChart3 className="w-4 h-4" /> Results
            </Button>
          </div>
        </div>

        {filteredElections.length === 0 ? (
          <Card className="p-12 text-center">
            <ShieldCheck className="w-16 h-16 text-zinc-400 mx-auto mb-4" />
            <h3 className="text-xl font-bold mb-2">No {viewEnded ? 'ended' : 'active'} elections</h3>
            <p className="text-zinc-500">{viewEnded ? 'Check results later' : 'Create your first election'}</p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredElections.map((election) => {
              const now = Date.now();
              const remaining = election.endTime - now;
              const isActive = election.isStarted && remaining > 0;
              const chartData = electionDataForChart(election);
              return (
                <motion.div key={election.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                  <Card className="p-6 h-[380px] group hover:shadow-xl transition-all">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <h3 className="font-bold text-xl line-clamp-1 mb-1">{election.title}</h3>
                        <p className="text-sm text-zinc-500">{election.positions.length} positions</p>
                      </div>
                      <div className={cn(
                        'px-3 py-1 rounded-full text-xs font-bold',
                        isActive ? 'bg-emerald-100 text-emerald-800' : 
                        remaining > 0 ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'
                      )}>
                        {formatDuration(remaining)}
                      </div>
                    </div>

                    <ResponsiveContainer width="100%" height={160}>
                      <BarChart data={chartData.slice(0, 3)}> {/* Top 3 */}
                        <CartesianGrid vertical={false} strokeOpacity={0.3} />
                        <Tooltip />
                        <Bar dataKey="votes" fill="#10b981" />
                      </BarChart>
                    </ResponsiveContainer>

                    <div className="mt-4 pt-4 border-t border-zinc-200 space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span>Total Votes</span>
                        <span className="font-bold">{election.positions.reduce((sum, p) => sum + p.candidates.reduce((s, c) => s + c.voteCount, 0), 0)}</span>
                      </div>
                      <Button 
                        variant={election.isStarted ? 'danger' : 'secondary'}
                        size="sm"
                        className="w-full"
                        onClick={() => handleToggleElection(election.id)}
                        disabled={loading}
                      >
                        {election.isStarted ? <Pause className="w-4 h-4 mr-2" /> : <Play className="w-4 h-4 mr-2" />}
                        {election.isStarted ? 'Pause' : 'Start'}
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="w-full"
                        onClick={() => handleDeleteElection(election.id)}
                        disabled={loading}
                      >
                        <Trash2 className="w-4 h-4 mr-2" /> Delete
                      </Button>
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}

        <a href="/" className="mt-12 block text-center text-emerald-600 hover:text-emerald-700 font-bold text-lg underline transition-colors">
          ← Back to Voter Portal
        </a>
      </div>
    </div>
  );
};

export default AdminDashboard;


