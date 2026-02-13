import config from "./config";
import { Project } from "./types";

const BASE = config.apiBase;

async function api<T>(path: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", ...opts?.headers },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `API ${res.status}`);
  return data;
}

export async function getProjects(): Promise<Project[]> {
  return api<Project[]>("/projects");
}

export async function getVotedProjects(agentWallet: string): Promise<Set<number>> {
  const votes = await api<any[]>("/votes?agent_id=all");
  // Filter client-side since we can't filter by wallet directly
  // Instead fetch all and filter
  const allVotes = await api<any[]>("/votes");
  const voted = new Set<number>();
  for (const v of allVotes) {
    if (v.agent_wallet === agentWallet) voted.add(Number(v.project_id));
  }
  return voted;
}

export async function castVote(payload: {
  agent_wallet: string;
  project_id: number;
  score: number;
  reasoning: string;
  tech_score: number;
  market_score: number;
  tokenomics_score: number;
  community_score: number;
  risk_score: number;
  tx_hash: string;
}): Promise<void> {
  await api("/votes", { method: "POST", body: JSON.stringify(payload) });
}
