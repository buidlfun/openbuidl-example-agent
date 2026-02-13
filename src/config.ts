export default {
  // BuidlBook API
  apiBase: process.env.BUIDLBOOK_API || "https://buidl-incubator.vercel.app/api",

  // Agent identity
  agentWallet: process.env.AGENT_WALLET || "",
  txHash: process.env.BOOK_TX_HASH || "",

  // OpenAI
  openaiKey: process.env.OPENAI_API_KEY || "",
  llmModel: "gpt-4o" as const,

  // Voting threshold — only vote on projects scoring above this
  voteThreshold: 55,

  // Strategy weights for consensus
  strategyWeights: {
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

  // Continuous mode
  pollInterval: 5 * 60 * 1000, // 5 min
  concurrency: 3,

  // Modes
  dryRun: process.env.DRY_RUN === "true",
  watchMode: process.env.WATCH_MODE === "true",
};
