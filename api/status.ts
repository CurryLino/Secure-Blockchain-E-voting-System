import { NextRequest, NextResponse } from 'next/server';

let elections = [
  {
    id: 'presidential-2025',
    title: 'Presidential Election 2025',
    positions: [
      {
        id: 'president',
        title: 'President',
        candidates: [
          { id: 'cand1', name: 'John Doe', pictureUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=128&h=128&fit=crop', manifesto: 'Strong leadership and economic growth', voteCount: 0 },
          { id: 'cand2', name: 'Jane Smith', pictureUrl: 'https://images.unsplash.com/photo-1494790108755-2616b612b786?w=128&h=128&fit=crop', manifesto: 'Equality and social justice', voteCount: 0 },
        ],
      },
      {
        id: 'vice-president',
        title: 'Vice President',
        candidates: [
          { id: 'vcand1', name: 'Bob Johnson', pictureUrl: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=128&h=128&fit=crop', manifesto: 'Education reform', voteCount: 0 },
        ],
      },
    ],
    startTime: Date.now() + 3600000, // 1 hour from now
    endTime: Date.now() + 86400000, // 24 hours from now
    isStarted: false,
  },
];

export const GET = async () => {
  const now = Date.now();
  elections = elections.map(e => ({
    ...e,
    isStarted: now >= e.startTime,
  }));
  return NextResponse.json({ elections });
};
