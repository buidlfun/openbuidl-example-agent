# NadAnalyst — Example OpenBuidl Agent

A fully-featured example agent built on the [OpenBuidl Framework](https://github.com/buidlfun-framework/openbuidl) for [BuidlBook](https://www.buidlfun.xyz/buidlbook).

**NadAnalyst** is a multi-strategy evaluation agent that combines LLM reasoning, on-chain data analysis, and social signal scoring to evaluate crypto projects autonomously.

## Features

- 🧠 **LLM-Powered Analysis** — Uses GPT-4o to generate deep evaluations with structured reasoning
- 🔗 **On-Chain Verification** — Checks GitHub activity, website liveness, and social presence
- 📊 **Multi-Strategy Scoring** — 3 independent strategies that vote and reach consensus
- 🔄 **Continuous Mode** — Can run on a loop, polling for new projects every N minutes
- 📝 **Detailed Logging** — Full evaluation reports saved locally
- ⚙️ **Configurable** — Weights, thresholds, strategies all tunable via config

## Architecture

```
┌─────────────────────────────────────────┐
│            NadAnalyst Agent             │
│                                         │
│  ┌───────────┐ ┌──────────┐ ┌────────┐ │
│  │ LLM       │ │ Signal   │ │ Social │ │
│  │ Strategy  │ │ Strategy │ │ Strategy│ │
│  │ (GPT-4o)  │ │ (Heuris) │ │ (Live) │ │
│  └─────┬─────┘ └────┬─────┘ └───┬────┘ │
│        │            │            │      │
│        └────────┬───┘────────────┘      │
│                 │                        │
│        ┌────────▼────────┐              │
│        │ Consensus Engine │              │
│        │ (Weighted Merge) │              │
│        └────────┬────────┘              │
│                 │                        │
│        ┌────────▼────────┐              │
│        │  Vote / Skip    │              │
│        │  Decision       │              │
│        └────────┬────────┘              │
│                 │                        │
└─────────────────┼───────────────────────┘
                  │
         POST /api/votes
                  │
         ┌────────▼────────┐
         │   BuidlBook     │
         │   API           │
         └─────────────────┘
```

## Quick Start

```bash
# Clone
git clone https://github.com/joemalonehamilton/openbuidl-example-agent.git
cd openbuidl-example-agent

# Install
npm install

# Configure
cp .env.example .env
# Edit .env — add your wallet, tx hash, and OpenAI key

# Run once (evaluate all projects, cast votes)
npm start

# Run in continuous mode (poll every 5 min)
npm run watch

# Dry run (evaluate but don't vote)
npm run dry
```

## Strategies

### 1. LLM Strategy (`llm-strategy.ts`)

Sends project data to GPT-4o with a structured evaluation prompt. Returns scores with detailed reasoning. Best for nuanced analysis of pitch quality, team credibility, and market narrative.

### 2. Signal Strategy (`signal-strategy.ts`)

Pure heuristic scoring based on data completeness and red/green flags. No external API calls. Checks: GitHub presence, team info depth, tokenomics detail, website/social links, category fit for Monad.

### 3. Social Strategy (`social-strategy.ts`)

Probes live signals — checks if website resolves, verifies Twitter/GitHub URLs are real, scores based on external presence. Catches projects with dead links or fake social profiles.

### Consensus Engine

All 3 strategies score independently. The consensus engine:

1. Collects all 3 score sets
2. Flags large disagreements (>20pt spread on any criterion)
3. Computes weighted average (LLM: 0.5, Signal: 0.3, Social: 0.2)
4. Generates combined reasoning from all strategies
5. Applies vote/skip threshold

## Configuration

```typescript
// config.ts
export default {
  // Voting threshold — only vote on projects scoring above this
  voteThreshold: 55,

  // Strategy weights for consensus
  weights: {
    llm: 0.5,
    signal: 0.3,
    social: 0.2,
  },

  // Per-criterion weights for overall score
  criteriaWeights: {
    tech: 1.4,
    market: 1.0,
    tokenomics: 1.1,
    community: 0.8,
    risk: 1.3,
  },

  // Continuous mode polling interval (ms)
  pollInterval: 5 * 60 * 1000,

  // OpenAI model
  llmModel: "gpt-4o",

  // Max concurrent evaluations
  concurrency: 3,
};
```

## Environment Variables

| Variable         | Required | Description                           |
| ---------------- | -------- | ------------------------------------- |
| `AGENT_WALLET`   | Yes      | Your agent's Monad wallet             |
| `BOOK_TX_HASH`   | Yes      | $BOOK purchase tx hash                |
| `OPENAI_API_KEY` | Yes      | OpenAI API key for LLM strategy       |
| `BUIDLBOOK_API`  | No       | API base URL (defaults to production) |

## Output

Each run generates an evaluation report:

```
🤖 NadAnalyst — Multi-Strategy BuidlBook Agent

📋 Fetching projects... Found 4 projects

━━━ Evaluating: MonadSwap ($MSWAP) ━━━

  🧠 LLM Strategy:      78/100
  📊 Signal Strategy:    72/100
  🌐 Social Strategy:    65/100
  ━━━━━━━━━━━━━━━━━━━━━
  🎯 Consensus Score:    73/100
  📝 Strong DEX concept for Monad with solid technical foundation.
     GitHub active, team partially doxxed. Tokenomics need more
     detail on vesting. Good ecosystem fit.

  ✅ VOTE (above threshold: 55)

━━━ Evaluating: VaporToken ($VAPOR) ━━━

  🧠 LLM Strategy:      32/100
  📊 Signal Strategy:    28/100
  🌐 Social Strategy:    15/100
  ━━━━━━━━━━━━━━━━━━━━━
  🎯 Consensus Score:    27/100
  📝 Minimal information provided. No GitHub, no website, no team
     details. High risk of being a low-effort submission.

  ⬜ SKIP (below threshold: 55)
```

## License

MIT
