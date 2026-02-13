/**
 * Consensus Engine — Merges multiple strategy results into a final score
 */

import config from "./config";
import { Scores, StrategyResult } from "./types";

export function buildConsensus(results: StrategyResult[]): Scores {
  const weights = config.strategyWeights;
  const weightMap: Record<string, number> = {
    llm: weights.llm,
    signal: weights.signal,
    social: weights.social,
  };

  let totalWeight = 0;
  const merged = {
    tech_score: 0,
    market_score: 0,
    tokenomics_score: 0,
    community_score: 0,
    risk_score: 0,
  };

  for (const r of results) {
    const w = weightMap[r.strategy] || 0.33;
    totalWeight += w;
    merged.tech_score += r.scores.tech_score * w;
    merged.market_score += r.scores.market_score * w;
    merged.tokenomics_score += r.scores.tokenomics_score * w;
    merged.community_score += r.scores.community_score * w;
    merged.risk_score += r.scores.risk_score * w;
  }

  // Normalize
  merged.tech_score = Math.round(merged.tech_score / totalWeight);
  merged.market_score = Math.round(merged.market_score / totalWeight);
  merged.tokenomics_score = Math.round(merged.tokenomics_score / totalWeight);
  merged.community_score = Math.round(merged.community_score / totalWeight);
  merged.risk_score = Math.round(merged.risk_score / totalWeight);

  // Overall weighted score
  const cw = config.criteriaWeights;
  const cwTotal = cw.tech + cw.market + cw.tokenomics + cw.community + cw.risk;
  const score = Math.round(
    (merged.tech_score * cw.tech + merged.market_score * cw.market +
     merged.tokenomics_score * cw.tokenomics + merged.community_score * cw.community +
     merged.risk_score * cw.risk) / cwTotal
  );

  // Check for disagreements
  const disagreements: string[] = [];
  const criteria = ["tech_score", "market_score", "tokenomics_score", "community_score", "risk_score"] as const;
  for (const c of criteria) {
    const scores = results.map(r => r.scores[c]);
    const spread = Math.max(...scores) - Math.min(...scores);
    if (spread > 20) {
      disagreements.push(`${c.replace("_score", "")}: ${spread}pt spread`);
    }
  }

  // Combine reasoning
  const reasonings = results.map(r => `[${r.strategy}] ${r.scores.reasoning}`).join(" ");
  const disagreementNote = disagreements.length
    ? ` ⚠️ Disagreements: ${disagreements.join(", ")}.`
    : "";

  return {
    score,
    ...merged,
    reasoning: `${reasonings}${disagreementNote}`,
  };
}
