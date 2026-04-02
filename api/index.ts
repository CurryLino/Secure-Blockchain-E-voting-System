import express from 'express';
import cors from 'cors';
import crypto from 'crypto';
import NodeRSA from 'node-rsa';
import dotenv from 'dotenv';

// Load env vars
dotenv.config();

// --- Types & Interfaces ---
interface Voter {
  id: string;
  publicKey: string;
  privateKey: string;
  votedPositionIds: string[];
  hasVoted: boolean;
}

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

interface SignedVote {
  electionId: string;
  voterId: string;
  positionId: string;
  candidateId: string;
  signature: string;
  timestamp: number;
}

// --- Mock Blockchain State ---
let elections: Election[] = [];
const voters = new Map<string, Voter>();
const votes: SignedVote[] = [];

// --- Helper Functions ---
function calculateHash(data: any): string {
  return crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
}

const app = express();
app.use(cors());
app.use(express.json());

// CSP for production
app.use((req, res, next) => {
  res.setHeader(
    'Content-Security-Policy',
    "default-src * 'unsafe-inline' 'unsafe-eval' data: blob:; script-src * 'unsafe-inline' 'unsafe-eval' data: blob:; connect-src * 'unsafe-inline'; img-src * data: blob:; frame-src *; style-src * 'unsafe-inline';"
  );
  next();
});

// --- API Routes --- (same as original server.ts)

app.post('/register', (req, res) => {
  const { voterId } = req.body;
  if (!voterId) return res.status(400).json({ error: 'Voter ID required' });
  if (voters.has(voterId)) return res.status(400).json({ error: 'Voter already registered' });

  const key = new NodeRSA({ b: 512 });
  const privateKey = key.exportKey('private');
  const publicKey = key.exportKey('public');

  voters.set(voterId, {
    id: voterId,
    publicKey,
    privateKey,
    votedPositionIds: [],
    hasVoted: false
  });

  res.json({
    message: 'Registration successful',
    publicKey,
    privateKey,
    votedPositionIds: [],
    hasVoted: false
  });
});

app.post('/login', (req, res) => {
  const { voterId } = req.body;
  if (!voterId) return res.status(400).json({ error: 'Voter ID required' });
  
  const voter = voters.get(voterId);
  if (!voter) return res.status(404).json({ error: 'Voter not found' });

  res.json({
    id: voter.id,
    publicKey: voter.publicKey,
    privateKey: voter.privateKey,
    votedPositionIds: voter.votedPositionIds,
    hasVoted: voter.votedPositionIds.length > 0
  });
});

app.post('/admin/create-election', (req, res) => {
  try {
    const { title, positions, startTime: customStartTime, endTime: customEndTime } = req.body;
    
    if (!positions || !Array.isArray(positions) || positions.length === 0) {
      return res.status(400).json({ error: 'At least one position is required' });
    }

    for (const pos of positions) {
      if (!pos.title || !pos.title.trim()) {
        return res.status(400).json({ error: 'All positions must have a title' });
      }
      if (!pos.candidates || !Array.isArray(pos.candidates) || pos.candidates.length === 0) {
        return res.status(400).json({ error: `Position "${pos.title}" must have at least one candidate` });
      }
      for (const cand of pos.candidates) {
        if (!cand.name || !cand.name.trim()) {
          return res.status(400).json({ error: `All candidates in "${pos.title}" must have a name` });
        }
      }
    }

    const startTime = customStartTime ? new Date(customStartTime).getTime() : Date.now();
    const endTime = customEndTime ? new Date(customEndTime).getTime() : startTime + (24 * 60 * 60 * 1000);

    if (isNaN(startTime) || isNaN(endTime)) {
      return res.status(400).json({ error: 'Invalid start or end time' });
    }

    if (endTime <= startTime) {
      return res.status(400).json({ error: 'End time must be after start time' });
    }

    const generateId = () => {
      if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
      return crypto.randomBytes(16).toString('hex');
    };

    const newElection: Election = {
      id: generateId(),
      title: title || `Election ${elections.length + 1}`,
      positions: positions.map((pos: any) => ({
        id: pos.id || generateId(),
        title: pos.title,
        candidates: pos.candidates.map((c: any) => ({
          id: c.id || generateId(),
          name: c.name,
          pictureUrl: c.pictureUrl || '',
          manifesto: c.manifesto || '',
          assistantName: c.assistantName || '',
          assistantPictureUrl: c.assistantPictureUrl || '',
          voteCount: 0
        }))
      })),
      startTime,
      endTime,
      isStarted: true
    };

    elections.push(newElection);
    res.json({ message: 'Election created successfully', election: newElection });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error while creating election' });
  }
});

app.post('/admin/toggle-election', (req, res) => {
  const { electionId } = req.body;
  const election = elections.find(e => e.id === electionId);
  if (!election) return res.status(404).json({ error: 'Election not found' });

  election.isStarted = !election.isStarted;
  res.json({ message: `Election ${election.isStarted ? 'resumed' : 'paused'}`, isStarted: election.isStarted });
});

app.post('/admin/delete-election', (req, res) => {
  const { electionId } = req.body;
  const index = elections.findIndex(e => e.id === electionId);
  if (index === -1) return res.status(404).json({ error: 'Election not found' });

  const votesBefore = votes.length;
  for (let i = votes.length - 1; i >= 0; i--) {
    if (votes[i].electionId === electionId) {
      votes.splice(i, 1);
    }
  }
  
  elections.splice(index, 1);
  res.json({ message: 'Election deleted successfully' });
});

app.post('/vote', (req, res) => {
  const { electionId, voterId, positionId, candidateId, signature, timestamp } = req.body;

  const election = elections.find(e => e.id === electionId);
  if (!election) return res.status(404).json({ error: 'Election not found' });

  const now = Date.now();
  const GRACE_PERIOD = 5 * 60 * 1000;
  
  if (!election.isStarted) {
    return res.status(400).json({ error: 'Election is paused' });
  }

  if (now < (election.startTime - GRACE_PERIOD)) {
    return res.status(400).json({ error: 'Election has not started yet' });
  }

  if (now > (election.endTime + GRACE_PERIOD)) {
    return res.status(400).json({ error: 'Election has already ended' });
  }

  const voter = voters.get(voterId);
  if (!voter) return res.status(404).json({ error: 'Voter not found' });
  
  const voteKey = `${electionId}-${positionId}`;
  if (voter.votedPositionIds.includes(voteKey)) {
    return res.status(400).json({ error: `Already voted for this position in this election` });
  }

  const position = election.positions.find(p => p.id === positionId);
  if (!position) return res.status(400).json({ error: 'Invalid position' });

  const candidate = position.candidates.find(c => c.id === candidateId);
  if (!candidate) return res.status(400).json({ error: 'Invalid candidate' });

  try {
    const dataToVerify = JSON.stringify({ electionId, voterId, positionId, candidateId, timestamp });
    
    const isValid = crypto.verify(
      'sha256',
      Buffer.from(dataToVerify),
      voter.publicKey,
      Buffer.from(signature, 'base64')
    );

    if (!isValid) {
      return res.status(401).json({ error: 'Invalid digital signature. Vote integrity compromised.' });
    }

    const voteEntry: SignedVote = { electionId, voterId, positionId, candidateId, signature, timestamp };
    votes.push(voteEntry);
    
    candidate.voteCount++;
    voter.votedPositionIds.push(voteKey);
    voter.hasVoted = true;

    res.json({ 
      message: 'Vote cast successfully', 
      transactionHash: calculateHash(voteEntry),
      votedPositionIds: voter.votedPositionIds,
      hasVoted: true
    });
  } catch (err) {
    res.status(500).json({ error: 'Signature verification failed' });
  }
});

app.get('/status', (req, res) => {
  res.json({
    elections,
    totalVotes: votes.length,
    integrityHash: calculateHash(votes)
  });
});

// Export for Vercel serverless
export default app;

