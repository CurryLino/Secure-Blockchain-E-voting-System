import React, { useState, useEffect } from 'react';
import { 
  Vote, 
  UserPlus, 
  BarChart3, 
  Clock, 
  CheckCircle2, 
  AlertCircle,
  LayoutGrid,
  Key,
  ShieldCheck 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { Card } from './components/Card';
import { Button } from './components/Button';
import { cn } from './utils';
import forge from 'node-forge';

interface Candidate {
  id: string;
  name: string;
  pictureUrl: string;
  manifesto: string;
  assistantName?: string;
  assistantPictureUrl?: string;
  voteCount: number;
}

interface Position {
  id: string;
  title: string;
  candidates: Candidate[];
}

interface Election {
  id: string;
  title: string;
  positions: Position[];
  startTime: number;
  endTime: number;
  isStarted: boolean;
}

interface VoterData {
  id: string;
  publicKey: string;
  privateKey: string;
  votedPositionIds: string[];
  hasVoted: boolean;
}

const COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899', '#f43f5e'];

const VoterDashboard = () => {
  const [elections, setElections] = useState<Election[]>([]);
  const [selectedElectionId, setSelectedElectionId] = useState<string | null>(null);
  const [electionFilter, setElectionFilter] = useState<'active' | 'ended'>('active');
  const [resultsView, setResultsView] = useState<'list' | 'chart'>('chart');
  const [voterData, setVoterData] = useState<VoterData | null>(null);
  const [voterIdInput, setVoterIdInput] = useState('');
  const [voterMode, setVoterMode] = useState<'register' | 'login'>('register');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [remainingTime, setRemainingTime] = useState('');
  const election = elections.find(e => e.id === selectedElectionId) || null;

  const safeUUID = () => {
    if (crypto.randomUUID) return crypto.randomUUID();
    return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
  };

  const formatDuration = (ms: number) => {
    const seconds = Math.floor((ms / 1000) % 60);
    const minutes = Math.floor((ms / (1000 * 60)) % 60);
    const hours = Math.floor((ms / (1000 * 60 * 60)) % 24);
    const days = Math.floor(ms / (1000 * 60 * 60 * 24));
    const parts = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
    parts.push(`${seconds}s`);
    return parts.join(' ');
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/status');
      if (res.ok) {
        const data = await res.json();
        setElections(data.elections || []);
      }
    } catch (err) {
      console.warn('Status fetch unavailable');
    }
  };

  useEffect(() => {
    if (!election) {
      setRemainingTime('');
      return;
    }
    const updateTimer = () => {
      const now = Date.now();
      if (now < election.startTime) {
        const diff = election.startTime - now;
        setRemainingTime(`Starts in ${formatDuration(diff)}`);
      } else if (now <= election.endTime) {
        const diff = election.endTime - now;
        setRemainingTime(formatDuration(diff));
      } else {
        setRemainingTime('Ended');
      }
    };
    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [election]);

  const dismissMessage = () => setMessage(null);

  const handleRegister = async () => {
    if (!voterIdInput) return;
    setLoading(true);
    try {
      const res = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voterId: voterIdInput })
      });
      const data = await res.json();
      if (res.ok) {
        setVoterData({ ...data, id: voterIdInput });
        setMessage({ type: 'success', text: 'Voter registered! Keys generated.' });
      } else {
        setMessage({ type: 'error', text: data.error || 'Registration failed' });
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Registration failed' });
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async () => {
    if (!voterIdInput) return;
    setLoading(true);
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voterId: voterIdInput })
      });
      const data = await res.json();
      if (res.ok) {
        setVoterData(data);
        setMessage({ type: 'success', text: 'Logged in successfully!' });
      } else {
        setMessage({ type: 'error', text: data.error || 'Login failed' });
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Login failed' });
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setVoterData(null);
    setVoterIdInput('');
    setMessage({ type: 'success', text: 'Logged out successfully' });
  };

  const handleVote = async (positionId: string, candidateId: string) => {
    if (!voterData || !election) return;
    setLoading(true);
    try {
      const timestamp = Date.now();
      const dataToSign = { 
        electionId: election.id,
        voterId: voterData.id, 
        positionId,
        candidateId, 
        timestamp 
      };
      const privateKey = forge.pki.privateKeyFromPem(voterData.privateKey);
      const md = forge.md.sha256.create();
      md.update(JSON.stringify(dataToSign), 'utf8');
      const signature = forge.util.encode64(privateKey.sign(md));

      const res = await fetch('/api/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          electionId: election.id,
          voterId: voterData.id, 
          positionId,
          candidateId, 
          signature, 
          timestamp 
        })
      });
      
      const data = await res.json();
      if (res.ok) {
        setVoterData({ 
          ...voterData, 
          votedPositionIds: data.votedPositionIds,
          hasVoted: data.hasVoted
        });
        setMessage({ type: 'success', text: `Vote cast! TX: ${data.transactionHash?.substring(0, 16)}...` });
        fetchStatus();
      } else {
        setMessage({ type: 'error', text: data.error || 'Vote failed' });
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Voting failed' });
    } finally {
      setLoading(false);
    }
  };

  const filteredElections = elections.filter(e => {
    const now = Date.now();
    if (electionFilter === 'active') {
      return e.isStarted && now <= e.endTime;
    }
    return now > e.endTime;
  });

  const isEligibleToVote = (position: Position) => {
    if (!election || !voterData) return false;
    const now = Date.now();
    if (now < election.startTime || now > election.endTime) return false;
    return !voterData.votedPositionIds.includes(position.id);
  };

  const electionDataForChart = election ? election.positions.flatMap(pos => 
    pos.candidates.map((cand, i) => ({ position: pos.title, candidate: cand.name, votes: cand.voteCount, fill: COLORS[i % COLORS.length] }))
  ) : [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-50 to-emerald-50/30 text-zinc-900 font-sans p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <motion.header initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8 pb-8 border-b border-zinc-200">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <ShieldCheck className="text-emerald-600 w-9 h-9" />
              <h1 className="text-4xl font-black tracking-tight bg-gradient-to-r from-zinc-900 to-zinc-700 bg-clip-text">SecureBlock Vote</h1>
            </div>
            <p className="text-xl text-zinc-500 font-medium">Decentralized Cryptographic E-Voting</p>
          </div>
          
        </motion.header>

        <AnimatePresence>
          {message && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              className={cn(
                'fixed top-4 right-4 md:left-4 z-50 max-w-sm p-4 rounded-2xl shadow-2xl border',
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

        <div className="grid lg:grid-cols-3 gap-8 mb-12">
          {/* Voter Authentication */}
          <div className="lg:col-span-1">
            <Card className="p-6 h-fit sticky top-8">
              <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
                <UserPlus className="text-emerald-600 w-6 h-6" />
                Voter Authentication
              </h2>
              {voterData ? (
                <>
                  <div className="space-y-3 mb-6">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-zinc-900 mb-1">{voterData.id}</div>
                      <span className={cn(
                        'px-3 py-1 rounded-full text-xs font-bold',
                        voterData.hasVoted ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      )}>
                        {voterData.hasVoted ? 'Voting Completed' : 'Ready to Vote'}
                      </span>
                    </div>
                    <div className="text-xs text-zinc-500 text-center">{voterData.votedPositionIds.length} / {election?.positions.length || 0} positions voted</div>
                  </div>
                  <Button onClick={handleLogout} variant="outline" className="w-full">
                    <Key className="w-4 h-4" />
                    Logout
                  </Button>
                  
                  <a href="/admin" className="w-full block mt-3 text-center text-emerald-600 hover:text-emerald-700 font-bold text-sm underline transition-colors">
                    → Admin Portal
                  </a>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2 mb-4">
                    <Button 
                      variant={voterMode === 'register' ? 'secondary' : 'outline'}
                      onClick={() => setVoterMode('register')}
                      size="sm"
                      className="h-10"
                    >
                      Register
                    </Button>
                    <Button 
                      variant={voterMode === 'login' ? 'secondary' : 'outline'}
                      onClick={() => setVoterMode('login')}
                      size="sm"
                      className="h-10"
                    >
                      Login
                    </Button>
                  </div>
                  <input
                    type="text"
                    placeholder={`Enter voter ID to ${voterMode}`}
                    value={voterIdInput}
                    onChange={(e) => setVoterIdInput(e.target.value)}
                    className="w-full px-4 py-3 mb-4 bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-lg placeholder-zinc-400"
                    disabled={loading}
                  />
                  <Button 
                    onClick={voterMode === 'register' ? handleRegister : handleLogin} 
                    loading={loading}
                    className="w-full py-3 text-lg"
                  >
                    {voterMode === 'register' ? 'Register Voter' : 'Login'}
                  </Button>
                </>
              )}
            </Card>
          </div>

          {/* Elections */}
          <div className="lg:col-span-2">
            <div className="flex flex-col lg:flex-row gap-2 mb-6">
              <h2 className="text-2xl font-bold flex-1">Elections</h2>
              <div className="flex gap-1">
                <Button 
                  variant={electionFilter === 'active' ? 'secondary' : 'outline'}
                  onClick={() => setElectionFilter('active')}
                  size="sm"
                >
                  <Clock className="w-4 h-4" />
                  Active
                </Button>
                <Button 
                  variant={electionFilter === 'ended' ? 'secondary' : 'outline'}
                  onClick={() => setElectionFilter('ended')}
                  size="sm"
                >
                  <BarChart3 className="w-4 h-4" />
                  Results
                </Button>
              </div>
            </div>

            {filteredElections.length === 0 ? (
              <Card className="p-12 text-center">
                <LayoutGrid className="w-16 h-16 text-zinc-400 mx-auto mb-4" />
                <h3 className="text-xl font-bold mb-2">No {electionFilter} elections</h3>
                <p className="text-zinc-500">Check back later for updates</p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredElections.map((e) => (
                  <motion.div key={e.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
                    <Card 
                      className="p-6 h-48 cursor-pointer hover:shadow-xl transition-all group hover:-translate-y-1" 
                      onClick={() => setSelectedElectionId(e.id === selectedElectionId ? null : e.id)}
                    >
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <h3 className="font-bold text-xl line-clamp-1 mb-1">{e.title}</h3>
                          <p className="text-sm text-zinc-500">{e.positions.length} positions</p>
                        </div>
                        <div className={cn(
                          'px-3 py-1 rounded-full text-xs font-bold ml-2',
                          e.isStarted ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        )}>
                          {remainingTime || (e.isStarted ? 'Ongoing' : 'Upcoming')}
                        </div>
                      </div>
                      <div className="space-y-1 text-sm text-zinc-500">
                        {e.positions.slice(0, 2).map(p => (
                          <div key={p.id} className="flex items-center gap-2">
                            <div className="w-2 h-2 bg-zinc-300 rounded-full" />
                            {p.title}
                          </div>
                        ))}
                        {e.positions.length > 2 && (
                          <div>... and {e.positions.length - 2} more</div>
                        )}
                      </div>
                      {selectedElectionId === e.id && (
                        <div className="absolute inset-0 bg-emerald-500/5 backdrop-blur-sm rounded-2xl flex items-center justify-center">
                          <Vote className="w-12 h-12 text-emerald-600" />
                        </div>
                      )}
                    </Card>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Selected Election Details */}
        {election && (
          <>
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              className="sticky top-[120px] z-10 mb-8"
            >
              <Card className="p-6 bg-gradient-to-r from-emerald-500/10 to-emerald-600/10 border-emerald-200">
                <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
                  <h2 className="text-2xl font-bold flex-1">{election.title}</h2>
                  <div className={cn(
                    'px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2',
                    remainingTime === 'Ended' ? 'bg-rose-100 text-rose-800' : remainingTime.startsWith('Starts') ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                  )}>
                    <Clock className="w-4 h-4" />
                    {remainingTime}
                  </div>
                </div>
              </Card>
            </motion.div>

            <div className="grid gap-8 mb-12">
              {election.positions.map((position) => (
                <Card key={position.id} className="p-6">
                  <h3 className="text-xl font-bold mb-6">{position.title}</h3>
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {position.candidates.map((candidate, idx) => (
                      <motion.div key={candidate.id} className="group">
                        <div className={cn(
                          'p-6 rounded-2xl border-2 transition-all h-full relative overflow-hidden',
                          isEligibleToVote(position) ? 'border-zinc-200 hover:border-emerald-400 hover:shadow-xl cursor-pointer hover:scale-[1.02]' : 'border-zinc-100 opacity-75'
                        )} 
                          onClick={() => isEligibleToVote(position) && handleVote(position.id, candidate.id)}
                        >
                          <div className="flex items-start gap-4 mb-4">
                            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-zinc-100 to-zinc-200 flex items-center justify-center flex-shrink-0 overflow-hidden">
                              <img 
                                src={candidate.pictureUrl} 
                                alt={candidate.name}
                                className="w-12 h-12 rounded-xl object-cover"
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="font-bold text-lg mb-1 line-clamp-1">{candidate.name}</h4>
                              <p className="text-zinc-500 text-sm line-clamp-2 mb-3">{candidate.manifesto}</p>
                              <div className="flex items-center gap-2 text-xs">
                                {candidate.assistantName && (
                                  <>
                                    <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded-full">🤖 AI</span>
                                  </>
                                )}
                                <span className="font-bold">{candidate.voteCount} votes</span>
                              </div>
                            </div>
                          </div>
                          {isEligibleToVote(position) ? (
                            <div className="absolute inset-0 bg-emerald-500/90 backdrop-blur-sm flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all rounded-2xl">
                              <div className="text-center text-white">
                                <Vote className="w-12 h-12 mx-auto mb-2" />
                                <p className="font-bold text-lg">Vote Now</p>
                              </div>
                            </div>
                          ) : (
                            voterData?.votedPositionIds.includes(position.id) && (
                              <div className="absolute -top-3 -right-3 bg-emerald-500 text-white px-3 py-1 rounded-full text-xs font-bold">
                                Voted ✓
                              </div>
                            )
                          )}
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </Card>
              ))}
            </div>

            {/* Results */}
            {remainingTime === 'Ended' && (
              <div className="mt-12">
                <div className="flex gap-2 mb-8">
                  <h2 className="text-2xl font-bold">Election Results</h2>
                  <div className="flex gap-1">
                    <Button 
                      variant={resultsView === 'list' ? 'secondary' : 'outline'}
                      onClick={() => setResultsView('list')}
                      size="sm"
                    >
                      List
                    </Button>
                    <Button 
                      variant={resultsView === 'chart' ? 'secondary' : 'outline'}
                      onClick={() => setResultsView('chart')}
                      size="sm"
                    >
                      Charts
                    </Button>
                  </div>
                </div>
                {resultsView === 'list' ? (
                  <div className="space-y-6">
                    {election.positions.map((position) => (
                      <Card key={position.id} className="p-6">
                        <h3 className="text-xl font-bold mb-4">{position.title}</h3>
                        <div className="space-y-3">
                          {position.candidates.map((candidate) => (
                            <div key={candidate.id} className="flex items-center justify-between p-4 bg-zinc-50 rounded-xl">
                              <span className="font-medium">{candidate.name}</span>
                              <span className="font-bold text-lg">{candidate.voteCount} ({((candidate.voteCount / position.candidates.reduce((sum, c) => sum + c.voteCount, 0) * 100) || 0).toFixed(1)}%)</span>
                            </div>
                          ))}
                        </div>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <Card className="p-8">
                    <ResponsiveContainer width="100%" height={400}>
                      <PieChart>
                        <Pie data={electionDataForChart} dataKey="votes" nameKey="candidate" cx="50%" cy="50%" outerRadius={80}>
                          {electionDataForChart.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.fill} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </Card>
                )}
              </div>
            )}
          </>
        )}

      </div>
    </div>
  );
};

export default VoterDashboard;

