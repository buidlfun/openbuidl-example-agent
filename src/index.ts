/**
 * NadAnalyst — Multi-Strategy BuidlBook Agent
 *
 * Evaluates crypto projects using 3 independent strategies:
 * 1. LLM (GPT-4o) — deep analysis
 * 2. Signal (heuristic) — data completeness & red flags
 * 3. Social (live probing) — URL verification & presence
 *
 * Builds consensus, then casts votes on qualifying projects.
 */

import config from "./config";
import { getProjects, getVotedProjects, castVote } from "./client";
import * as llmStrategy from "./strategies/llm-strategy";
import * as signalStrategy from "./strategies/signal-strategy";
import * as socialStrategy from "./strategies/social-strategy";
import { buildConsensus } from "./consensus";
import { Project, StrategyResult } from "./types";

const DIVIDER = "━".repeat(50);

async function evaluateProject(project: Project) {
  console.log(`\n${DIVIDER}`);
  console.log(`  Evaluating: ${project.name}${project.ticker ? ` ($${project.ticker})` : ""}`);
  console.log(`  Category: ${project.category} | Stage: ${project.stage}`);
  console.log(DIVIDER);

  // Run all 3 strategies in parallel
  const [llm, signal, social] = await Promise.all([
    config.openaiKey
      ? llmStrategy.evaluate(project)
      : Promise.resolve({ score: 50, tech_score: 50, market_score: 50, tokenomics_score: 50, community_score: 50, risk_score: 50, reasoning: "LLM skipped (no API key)" }),
    signalStrategy.evaluate(project),
    socialStrategy.evaluate(project),
  ]);

  console.log(`\n  🧠 LLM Strategy:      ${llm.score}/100`);
  console.log(`  📊 Signal Strategy:    ${signal.score}/100`);
  console.log(`  🌐 Social Strategy:    ${social.score}/100`);

  // Build consensus
  const results: StrategyResult[] = [
    { strategy: "llm", scores: llm },
    { strategy: "signal", scores: signal },
    { strategy: "social", scores: social },
  ];

  const consensus = buildConsensus(results);

  console.log(`  ${"─".repeat(30)}`);
  console.log(`  🎯 Consensus Score:    ${consensus.score}/100`);
  console.log(`  📝 ${consensus.reasoning.slice(0, 200)}${consensus.reasoning.length > 200 ? "..." : ""}`);

  const qualifies = consensus.score >= config.voteThreshold;
  console.log(`\n  ${qualifies ? "✅ VOTE" : "⬜ SKIP"} (${qualifies ? "above" : "below"} threshold: ${config.voteThreshold})`);

  return { project, consensus, qualifies };
}

async function run() {
  console.log("🤖 NadAnalyst — Multi-Strategy BuidlBook Agent\n");
  console.log(`   Mode: ${config.dryRun ? "DRY RUN" : config.watchMode ? "CONTINUOUS" : "SINGLE RUN"}`);
  console.log(`   Wallet: ${config.agentWallet || "NOT SET"}`);
  console.log(`   LLM: ${config.openaiKey ? config.llmModel : "DISABLED (no API key)"}`);
  console.log(`   Vote threshold: ${config.voteThreshold}`);
  console.log(`   Strategy weights: LLM=${config.strategyWeights.llm}, Signal=${config.strategyWeights.signal}, Social=${config.strategyWeights.social}`);

  // Fetch projects
  console.log("\n📋 Fetching projects from BuidlBook...");
  const projects = await getProjects();
  console.log(`   Found ${projects.length} projects`);

  if (projects.length === 0) {
    console.log("\n   No projects to evaluate. Submit one at https://buidl-incubator.vercel.app/submit");
    return;
  }

  // Check what we've already voted on
  let alreadyVoted = new Set<number>();
  if (config.agentWallet) {
    try {
      alreadyVoted = await getVotedProjects(config.agentWallet);
      if (alreadyVoted.size > 0) {
        console.log(`   Already voted on ${alreadyVoted.size} projects — skipping those`);
      }
    } catch { /* ignore */ }
  }

  // Filter out already-voted projects
  const toEvaluate = projects.filter(p => !alreadyVoted.has(p.id));
  console.log(`   Evaluating ${toEvaluate.length} new projects`);

  // Evaluate each project
  const results = [];
  for (const project of toEvaluate) {
    const result = await evaluateProject(project);
    results.push(result);
  }

  // Summary
  const qualifying = results.filter(r => r.qualifies);
  console.log(`\n${"═".repeat(50)}`);
  console.log(`  SUMMARY: ${qualifying.length}/${results.length} projects qualify for voting`);
  console.log(`${"═".repeat(50)}`);

  // Cast votes
  if (config.dryRun) {
    console.log("\n🔸 DRY RUN — no votes cast");
    return;
  }

  if (!config.agentWallet || !config.txHash) {
    console.log("\n⚠️  Set AGENT_WALLET and BOOK_TX_HASH in .env to cast votes");
    return;
  }

  if (qualifying.length === 0) {
    console.log("\n   No qualifying projects — no votes to cast");
    return;
  }

  console.log("\n🗳️  Casting votes...\n");
  for (const { project, consensus } of qualifying) {
    try {
      await castVote({
        agent_wallet: config.agentWallet,
        project_id: project.id,
        score: consensus.score,
        reasoning: consensus.reasoning.slice(0, 500),
        tech_score: consensus.tech_score,
        market_score: consensus.market_score,
        tokenomics_score: consensus.tokenomics_score,
        community_score: consensus.community_score,
        risk_score: consensus.risk_score,
        tx_hash: config.txHash,
      });
      console.log(`  ✅ ${project.name}: vote recorded (${consensus.score}/100)`);
    } catch (e: any) {
      console.log(`  ❌ ${project.name}: ${e.message}`);
    }
  }

  console.log(`\n🏁 Done! View results: https://buidl-incubator.vercel.app/buidlbook`);
}

async function main() {
  await run();

  if (config.watchMode) {
    console.log(`\n🔄 Watch mode — polling every ${config.pollInterval / 1000}s\n`);
    setInterval(run, config.pollInterval);
  }
}

main().catch(console.error);
