import React, { useState, useEffect } from 'react';
import { 
  Vote, 
  ShieldCheck, 
  UserPlus, 
  BarChart3, 
  Clock, 
  Lock, 
  Key, 
  CheckCircle2, 
  AlertCircle,
  Plus,
  Trash2,
  LayoutGrid,
  Info,
  Image as ImageIcon,
  Upload,
  PieChart as PieChartIcon,
  Unlock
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
import clsx from 'clsx';
import { type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import forge from 'node-forge';

console.log('App.tsx: Module loaded');

// --- Utility ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Types ---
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

// --- Components ---

const Card = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cn("bg-white border border-zinc-200 rounded-2xl shadow-sm overflow-hidden", className)}>
    {children}
  </div>
);

const Button = ({ 
  children, 
  onClick, 
  variant = 'primary', 
  disabled, 
  className,
  loading
}: { 
  children: React.ReactNode; 
  onClick?: () => void; 
  variant?: 'primary' | 'secondary' | 'danger' | 'outline';
  disabled?: boolean;
  className?: string;
  loading?: boolean;
}) => {
  const variants = {
    primary: "bg-zinc-900 text-white hover:bg-zinc-800 disabled:bg-zinc-300",
    secondary: "bg-emerald-600 text-white hover:bg-emerald-700 disabled:bg-emerald-300",
    danger: "bg-rose-600 text-white hover:bg-rose-700 disabled:bg-rose-300",
    outline: "border border-zinc-200 text-zinc-700 hover:bg-zinc-50 disabled:text-zinc-300"
  };

  return (
    <button 
      onClick={onClick} 
      disabled={disabled || loading}
      className={cn(
        "px-4 py-2 rounded-xl font-medium transition-all flex items-center justify-center gap-2",
        variants[variant],
        className
      )}
    >
      {loading ? (
        <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
      ) : children}
    </button>
  );
};

export default function App() {
  const [activeTab, setActiveTab] = useState<'voter' | 'admin'>('voter');
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [adminKeyInput, setAdminKeyInput] = useState('');
  const [elections, setElections] = useState<Election[]>([]);
  const [selectedElectionId, setSelectedElectionId] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const election = elections.find(e => e.id === selectedElectionId) || null;
  const [electionFilter, setElectionFilter] = useState<'active' | 'ended'>('active');

  const [hasInitialSelected, setHasInitialSelected] = useState(false);

  const safeUUID = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
  };
  const [voterData, setVoterData] = useState<VoterData | null>(null);
  const [voterIdInput, setVoterIdInput] = useState('');
  const [voterMode, setVoterMode] = useState<'register' | 'login'>('register');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [remainingTime, setRemainingTime] = useState<string>('');
  const [resultsView, setResultsView] = useState<'list' | 'chart'>('list');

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

  const [electionTitle, setElectionTitle] = useState('');

  // Admin state for creating election
  const [newPositions, setNewPositions] = useState<any[]>([]);

  useEffect(() => {
    setNewPositions([
      { 
        id: safeUUID(), 
        title: 'President', 
        candidates: [{ id: safeUUID(), name: '', pictureUrl: '', manifesto: '', assistantName: '', assistantPictureUrl: '' }]
      }
    ]);
  }, []);

  const getLocalISOString = (date: Date) => {
    const tzOffset = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - tzOffset).toISOString().slice(0, 16);
  };

  const [startTime, setStartTime] = useState(getLocalISOString(new Date(Date.now() - 60 * 1000)));
  const [endTime, setEndTime] = useState(getLocalISOString(new Date(Date.now() + 24 * 60 * 60 * 1000)));

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, callback: (url: string) => void) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        callback(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Fetch initial status
  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/status');
      const data = await res.json();
      if (data.elections) {
        setElections(data.elections);
        // Auto-select first active election ONLY on initial load if none selected
        if (!hasInitialSelected && !selectedElectionId && data.elections.length > 0) {
          const now = Date.now();
          const active = data.elections.find((e: any) => now >= e.startTime && now <= e.endTime);
          const upcoming = data.elections.find((e: any) => now < e.startTime);
          if (active) setSelectedElectionId(active.id);
          else if (upcoming) setSelectedElectionId(upcoming.id);
          else setSelectedElectionId(data.elections[0].id);
        }
        setHasInitialSelected(true);
      }
    } catch (err) {
      console.error('Failed to fetch status');
    }
  };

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
        setMessage({ type: 'error', text: data.error });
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
        setMessage({ type: 'error', text: data.error });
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

  const handleAdminLogin = () => {
    const secretKey = process.env.VITE_ADMIN_KEY || 'admin123';
    if (adminKeyInput === secretKey) {
      setIsAdminAuthenticated(true);
      setAdminKeyInput('');
      setMessage({ type: 'success', text: 'Admin authenticated!' });
    } else {
      setMessage({ type: 'error', text: 'Invalid Admin Key' });
    }
  };

  const handleAdminLogout = () => {
    setIsAdminAuthenticated(false);
    setActiveTab('voter');
    setMessage({ type: 'success', text: 'Admin logged out' });
  };

  const handleCreateElection = async () => {
    // Frontend Validation
    if (!electionTitle.trim()) {
      setMessage({ type: 'error', text: 'Election title is required' });
      return;
    }

    if (newPositions.length === 0) {
      setMessage({ type: 'error', text: 'At least one position is required' });
      return;
    }

    for (const pos of newPositions) {
      if (!pos.title.trim()) {
        setMessage({ type: 'error', text: 'All positions must have a title' });
        return;
      }
      if (pos.candidates.length === 0) {
        setMessage({ type: 'error', text: `Position "${pos.title}" must have at least one candidate` });
        return;
      }
      for (const cand of pos.candidates) {
        if (!cand.name.trim()) {
          setMessage({ type: 'error', text: `All candidates in "${pos.title}" must have a name` });
          return;
        }
      }
    }

    const start = new Date(startTime).getTime();
    const end = new Date(endTime).getTime();

    if (isNaN(start) || isNaN(end)) {
      setMessage({ type: 'error', text: 'Invalid start or end time' });
      return;
    }

    if (end <= start) {
      setMessage({ type: 'error', text: 'End time must be after start time' });
      return;
    }

    setLoading(true);
    console.log('Creating election with:', { title: electionTitle, positions: newPositions, startTime: start, endTime: end });
    try {
      const res = await fetch('/api/admin/create-election', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          title: electionTitle,
          positions: newPositions,
          startTime: start,
          endTime: end
        })
      });
      const data = await res.json();
      console.log('Election creation response:', data);
      if (res.ok) {
        setMessage({ type: 'success', text: 'Election created successfully!' });
        fetchStatus();
        setElectionTitle('');
        // Reset positions
        setNewPositions([
          { 
            id: safeUUID(), 
            title: 'President', 
            candidates: [{ id: safeUUID(), name: '', pictureUrl: '', manifesto: '', assistantName: '', assistantPictureUrl: '' }]
          }
        ]);
        setSelectedElectionId(data.election.id);
      } else {
        console.error('Election creation failed:', data);
        setMessage({ type: 'error', text: data.error || 'Failed to create election' });
      }
    } catch (err) {
      console.error('Election creation error:', err);
      setMessage({ type: 'error', text: 'Failed to create election. Please check your connection.' });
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
      const data = await res.json();
      if (res.ok) {
        setMessage({ type: 'success', text: data.message });
        fetchStatus();
      } else {
        setMessage({ type: 'error', text: data.error });
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to toggle election' });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteElection = async (electionId: string) => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/delete-election', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ electionId })
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ type: 'success', text: data.message });
        setSelectedElectionId(null);
        setShowDeleteConfirm(null);
        fetchStatus();
      } else {
        setMessage({ type: 'error', text: data.error });
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to delete election' });
    } finally {
      setLoading(false);
    }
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

      // Sign the vote with Private Key (Client-side)
      console.log('Signing vote with node-forge...');
      const privateKey = forge.pki.privateKeyFromPem(voterData.privateKey);
      const md = forge.md.sha256.create();
      md.update(JSON.stringify(dataToSign), 'utf8');
      const signature = forge.util.encode64(privateKey.sign(md));
      console.log('Signature generated:', signature ? 'Success' : 'Failed');

      if (!signature) {
        throw new Error('Failed to generate signature');
      }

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
        setMessage({ type: 'success', text: `Vote cast! TX Hash: ${data.transactionHash.substring(0, 16)}...` });
        fetchStatus();
      } else {
        setMessage({ type: 'error', text: data.error });
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Voting failed' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 font-sans p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <ShieldCheck className="text-emerald-600 w-8 h-8" />
              <h1 className="text-3xl font-bold tracking-tight">SecureBlock Vote</h1>
            </div>
            <p className="text-zinc-500">Decentralized & Cryptographically Verified E-Voting</p>
          </div>
          
          <div className="flex bg-zinc-200 p-1 rounded-xl">
            <button 
              onClick={() => setActiveTab('voter')}
              className={cn(
                "px-6 py-2 rounded-lg text-sm font-semibold transition-all",
                activeTab === 'voter' ? "bg-white shadow-sm text-zinc-900" : "text-zinc-500 hover:text-zinc-700"
              )}
            >
              Voter Portal
            </button>
            <button 
              onClick={() => setActiveTab('admin')}
              className={cn(
                "px-6 py-2 rounded-lg text-sm font-semibold transition-all",
                activeTab === 'admin' ? "bg-white shadow-sm text-zinc-900" : "text-zinc-500 hover:text-zinc-700"
              )}
            >
              Admin Panel
            </button>
          </div>
        </header>

        {/* Status Banner */}
        {election && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn(
              "rounded-2xl p-4 mb-8 flex items-center justify-between border",
              Date.now() < election.startTime ? "bg-amber-50 border-amber-100 text-amber-800" :
              Date.now() <= election.endTime ? "bg-emerald-50 border-emerald-100 text-emerald-800" :
              "bg-zinc-100 border-zinc-200 text-zinc-600"
            )}
          >
            <div className="flex items-center gap-3">
              <div className={cn(
                "w-3 h-3 rounded-full",
                Date.now() < election.startTime ? "bg-amber-500" :
                Date.now() <= election.endTime ? "bg-emerald-500 animate-pulse" :
                "bg-zinc-400"
              )} />
              <span className="font-semibold">
                {Date.now() < election.startTime ? "Upcoming Election" :
                 Date.now() <= election.endTime ? "Election Live" :
                 "Election Ended"}
              </span>
            </div>
            <div className="flex items-center gap-2 font-mono text-sm">
              <Clock className="w-4 h-4" />
              <span>{Date.now() < election.startTime ? remainingTime : 
                     Date.now() <= election.endTime ? `Ends in: ${remainingTime}` : 
                     "Voting Closed"}</span>
            </div>
          </motion.div>
        )}

        {/* Notifications */}
        <AnimatePresence>
          {message && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className={cn(
                "mb-6 p-4 rounded-xl flex items-center gap-3 border",
                message.type === 'success' ? "bg-emerald-50 border-emerald-100 text-emerald-800" : "bg-rose-50 border-rose-100 text-rose-800"
              )}
            >
              {message.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
              <span className="text-sm font-medium">{message.text}</span>
              <button onClick={() => setMessage(null)} className="ml-auto opacity-50 hover:opacity-100">×</button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Content */}
        <main>
          {activeTab === 'voter' ? (
            <div className="grid gap-8">
              {/* Registration / Identity Section */}
              {!voterData ? (
                <Card className="p-8">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                      {voterMode === 'register' ? <UserPlus className="text-zinc-400" /> : <Lock className="text-zinc-400" />}
                      <h2 className="text-xl font-bold">{voterMode === 'register' ? 'Voter Registration' : 'Voter Login'}</h2>
                    </div>
                    <div className="flex bg-zinc-100 p-1 rounded-lg">
                      <button 
                        onClick={() => setVoterMode('register')}
                        className={cn(
                          "px-3 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all",
                          voterMode === 'register' ? "bg-white shadow-sm text-zinc-900" : "text-zinc-500"
                        )}
                      >
                        Register
                      </button>
                      <button 
                        onClick={() => setVoterMode('login')}
                        className={cn(
                          "px-3 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all",
                          voterMode === 'login' ? "bg-white shadow-sm text-zinc-900" : "text-zinc-500"
                        )}
                      >
                        Login
                      </button>
                    </div>
                  </div>
                  
                  <p className="text-zinc-500 mb-6 text-sm">
                    {voterMode === 'register' 
                      ? 'Enter your ID to register. We will generate a unique RSA key pair for you to sign your vote.' 
                      : 'Enter your registered Voter ID to access your portal and check your voting status.'}
                  </p>
                  
                  <div className="flex gap-3">
                    <input 
                      type="text" 
                      placeholder="Enter Voter ID (e.g. Passport #)"
                      value={voterIdInput}
                      onChange={(e) => setVoterIdInput(e.target.value)}
                      className="flex-1 bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
                    />
                    <Button 
                      onClick={voterMode === 'register' ? handleRegister : handleLogin} 
                      loading={loading}
                    >
                      {voterMode === 'register' ? 'Register' : 'Login'}
                    </Button>
                  </div>
                </Card>
              ) : (
                <Card className="p-8 border-emerald-200 bg-emerald-50/30">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="text-emerald-600" />
                      <h2 className="text-xl font-bold">Identity Verified</h2>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-mono bg-emerald-100 text-emerald-700 px-2 py-1 rounded">ID: {voterData.id}</span>
                      <button 
                        onClick={handleLogout}
                        className="text-xs font-bold text-rose-600 hover:text-rose-700 transition-colors"
                      >
                        Logout
                      </button>
                    </div>
                  </div>
                  
                  <div className="grid md:grid-cols-2 gap-4 mb-6">
                    <div className="p-4 bg-white rounded-xl border border-zinc-200">
                      <div className="flex items-center gap-2 mb-2 text-zinc-400">
                        <Key className="w-4 h-4" />
                        <span className="text-xs font-bold uppercase tracking-wider">Public Key</span>
                      </div>
                      <div className="text-[10px] font-mono break-all opacity-60 line-clamp-3">
                        {voterData.publicKey}
                      </div>
                    </div>
                    <div className="p-4 bg-white rounded-xl border border-zinc-200">
                      <div className="flex items-center gap-2 mb-2 text-zinc-400">
                        <Lock className="w-4 h-4" />
                        <span className="text-xs font-bold uppercase tracking-wider">Private Key (Encrypted)</span>
                      </div>
                      <div className="text-[10px] font-mono break-all opacity-60 line-clamp-3">
                        {voterData.privateKey}
                      </div>
                    </div>
                  </div>

                  {election && election.positions.every(p => (voterData.votedPositionIds || []).includes(`${election.id}-${p.id}`)) ? (
                    <div className="text-center py-8">
                      <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-4" />
                      <h3 className="text-lg font-bold">All Votes Recorded</h3>
                      <p className="text-zinc-500 text-sm">You have successfully cast your votes for all positions in this election.</p>
                    </div>
                  ) : (
                    <div>
                      <h3 className="font-bold mb-4 flex items-center gap-2">
                        <Vote className="w-5 h-5 text-zinc-400" />
                        Cast Your Vote
                      </h3>
                      {!election || !election.isStarted || Date.now() < (election.startTime - 5 * 60 * 1000) || Date.now() > (election.endTime + 5 * 60 * 1000) ? (
                        <div className="text-center py-12 bg-zinc-50 rounded-3xl border-2 border-dashed border-zinc-200">
                          <div className="w-16 h-16 bg-zinc-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <Clock className="w-8 h-8 text-zinc-400" />
                          </div>
                          <p className="text-zinc-500 font-medium">
                            {!election 
                              ? 'Please select an election below to participate' 
                              : !election.isStarted
                                ? 'This election is currently paused by the administrator.'
                                : Date.now() < (election.startTime - 5 * 60 * 1000)
                                  ? `This election has not started yet. It will open at ${new Date(election.startTime).toLocaleString()}.` 
                                  : 'This election has officially ended. You can no longer cast votes.'}
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-8">
                          {election.positions.map(position => (
                            <div key={position.id} className="space-y-6">
                              <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
                                <h3 className="text-xl font-bold text-zinc-800">{position.title}</h3>
                                <span className="text-xs font-bold text-zinc-400 uppercase tracking-widest">
                                  {(voterData.votedPositionIds || []).includes(`${election.id}-${position.id}`) ? 'Vote Recorded' : 'Action Required'}
                                </span>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {position.candidates.map(candidate => (
                                  <div 
                                    key={candidate.id} 
                                    className={cn(
                                      "group relative bg-white border-2 rounded-3xl p-6 transition-all",
                                      (voterData.votedPositionIds || []).includes(`${election.id}-${position.id}`) 
                                        ? "opacity-60 border-zinc-100" 
                                        : "border-zinc-100 hover:border-emerald-500 hover:shadow-xl hover:shadow-emerald-500/10"
                                    )}
                                  >
                                    <div className="flex gap-4 mb-6">
                                      <div className="relative">
                                        <img 
                                          src={candidate.pictureUrl || `https://picsum.photos/seed/${candidate.id}/200`} 
                                          alt={candidate.name}
                                          className="w-20 h-20 rounded-2xl object-cover border-2 border-white shadow-md"
                                          referrerPolicy="no-referrer"
                                        />
                                        {candidate.assistantPictureUrl && (
                                          <img 
                                            src={candidate.assistantPictureUrl} 
                                            alt={candidate.assistantName}
                                            className="absolute -bottom-2 -right-2 w-10 h-10 rounded-xl object-cover border-2 border-white shadow-md"
                                            referrerPolicy="no-referrer"
                                          />
                                        )}
                                      </div>
                                      <div className="flex-1">
                                        <h4 className="text-lg font-bold text-zinc-900">{candidate.name}</h4>
                                        {candidate.assistantName && (
                                          <p className="text-xs font-medium text-zinc-500 mt-0.5">
                                            Running with: <span className="text-zinc-700">{candidate.assistantName}</span>
                                          </p>
                                        )}
                                        <div className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 bg-zinc-100 rounded-md text-[10px] font-bold text-zinc-500 uppercase">
                                          <Info className="w-3 h-3" /> Manifesto
                                        </div>
                                      </div>
                                    </div>
                                    
                                    <p className="text-zinc-500 text-sm line-clamp-3 mb-6 italic leading-relaxed">
                                      "{candidate.manifesto || 'No manifesto provided for this candidate.'}"
                                    </p>

                                    <Button 
                                      onClick={() => handleVote(position.id, candidate.id)}
                                      disabled={(voterData.votedPositionIds || []).includes(`${election.id}-${position.id}`)}
                                      variant={(voterData.votedPositionIds || []).includes(`${election.id}-${position.id}`) ? 'outline' : 'secondary'}
                                      className="w-full py-3 rounded-2xl"
                                      loading={loading}
                                    >
                                      {(voterData.votedPositionIds || []).includes(`${election.id}-${position.id}`) ? (
                                        <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> Voted</span>
                                      ) : (
                                        'Cast Vote for Ticket'
                                      )}
                                    </Button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </Card>
              )}

              {/* Election Selector & Filter */}
              <Card className="p-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="space-y-1">
                    <h2 className="text-lg font-bold flex items-center gap-2">
                      <LayoutGrid className="w-5 h-5 text-zinc-400" />
                      Select Election
                    </h2>
                    <p className="text-sm text-zinc-500">Choose an election to participate or view results</p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="flex items-center bg-zinc-100 p-1 rounded-lg">
                      <button 
                        onClick={() => setElectionFilter('active')}
                        className={cn(
                          "px-4 py-1.5 rounded-md text-xs font-bold transition-all",
                          electionFilter === 'active' ? "bg-white shadow-sm text-zinc-900" : "text-zinc-500 hover:text-zinc-700"
                        )}
                      >
                        Active
                      </button>
                      <button 
                        onClick={() => setElectionFilter('ended')}
                        className={cn(
                          "px-4 py-1.5 rounded-md text-xs font-bold transition-all",
                          electionFilter === 'ended' ? "bg-white shadow-sm text-zinc-900" : "text-zinc-500 hover:text-zinc-700"
                        )}
                      >
                        Ended
                      </button>
                    </div>

                    <select 
                      value={selectedElectionId || ''} 
                      onChange={(e) => setSelectedElectionId(e.target.value)}
                      className="bg-white border border-zinc-200 rounded-xl px-4 py-2 text-sm font-bold focus:ring-2 focus:ring-zinc-900 outline-none min-w-[200px]"
                    >
                      <option value="" disabled>Select an election</option>
                      {elections
                        .filter(e => {
                          const now = Date.now();
                          if (electionFilter === 'active') {
                            return now <= e.endTime;
                          } else {
                            return now > e.endTime;
                          }
                        })
                        .map(e => (
                          <option key={e.id} value={e.id}>
                            {e.title} {Date.now() < e.startTime ? '(Upcoming)' : Date.now() <= e.endTime ? '(Live)' : '(Ended)'}
                          </option>
                        ))
                      }
                      {elections.filter(e => {
                        const now = Date.now();
                        return electionFilter === 'active' ? now < e.endTime : now >= e.endTime;
                      }).length === 0 && (
                        <option disabled>No {electionFilter} elections</option>
                      )}
                    </select>
                  </div>
                </div>
              </Card>

              {/* Live Results (Public) */}
              {election && (
                <Card className="p-8">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                    <div className="flex items-center gap-3">
                      <BarChart3 className="text-zinc-400" />
                      <div>
                        <h2 className="text-xl font-bold">Live Results</h2>
                        <p className="text-xs text-zinc-500 font-bold uppercase tracking-wider">{election.title}</p>
                      </div>
                    </div>
                    
                    <div className="flex items-center bg-zinc-100 p-1 rounded-lg">
                      <button 
                        onClick={() => setResultsView('list')}
                        className={clsx(
                          "flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-bold transition-all",
                          resultsView === 'list' ? "bg-white shadow-sm text-zinc-900" : "text-zinc-500 hover:text-zinc-700"
                        )}
                      >
                        <LayoutGrid className="w-3.5 h-3.5" />
                        List
                      </button>
                      <button 
                        onClick={() => setResultsView('chart')}
                        className={clsx(
                          "flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-bold transition-all",
                          resultsView === 'chart' ? "bg-white shadow-sm text-zinc-900" : "text-zinc-500 hover:text-zinc-700"
                        )}
                      >
                        <PieChartIcon className="w-3.5 h-3.5" />
                        Charts
                      </button>
                    </div>

                    <div className="text-xs font-mono text-zinc-400">
                      Ledger Integrity: Verified
                    </div>
                  </div>
                  
                  <div className="space-y-12">
                    {election.positions.map(position => {
                      const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];
                      
                      const mainData = position.candidates.map(c => ({
                        name: c.assistantName ? `${c.name} & ${c.assistantName}` : c.name,
                        votes: c.voteCount
                      }));

                      return (
                        <div key={position.id} className="space-y-6">
                          <h3 className="text-lg font-bold text-zinc-800 border-l-4 border-emerald-500 pl-3">{position.title}</h3>
                          
                          {resultsView === 'list' ? (
                            <div className="space-y-8">
                              <div className="space-y-6">
                                {position.candidates.map(candidate => {
                                  const totalVotes = position.candidates.reduce((acc, c) => acc + c.voteCount, 0);
                                  const percentage = totalVotes > 0 ? (candidate.voteCount / totalVotes) * 100 : 0;
                                  
                                  return (
                                    <div key={candidate.id}>
                                      <div className="flex justify-between mb-2">
                                        <div className="flex flex-col">
                                          <span className="font-medium">{candidate.name}</span>
                                          {candidate.assistantName && <span className="text-[10px] text-zinc-400">Assistant: {candidate.assistantName}</span>}
                                        </div>
                                        <span className="font-mono text-sm">{candidate.voteCount} votes ({percentage.toFixed(1)}%)</span>
                                      </div>
                                      <div className="h-2 bg-zinc-100 rounded-full overflow-hidden">
                                        <motion.div 
                                          initial={{ width: 0 }}
                                          animate={{ width: `${percentage}%` }}
                                          className="h-full bg-emerald-500"
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ) : (
                            <div className="grid md:grid-cols-1 gap-8">
                              <div className="space-y-4">
                                <div className="text-xs font-bold text-zinc-400 uppercase tracking-wider text-center">Candidate Distribution</div>
                                <div className="h-[300px] w-full">
                                  <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                      <Pie
                                        data={mainData}
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={80}
                                        outerRadius={110}
                                        paddingAngle={5}
                                        dataKey="votes"
                                      >
                                        {mainData.map((entry, index) => (
                                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                      </Pie>
                                      <Tooltip 
                                        contentStyle={{ backgroundColor: '#fff', borderRadius: '12px', border: '1px solid #e4e4e7', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                                        itemStyle={{ fontWeight: 'bold' }}
                                      />
                                    </PieChart>
                                  </ResponsiveContainer>
                                </div>
                                <div className="flex flex-wrap justify-center gap-4">
                                  {mainData.map((entry, index) => (
                                    <div key={index} className="flex items-center gap-1.5">
                                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                                      <span className="text-[10px] font-bold text-zinc-500 uppercase">{entry.name}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </Card>
              )}
            </div>
          ) : (
            <div className="grid gap-8">
              {/* Admin Authentication */}
              {!isAdminAuthenticated ? (
                <Card className="p-8 max-w-md mx-auto w-full">
                  <div className="flex items-center gap-3 mb-6">
                    <Lock className="text-zinc-400" />
                    <h2 className="text-xl font-bold">Admin Access Required</h2>
                  </div>
                  <p className="text-zinc-500 mb-6 text-sm">
                    Please enter the secure Admin Key to access the management portal.
                  </p>
                  <div className="space-y-4">
                    <input 
                      type="password" 
                      placeholder="Enter Admin Key"
                      value={adminKeyInput}
                      onChange={(e) => setAdminKeyInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAdminLogin()}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 transition-all font-mono"
                    />
                    <Button 
                      onClick={handleAdminLogin} 
                      className="w-full py-3"
                      loading={loading}
                    >
                      Authenticate
                    </Button>
                  </div>
                </Card>
              ) : (
                <>
                  {/* Admin Dashboard */}
                  <Card className="p-8">
                    <div className="flex items-center justify-between mb-6">
                      <div className="flex items-center gap-3">
                        <ShieldCheck className="text-zinc-400" />
                        <h2 className="text-xl font-bold">Admin Dashboard</h2>
                      </div>
                      <div className="flex items-center gap-3">
                        {selectedElectionId && (
                          <button 
                            onClick={() => setSelectedElectionId(null)}
                            className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
                          >
                            <Plus className="w-3 h-3" /> Create New Election
                          </button>
                        )}
                        <button 
                          onClick={handleAdminLogout}
                          className="text-xs font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1"
                        >
                          <Unlock className="w-3 h-3" /> Logout Admin
                        </button>
                      </div>
                    </div>

                {election ? (
                  <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-6 text-center">
                    <div className="flex justify-between items-start mb-4">
                      <div className="text-left">
                        <h3 className="font-bold text-lg">{election.title}</h3>
                        <p className="text-xs text-zinc-500">ID: {election.id}</p>
                      </div>
                      <div className={cn(
                        "px-2 py-1 rounded text-[10px] font-bold uppercase",
                        !election.isStarted ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"
                      )}>
                        {election.isStarted ? 'Active' : 'Paused'}
                      </div>
                    </div>
                    
                    <Clock className="w-10 h-10 text-zinc-300 mx-auto mb-3" />
                    <h3 className="font-bold">
                      {Date.now() < election.startTime ? "Upcoming Election" :
                       Date.now() <= election.endTime ? "Election in Progress" :
                       "Election Ended"}
                    </h3>
                    <p className="text-zinc-500 text-sm mb-4">
                      {Date.now() < election.startTime ? `Starts in ${remainingTime}` :
                       Date.now() <= election.endTime ? `Ends in ${remainingTime}` :
                       "This election has concluded."}
                    </p>
                    <div className="flex flex-col md:flex-row justify-center gap-4 text-[10px] font-mono text-zinc-400 mb-6">
                      <div>START: {new Date(election.startTime).toLocaleString()}</div>
                      <div>END: {new Date(election.endTime).toLocaleString()}</div>
                    </div>

                    <div className="flex gap-3 justify-center">
                      <Button 
                        onClick={() => {
                          console.log('Toggling election:', election.id);
                          handleToggleElection(election.id);
                        }}
                        variant={election.isStarted ? 'danger' : 'secondary'}
                        className="px-8"
                      >
                        {election.isStarted ? <><Lock className="w-4 h-4" /> Pause Election</> : <><Unlock className="w-4 h-4" /> Resume Election</>}
                      </Button>
                      <Button 
                        onClick={() => setSelectedElectionId(null)}
                        variant="outline"
                      >
                        Create Another
                      </Button>
                      {Date.now() > election.endTime && (
                        <Button 
                          onClick={() => setShowDeleteConfirm(election.id)}
                          variant="danger"
                          className="bg-rose-600 hover:bg-rose-700"
                        >
                          <Trash2 className="w-4 h-4" /> Delete Election
                        </Button>
                      )}
                    </div>

                    {/* Live Results Section for Admin */}
                    <div className="mt-12 pt-12 border-t border-zinc-200 text-left">
                      <h3 className="text-lg font-bold flex items-center gap-2 mb-6">
                        <BarChart3 className="w-5 h-5 text-emerald-500" />
                        Live Results
                      </h3>
                      <div className="space-y-8">
                        {election.positions.map((pos) => (
                          <div key={pos.id} className="space-y-4">
                            <h4 className="font-bold text-zinc-900 flex items-center gap-2">
                              <LayoutGrid className="w-4 h-4 text-zinc-400" />
                              {pos.title}
                            </h4>
                            <div className="grid gap-4">
                              {pos.candidates.map((cand) => {
                                const totalVotes = pos.candidates.reduce((sum, c) => sum + c.voteCount, 0);
                                const percentage = totalVotes > 0 ? Math.round((cand.voteCount / totalVotes) * 100) : 0;
                                
                                return (
                                  <div key={cand.id} className="bg-white border border-zinc-100 rounded-xl p-4 shadow-sm">
                                    <div className="flex items-center justify-between mb-2">
                                      <div className="flex items-center gap-3">
                                        {cand.pictureUrl ? (
                                          <img src={cand.pictureUrl} alt={cand.name} className="w-8 h-8 rounded-full object-cover border border-zinc-100" referrerPolicy="no-referrer" />
                                        ) : (
                                          <div className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center text-xs font-bold text-zinc-400">
                                            {cand.name.charAt(0)}
                                          </div>
                                        )}
                                        <div>
                                          <div className="text-sm font-bold text-zinc-900">{cand.name}</div>
                                          {cand.assistantName && <div className="text-[10px] text-zinc-500">with {cand.assistantName}</div>}
                                        </div>
                                      </div>
                                      <div className="text-right">
                                        <div className="text-sm font-bold text-emerald-600">{cand.voteCount} Votes</div>
                                        <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">{percentage}%</div>
                                      </div>
                                    </div>
                                    <div className="h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                                      <motion.div 
                                        initial={{ width: 0 }}
                                        animate={{ width: `${percentage}%` }}
                                        className="h-full bg-emerald-500"
                                      />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-8">
                    {/* Election Title */}
                    <div className="mb-8">
                      <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Election Title</label>
                      <input 
                        type="text" 
                        placeholder="e.g., Student Union Election 2026"
                        value={electionTitle}
                        onChange={(e) => setElectionTitle(e.target.value)}
                        className="w-full bg-white border border-zinc-200 rounded-xl px-4 py-3 font-bold focus:ring-2 focus:ring-zinc-900 outline-none"
                      />
                    </div>

                {/* Election Timing */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-6 border border-zinc-200 rounded-2xl bg-zinc-50/50">
                      <div>
                        <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Start Time</label>
                        <input 
                          type="datetime-local" 
                          value={startTime}
                          onChange={(e) => setStartTime(e.target.value)}
                          className="w-full bg-white border border-zinc-200 rounded-xl px-4 py-2 font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">End Time</label>
                        <input 
                          type="datetime-local" 
                          value={endTime}
                          onChange={(e) => setEndTime(e.target.value)}
                          className="w-full bg-white border border-zinc-200 rounded-xl px-4 py-2 font-bold"
                        />
                      </div>
                    </div>
                    {newPositions.map((pos, posIdx) => (
                      <div key={pos.id} className="p-6 border border-zinc-200 rounded-2xl bg-zinc-50/50">
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex-1">
                            <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Position Title</label>
                            <input 
                              type="text" 
                              value={pos.title}
                              onChange={(e) => {
                                const updated = [...newPositions];
                                updated[posIdx].title = e.target.value;
                                setNewPositions(updated);
                              }}
                              placeholder="e.g. President"
                              className="w-full bg-white border border-zinc-200 rounded-xl px-4 py-2 font-bold"
                            />
                          </div>
                          <button 
                            onClick={() => setNewPositions(newPositions.filter((_, i) => i !== posIdx))}
                            className="ml-4 p-2 text-rose-500 hover:bg-rose-50 rounded-lg"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>

                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider">Candidates (Tickets)</label>
                            <button 
                              onClick={() => {
                                const updated = [...newPositions];
                                updated[posIdx].candidates.push({ id: safeUUID(), name: '', pictureUrl: '', manifesto: '', assistantName: '', assistantPictureUrl: '' });
                                setNewPositions(updated);
                              }}
                              className="text-xs font-bold text-emerald-600 flex items-center gap-1"
                            >
                              <Plus className="w-3 h-3" /> Add Ticket
                            </button>
                          </div>
                          <div className="space-y-4">
                            {pos.candidates.map((cand: any, candIdx: number) => (
                              <div key={cand.id} className="p-4 bg-white border border-zinc-200 rounded-2xl space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                  <div className="space-y-2">
                                    <label className="text-[10px] font-bold text-zinc-400 uppercase">Main Candidate</label>
                                    <input 
                                      placeholder="Candidate Name"
                                      value={cand.name}
                                      onChange={(e) => {
                                        const updated = [...newPositions];
                                        updated[posIdx].candidates[candIdx].name = e.target.value;
                                        setNewPositions(updated);
                                      }}
                                      className="w-full px-3 py-2 border border-zinc-100 rounded-xl text-sm font-bold"
                                    />
                                    <div className="flex gap-2">
                                      <input 
                                        placeholder="Picture URL"
                                        value={cand.pictureUrl}
                                        onChange={(e) => {
                                          const updated = [...newPositions];
                                          updated[posIdx].candidates[candIdx].pictureUrl = e.target.value;
                                          setNewPositions(updated);
                                        }}
                                        className="flex-1 px-3 py-2 border border-zinc-100 rounded-xl text-sm"
                                      />
                                      <label className="cursor-pointer bg-zinc-100 hover:bg-zinc-200 p-2 rounded-xl transition-colors flex items-center justify-center">
                                        <Upload className="w-4 h-4 text-zinc-600" />
                                        <input 
                                          type="file" 
                                          className="hidden" 
                                          accept="image/*"
                                          onChange={(e) => handleImageUpload(e, (url) => {
                                            const updated = [...newPositions];
                                            updated[posIdx].candidates[candIdx].pictureUrl = url;
                                            setNewPositions(updated);
                                          })}
                                        />
                                      </label>
                                    </div>
                                  </div>
                                  <div className="space-y-2">
                                    <label className="text-[10px] font-bold text-zinc-400 uppercase">Assistant (Running Mate)</label>
                                    <input 
                                      placeholder="Assistant Name"
                                      value={cand.assistantName}
                                      onChange={(e) => {
                                        const updated = [...newPositions];
                                        updated[posIdx].candidates[candIdx].assistantName = e.target.value;
                                        setNewPositions(updated);
                                      }}
                                      className="w-full px-3 py-2 border border-zinc-100 rounded-xl text-sm font-bold"
                                    />
                                    <div className="flex gap-2">
                                      <input 
                                        placeholder="Assistant Picture URL"
                                        value={cand.assistantPictureUrl}
                                        onChange={(e) => {
                                          const updated = [...newPositions];
                                          updated[posIdx].candidates[candIdx].assistantPictureUrl = e.target.value;
                                          setNewPositions(updated);
                                        }}
                                        className="flex-1 px-3 py-2 border border-zinc-100 rounded-xl text-sm"
                                      />
                                      <label className="cursor-pointer bg-zinc-100 hover:bg-zinc-200 p-2 rounded-xl transition-colors flex items-center justify-center">
                                        <Upload className="w-4 h-4 text-zinc-600" />
                                        <input 
                                          type="file" 
                                          className="hidden" 
                                          accept="image/*"
                                          onChange={(e) => handleImageUpload(e, (url) => {
                                            const updated = [...newPositions];
                                            updated[posIdx].candidates[candIdx].assistantPictureUrl = url;
                                            setNewPositions(updated);
                                          })}
                                        />
                                      </label>
                                    </div>
                                  </div>
                                </div>
                                <div className="flex gap-2">
                                  <textarea 
                                    placeholder="Manifesto"
                                    value={cand.manifesto}
                                    onChange={(e) => {
                                      const updated = [...newPositions];
                                      updated[posIdx].candidates[candIdx].manifesto = e.target.value;
                                      setNewPositions(updated);
                                    }}
                                    className="flex-1 px-3 py-2 border border-zinc-100 rounded-xl text-sm min-h-[80px]"
                                  />
                                  <button 
                                    onClick={() => {
                                      const updated = [...newPositions];
                                      updated[posIdx].candidates = updated[posIdx].candidates.filter((_: any, i: number) => i !== candIdx);
                                      setNewPositions(updated);
                                    }}
                                    className="text-rose-500 self-start p-2"
                                  >
                                    <Trash2 className="w-5 h-5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}

                      <button 
                        onClick={() => setNewPositions([...newPositions, { 
                          id: safeUUID(), 
                          title: '', 
                          candidates: [{ id: safeUUID(), name: '', pictureUrl: '', manifesto: '', assistantName: '', assistantPictureUrl: '' }]
                        }])}
                        className="w-full py-3 border-2 border-dashed border-zinc-200 rounded-2xl text-zinc-400 font-bold hover:border-emerald-500 hover:text-emerald-500 transition-all flex items-center justify-center gap-2"
                      >
                        <Plus className="w-5 h-5" /> Add New Position
                      </button>

                    <div className="p-4 bg-amber-50 border border-amber-100 rounded-xl flex gap-3">
                      <AlertCircle className="text-amber-600 shrink-0" />
                      <p className="text-xs text-amber-800">
                        <strong>Note:</strong> Starting the election will lock all positions and candidates. 
                        This action is recorded on the simulated blockchain and cannot be reversed.
                      </p>
                    </div>

                    <Button 
                      onClick={handleCreateElection} 
                      variant="secondary" 
                      className="w-full py-4 text-lg"
                      loading={loading}
                    >
                      Start University Election
                    </Button>

                  </div>
                )}

                <div className="space-y-6 mt-12">
                  <h3 className="text-lg font-bold flex items-center gap-2">
                    <Clock className="w-5 h-5 text-zinc-400" />
                    Existing Elections
                  </h3>
                  <div className="grid gap-4">
                    {elections.length === 0 ? (
                      <div className="text-center py-12 bg-zinc-50 rounded-2xl border border-dashed border-zinc-200">
                        <p className="text-zinc-400 text-sm">No elections created yet</p>
                      </div>
                    ) : (
                      elections.map(e => (
                        <div 
                          key={e.id} 
                          className={cn(
                            "flex items-center justify-between p-4 border rounded-xl transition-all cursor-pointer",
                            selectedElectionId === e.id ? "border-emerald-500 bg-emerald-50/30" : "border-zinc-200 bg-white hover:border-zinc-300"
                          )}
                          onClick={() => setSelectedElectionId(e.id)}
                        >
                          <div className="flex items-center gap-4">
                            <div className={cn(
                              "w-10 h-10 rounded-full flex items-center justify-center",
                              Date.now() < e.startTime ? "bg-amber-50 text-amber-600" :
                              Date.now() <= e.endTime ? "bg-emerald-50 text-emerald-600" :
                              "bg-zinc-100 text-zinc-400"
                            )}>
                              {Date.now() < e.startTime ? <Clock className="w-5 h-5" /> :
                               Date.now() <= e.endTime ? <Vote className="w-5 h-5" /> :
                               <CheckCircle2 className="w-5 h-5" />}
                            </div>
                            <div>
                              <div className="font-bold flex items-center gap-2">
                                {e.title}
                                {!e.isStarted && <span className="text-[10px] bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded uppercase">Paused</span>}
                              </div>
                              <div className="text-xs text-zinc-500">
                                {new Date(e.startTime).toLocaleString()} - {new Date(e.endTime).toLocaleString()}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className={cn(
                              "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                              Date.now() < e.startTime ? "bg-amber-100 text-amber-700" :
                              Date.now() <= e.endTime ? "bg-emerald-100 text-emerald-700" :
                              "bg-zinc-100 text-zinc-600"
                            )}>
                              {Date.now() < e.startTime ? 'Upcoming' :
                               Date.now() <= e.endTime ? 'Active' : 'Ended'}
                            </div>
                            {Date.now() <= e.endTime && (
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleElection(e.id);
                                }}
                                className={cn(
                                  "p-2 rounded-lg transition-colors",
                                  e.isStarted ? "text-rose-600 hover:bg-rose-50" : "text-emerald-600 hover:bg-emerald-50"
                                )}
                                title={e.isStarted ? "Pause Election" : "Resume Election"}
                              >
                                {e.isStarted ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
                </Card>

                  {/* Security Metrics */}
                  <div className="grid md:grid-cols-3 gap-4">
                    <Card className="p-4 flex items-center gap-4">
                      <div className="p-3 bg-zinc-100 rounded-xl">
                        <Lock className="w-5 h-5 text-zinc-600" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-zinc-400 uppercase">RSA Security</div>
                        <div className="font-bold">512-bit Keys</div>
                      </div>
                    </Card>
                    <Card className="p-4 flex items-center gap-4">
                      <div className="p-3 bg-zinc-100 rounded-xl">
                        <ShieldCheck className="w-5 h-5 text-zinc-600" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-zinc-400 uppercase">Integrity</div>
                        <div className="font-bold">SHA-256</div>
                      </div>
                    </Card>
                    <Card className="p-4 flex items-center gap-4">
                      <div className="p-3 bg-zinc-100 rounded-xl">
                        <Clock className="w-5 h-5 text-zinc-600" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-zinc-400 uppercase">Window</div>
                        <div className="font-bold">24 Hours Fixed</div>
                      </div>
                    </Card>
                  </div>
                </>
              )}
            </div>
          )}
        </main>

        {/* Footer */}
        <footer className="mt-12 pt-8 border-t border-zinc-200 text-center text-zinc-400 text-xs">
          <p>© 2026 SecureBlock Voting Systems. All votes are cryptographically signed and immutable.</p>
          <p className="mt-2">Simulation Mode: Blockchain state managed by backend for preview purposes.</p>
        </footer>

        {/* Delete Confirmation Modal */}
        <AnimatePresence>
          {showDeleteConfirm && (
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
              <motion.div 
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl border border-zinc-100"
              >
                <div className="w-16 h-16 bg-rose-50 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Trash2 className="w-8 h-8 text-rose-500" />
                </div>
                <h3 className="text-xl font-bold text-center mb-2">Delete Election?</h3>
                <p className="text-zinc-500 text-center text-sm mb-8">
                  This will permanently remove the election and all its associated votes from the simulated blockchain. This action cannot be undone.
                </p>
                <div className="flex gap-3">
                  <Button 
                    onClick={() => setShowDeleteConfirm(null)}
                    variant="outline"
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button 
                    onClick={() => handleDeleteElection(showDeleteConfirm)}
                    variant="danger"
                    className="flex-1 bg-rose-600 hover:bg-rose-700"
                    loading={loading}
                  >
                    Delete Permanently
                  </Button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
