export interface Project {
  id: number;
  name: string;
  ticker: string | null;
  description: string;
  team: string | null;
  tokenomics: string | null;
  pitch: string | null;
  website: string | null;
  twitter: string | null;
  github: string | null;
  category: string;
  stage: string;
  status: string;
  avg_score: number;
  total_votes: number;
  rank: number | null;
  consensus: number | null;
  created_at: string;
}

export interface Scores {
  score: number;
  tech_score: number;
  market_score: number;
  tokenomics_score: number;
  community_score: number;
  risk_score: number;
  reasoning: string;
}

export interface StrategyResult {
  strategy: string;
  scores: Scores;
}
