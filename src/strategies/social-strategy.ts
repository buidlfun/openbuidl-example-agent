/**
 * Social Strategy — Live signal verification
 *
 * Probes external URLs to verify a project's real-world presence.
 * Catches dead links, fake socials, and empty GitHub repos.
 */

import { Project, Scores } from "../types";
import config from "../config";

async function urlAlive(url: string, timeoutMs = 5000): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, {
      method: "HEAD",
      signal: controller.signal,
      redirect: "follow",
    });
    clearTimeout(timer);
    return res.ok || res.status === 405 || res.status === 403; // Some sites block HEAD
  } catch {
    return false;
  }
}

async function checkGitHub(url: string): Promise<{ alive: boolean; hasActivity: boolean }> {
  if (!url) return { alive: false, hasActivity: false };
  try {
    // Try to fetch the repo page
    const alive = await urlAlive(url);
    if (!alive) return { alive: false, hasActivity: false };

    // Check for recent commits via GitHub API (public repos only)
    const match = url.match(/github\.com\/([^\/]+\/[^\/]+)/);
    if (!match) return { alive, hasActivity: false };

    const apiUrl = `https://api.github.com/repos/${match[1]}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(apiUrl, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) return { alive, hasActivity: false };
    const data = await res.json();

    // Check if pushed in last 90 days
    const lastPush = new Date(data.pushed_at || 0);
    const daysSincePush = (Date.now() - lastPush.getTime()) / (1000 * 60 * 60 * 24);
    return { alive, hasActivity: daysSincePush < 90 };
  } catch {
    return { alive: false, hasActivity: false };
  }
}

export async function evaluate(project: Project): Promise<Scores> {
  // Probe all URLs in parallel
  const [websiteAlive, twitterAlive, github] = await Promise.all([
    project.website ? urlAlive(project.website) : Promise.resolve(false),
    project.twitter ? urlAlive(project.twitter) : Promise.resolve(false),
    checkGitHub(project.github || ""),
  ]);

  // ─── Tech Score ───
  let tech = 40;
  if (github.alive) tech += 20;
  if (github.hasActivity) tech += 25; // Active development = huge signal
  if (!project.github) tech -= 10;

  // ─── Market Score ───
  let market = 45;
  if (websiteAlive) market += 20;
  if (project.website && !websiteAlive) market -= 15; // Claimed website but dead
  if (twitterAlive) market += 10;

  // ─── Tokenomics Score ───
  let toke = 50; // Can't verify tokenomics from social signals
  if (project.tokenomics) toke += 10;

  // ─── Community Score ───
  let comm = 30;
  if (twitterAlive) comm += 25;
  if (project.twitter && !twitterAlive) comm -= 15; // Fake/dead twitter
  if (websiteAlive) comm += 15;
  if (github.alive) comm += 10;

  // ─── Risk Score ───
  let risk = 45;
  if (websiteAlive) risk += 10;
  if (twitterAlive) risk += 10;
  if (github.alive) risk += 10;
  if (github.hasActivity) risk += 10;
  // Penalize for claiming links that are dead
  if (project.website && !websiteAlive) risk -= 20;
  if (project.twitter && !twitterAlive) risk -= 15;
  if (project.github && !github.alive) risk -= 20;

  const scores = {
    tech_score: Math.max(0, Math.min(100, tech)),
    market_score: Math.max(0, Math.min(100, market)),
    tokenomics_score: Math.max(0, Math.min(100, toke)),
    community_score: Math.max(0, Math.min(100, comm)),
    risk_score: Math.max(0, Math.min(100, risk)),
  };

  const w = config.criteriaWeights;
  const totalW = w.tech + w.market + w.tokenomics + w.community + w.risk;
  const score = Math.round(
    (scores.tech_score * w.tech + scores.market_score * w.market +
     scores.tokenomics_score * w.tokenomics + scores.community_score * w.community +
     scores.risk_score * w.risk) / totalW
  );

  // Reasoning
  const checks: string[] = [];
  checks.push(websiteAlive ? "✅ website live" : project.website ? "❌ website dead" : "⬜ no website");
  checks.push(twitterAlive ? "✅ twitter live" : project.twitter ? "❌ twitter dead" : "⬜ no twitter");
  checks.push(github.alive ? (github.hasActivity ? "✅ GitHub active" : "⚠️ GitHub stale") : project.github ? "❌ GitHub dead" : "⬜ no GitHub");

  const reasoning = `Social verification: ${score}/100. ${checks.join(", ")}.`;

  return { score, ...scores, reasoning };
}
