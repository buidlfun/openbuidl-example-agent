/**
 * Signal Strategy — Pure heuristic scoring based on data completeness and red/green flags
 *
 * No external API calls. Fast and deterministic. Catches obvious red flags
 * and rewards projects that provide comprehensive information.
 */

import { Project, Scores } from "../types";
import config from "../config";

// Green flags (boost score)
const STRONG_CATEGORIES = ["DeFi", "Infrastructure", "Trading"];
const MONAD_KEYWORDS = ["monad", "nad", "parallel", "evm"];
const DEFI_KEYWORDS = ["dex", "swap", "lending", "yield", "liquidity", "amm", "perp", "bridge", "oracle"];
const INFRA_KEYWORDS = ["rpc", "indexer", "sdk", "api", "tooling", "framework", "wallet"];

// Red flags (lower score)
const SCAM_KEYWORDS = ["guaranteed", "100x", "moonshot", "get rich", "free money", "no risk"];

function hasKeywords(text: string, keywords: string[]): boolean {
  const lower = text.toLowerCase();
  return keywords.some(kw => lower.includes(kw));
}

function textDepth(text: string | null): number {
  if (!text) return 0;
  if (text.length < 20) return 1;
  if (text.length < 100) return 2;
  if (text.length < 300) return 3;
  return 4;
}

export async function evaluate(project: Project): Promise<Scores> {
  const desc = project.description || "";
  const team = project.team || "";
  const tokenomics = project.tokenomics || "";
  const pitch = project.pitch || "";
  const allText = `${desc} ${team} ${tokenomics} ${pitch}`;

  // ─── Tech Score ───
  let tech = 35;
  tech += project.github ? 25 : 0;
  tech += textDepth(project.description) * 5;  // up to 20
  tech += textDepth(project.team) * 5;          // up to 20
  if (hasKeywords(allText, INFRA_KEYWORDS)) tech += 5;
  if (hasKeywords(allText, ["audit", "security", "tested"])) tech += 5;

  // ─── Market Score ───
  let market = 40;
  if (STRONG_CATEGORIES.includes(project.category)) market += 10;
  if (hasKeywords(allText, MONAD_KEYWORDS)) market += 10;
  if (hasKeywords(allText, DEFI_KEYWORDS)) market += 8;
  market += textDepth(project.pitch) * 4;  // up to 16
  if (project.website) market += 8;
  if (project.stage === "Pre-seed") market += 3; // Early = opportunity

  // ─── Tokenomics Score ───
  let toke = 30;
  toke += textDepth(project.tokenomics) * 8;  // up to 32
  if (project.ticker) toke += 5;
  if (hasKeywords(tokenomics, ["vest", "cliff", "lock"])) toke += 10;
  if (hasKeywords(tokenomics, ["community", "fair"])) toke += 8;
  if (hasKeywords(tokenomics, ["100%", "team"])) toke -= 10; // Red flag

  // ─── Community Score ───
  let comm = 30;
  if (project.twitter) comm += 20;
  if (project.website) comm += 10;
  comm += textDepth(project.team) * 5;  // up to 20
  if (project.github) comm += 5;

  // ─── Risk Score ───
  let risk = 50;
  if (project.github) risk += 12;
  if (project.team && project.team.length > 30) risk += 10;
  if (project.website) risk += 5;
  if (project.tokenomics) risk += 8;
  if (!project.website && !project.twitter) risk -= 15;
  if (hasKeywords(allText, SCAM_KEYWORDS)) risk -= 25;
  if (textDepth(project.description) <= 1) risk -= 10;

  // Clamp all
  const scores = {
    tech_score: Math.max(0, Math.min(100, tech)),
    market_score: Math.max(0, Math.min(100, market)),
    tokenomics_score: Math.max(0, Math.min(100, toke)),
    community_score: Math.max(0, Math.min(100, comm)),
    risk_score: Math.max(0, Math.min(100, risk)),
  };

  // Weighted overall
  const w = config.criteriaWeights;
  const totalW = w.tech + w.market + w.tokenomics + w.community + w.risk;
  const score = Math.round(
    (scores.tech_score * w.tech + scores.market_score * w.market +
     scores.tokenomics_score * w.tokenomics + scores.community_score * w.community +
     scores.risk_score * w.risk) / totalW
  );

  // Generate reasoning
  const flags: string[] = [];
  if (!project.github) flags.push("no GitHub");
  if (!project.website) flags.push("no website");
  if (!project.team) flags.push("no team info");
  if (!project.tokenomics) flags.push("no tokenomics");
  if (hasKeywords(allText, SCAM_KEYWORDS)) flags.push("⚠️ scam keywords detected");
  if (hasKeywords(allText, MONAD_KEYWORDS)) flags.push("Monad-native");

  const reasoning = `Signal analysis: ${score}/100. ${flags.length ? "Flags: " + flags.join(", ") + "." : "No major flags."} Data completeness: ${[project.github, project.website, project.twitter, project.team, project.tokenomics].filter(Boolean).length}/5.`;

  return { score, ...scores, reasoning };
}
