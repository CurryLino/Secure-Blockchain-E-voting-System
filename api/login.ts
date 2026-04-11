// Mock API for voter login
const voters = new Map(); // Shared state

export const POST = async (request: Request) => {
  const { voterId } = await request.json();
  if (!voterId) {
    return new Response(JSON.stringify({ error: 'Voter ID required' }), { status: 400 });
  }

  const voter = voters.get(voterId);
  if (!voter) {
    return new Response(JSON.stringify({ error: 'Voter not found' }), { status: 404 });
  }

  return new Response(JSON.stringify(voter), { status: 200 });
};
