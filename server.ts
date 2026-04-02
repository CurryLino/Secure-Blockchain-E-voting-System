import express from 'express';
import cors from 'cors';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import crypto from 'crypto';
import NodeRSA from 'node-rsa';

// --- Types & Interfaces ---
interface Voter {
  id: string;
  publicKey: string;
  privateKey: string; // Stored for simulation purposes
  votedPositionIds: string[]; // Track which positions the voter has already voted for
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

async function startServer() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  // --- API Routes ---

  // 1. Voter Registration
  app.post('/api/register', (req, res) => {
    const { voterId } = req.body;
    if (!voterId) return res.status(400).json({ error: 'Voter ID required' });
    if (voters.has(voterId)) return res.status(400).json({ error: 'Voter already registered' });

    // Generate RSA Key Pair
    const key = new NodeRSA({ b: 512 });
    const privateKey = key.exportKey('private');
    const publicKey = key.exportKey('public');

    voters.set(voterId, {
      id: voterId,
      publicKey,
      privateKey, // Stored for simulation purposes to allow "logging back in"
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

  // 1.1 Voter Login
  app.post('/api/login', (req, res) => {
    const { voterId } = req.body;
    if (!voterId) return res.status(400).json({ error: 'Voter ID required' });
    
    const voter = voters.get(voterId);
    if (!voter) return res.status(404).json({ error: 'Voter not found' });

    res.json({
      id: voter.id,
      publicKey: voter.publicKey,
      privateKey: (voter as any).privateKey, // Return the stored private key for simulation
      votedPositionIds: voter.votedPositionIds,
      hasVoted: voter.votedPositionIds.length > 0
    });
  });

  // 2. Create Election (Admin)
  app.post('/api/admin/create-election', (req, res) => {
    try {
      const { title, positions, startTime: customStartTime, endTime: customEndTime } = req.body;
      console.log(`[Admin] Attempting to create election: "${title}"`);
      
      if (!positions || !Array.isArray(positions) || positions.length === 0) {
        return res.status(400).json({ error: 'At least one position is required' });
      }

      // Validate positions and candidates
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
      console.log(`[Admin] Election created successfully: ${newElection.id} (${newElection.title})`);
      res.json({ message: 'Election created successfully', election: newElection });
    } catch (error) {
      console.error('Error creating election:', error);
      res.status(500).json({ error: 'Internal server error while creating election' });
    }
  });

  app.post('/api/admin/toggle-election', (req, res) => {
    const { electionId } = req.body;
    const election = elections.find(e => e.id === electionId);
    if (!election) return res.status(404).json({ error: 'Election not found' });

    election.isStarted = !election.isStarted;
    res.json({ message: `Election ${election.isStarted ? 'resumed' : 'paused'}`, isStarted: election.isStarted });
  });

  app.post('/api/admin/delete-election', (req, res) => {
    const { electionId } = req.body;
    const index = elections.findIndex(e => e.id === electionId);
    if (index === -1) return res.status(404).json({ error: 'Election not found' });

    // Remove associated votes to keep state consistent
    const votesBefore = votes.length;
    for (let i = votes.length - 1; i >= 0; i--) {
      if (votes[i].electionId === electionId) {
        votes.splice(i, 1);
      }
    }
    
    elections.splice(index, 1);
    console.log(`[Admin] Election deleted: ${electionId}. Removed ${votesBefore - votes.length} votes.`);
    res.json({ message: 'Election deleted successfully' });
  });

  // 3. Cast Vote
  app.post('/api/vote', (req, res) => {
    const { electionId, voterId, positionId, candidateId, signature, timestamp } = req.body;

    // 1. Find election
    const election = elections.find(e => e.id === electionId);
    if (!election) return res.status(404).json({ error: 'Election not found' });

    // 2. Check if election is active
    const now = Date.now();
    const GRACE_PERIOD = 5 * 60 * 1000; // 5 minutes grace period for clock drift
    
    console.log(`[Vote] Checking activity for ${electionId}: now=${now}, start=${election.startTime}, end=${election.endTime}, isStarted=${election.isStarted}`);
    
    if (!election.isStarted) {
      console.warn(`[Vote] Rejected: Election ${electionId} is paused.`);
      return res.status(400).json({ error: 'Election is paused' });
    }

    if (now < (election.startTime - GRACE_PERIOD)) {
      console.warn(`[Vote] Rejected: Election ${electionId} hasn't started yet. (now=${now}, start=${election.startTime})`);
      return res.status(400).json({ error: 'Election has not started yet' });
    }

    if (now > (election.endTime + GRACE_PERIOD)) {
      console.warn(`[Vote] Rejected: Election ${electionId} has already ended. (now=${now}, end=${election.endTime})`);
      return res.status(400).json({ error: 'Election has already ended' });
    }

    // 3. Verify Voter
    const voter = voters.get(voterId);
    if (!voter) return res.status(404).json({ error: 'Voter not found' });
    
    // Check if voter has already voted for this specific position in this election
    const voteKey = `${electionId}-${positionId}`;
    if (voter.votedPositionIds.includes(voteKey)) {
      return res.status(400).json({ error: `Already voted for this position in this election` });
    }

    // 4. Verify Position & Candidate
    const position = election.positions.find(p => p.id === positionId);
    if (!position) return res.status(400).json({ error: 'Invalid position' });

    const candidate = position.candidates.find(c => c.id === candidateId);
    if (!candidate) return res.status(400).json({ error: 'Invalid candidate' });

    // 5. Verify Digital Signature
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

      // 6. Record Vote
      const voteEntry: SignedVote = { electionId, voterId, positionId, candidateId, signature, timestamp };
      votes.push(voteEntry);
      
      // Update counts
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

  // 4. Get Election Status & Results
  // Middleware to set CSP headers
  app.use((req, res, next) => {
    // Set a permissive CSP for development to resolve script loading issues
    res.setHeader(
      'Content-Security-Policy',
      "default-src * 'unsafe-inline' 'unsafe-eval' data: blob:; script-src * 'unsafe-inline' 'unsafe-eval' data: blob:; connect-src * 'unsafe-inline'; img-src * data: blob:; frame-src *; style-src * 'unsafe-inline';"
    );
    next();
  });

  app.get('/api/status', (req, res) => {
    res.json({
      elections,
      totalVotes: votes.length,
      integrityHash: calculateHash(votes)
    });
  });

  // --- Vite Integration ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
