export interface Candidate {
  id: string;
  name: string;
  pictureUrl: string;
  manifesto: string;
  assistantName?: string;
  assistantPictureUrl?: string;
  voteCount: number;
}

export interface Position {
  id: string;
  title: string;
  candidates: Candidate[];
}

export interface Election {
  id: string;
  title: string;
  positions: Position[];
  startTime: number;
  endTime: number;
  isStarted: boolean;
}

export interface VoterData {
  id: string;
  publicKey: string;
  privateKey: string;
  votedPositionIds: string[];
  hasVoted: boolean;
}

