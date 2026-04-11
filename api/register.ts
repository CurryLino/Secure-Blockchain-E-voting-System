// Mock API for voter registration
const voters = new Map();

export const POST = async (request) => {
  const { voterId } = await request.json();
  if (!voterId) {
    return new Response(JSON.stringify({ error: 'Voter ID required' }), { status: 400 });
  }
  if (voters.has(voterId)) {
    return new Response(JSON.stringify({ error: 'Voter already registered' }), { status: 400 });
  }

  const { publicKey, privateKey } = generateKeys();
  voters.set(voterId, {
    publicKey,
    privateKey,
    votedPositionIds: [],
    hasVoted: false
  });
  return new Response(JSON.stringify({ publicKey, privateKey, votedPositionIds: [], hasVoted: false }), { status: 200 });
};

function generateKeys() {
  // Mock RSA keys using node-forge (client-side equivalent)
  const pki = forge.pki;
  const keys = pki.rsa.generateKeyPair({ bits: 2048 });
  return {
    publicKey: pki.publicKeyToPem(keys.publicKey),
    privateKey: pki.privateKeyToPem(keys.privateKey)
  };
}
