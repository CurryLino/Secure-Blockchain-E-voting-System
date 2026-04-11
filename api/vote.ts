// Mock API for voting with signature verification
import forge from 'node-forge';
const voters = new Map();

export const POST = async (request: Request) => {
  const { electionId, voterId, positionId, candidateId, signature, timestamp } = await request.json();

  const voter = voters.get(voterId);
  if (!voter) {
    return new Response(JSON.stringify({ error: 'Voter not found' }), { status: 404 });
  }

  if (voter.votedPositionIds.includes(positionId)) {
    return new Response(JSON.stringify({ error: 'Already voted for this position' }), { status: 400 });
  }

  // Verify signature
  const dataToVerify = { electionId, voterId, positionId, candidateId, timestamp };
  const publicKey = forge.pki.publicKeyFromPem(voter.publicKey);
  const md = forge.md.sha256.create();
  md.update(JSON.stringify(dataToVerify), 'utf8');
  const decodedSig = forge.util.decode64(signature);

  const isValid = publicKey.verify(md.digest().bytes(), decodedSig);
  if (!isValid) {
    return new Response(JSON.stringify({ error: 'Invalid signature' }), { status: 401 });
  }

  voter.votedPositionIds.push(positionId);
  voter.hasVoted = voter.votedPositionIds.length > 0;

  // Update candidate vote count (mock)
  // In real impl, update DB/election state

  return new Response(JSON.stringify({
    ...voter,
    transactionHash: '0x' + forge.util.bytesToHex(forge.random.getBytesSync(16))
  }), { status: 200 });
};
