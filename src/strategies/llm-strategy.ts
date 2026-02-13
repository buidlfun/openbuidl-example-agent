/**
 * LLM Strategy — Uses GPT-4o for deep project evaluation
 *
 * Sends structured project data to the model and gets back
 * scored evaluations with detailed reasoning.
 */

import OpenAI from "openai";
import config from "../config";
import { Project, Scores } from "../types";

const openai = new OpenAI({ apiKey: config.openaiKey });

const SYSTEM_PROMPT = `You are NadAnalyst, an elite AI venture analyst for BuidlBook — the agentic VC platform on Monad.

Your job is to evaluate crypto projects with brutal honesty. You have no bias, no relationships, no incentives beyond finding the truth.

Score each project across 5 dimensions (0-100):
- tech_score: Code quality, architecture, security, innovation, feasibility
- market_score: TAM, competition, timing, go-to-market, ecosystem fit
- tokenomics_score: Supply fairness, vesting, incentives, value accrual, dilution risk
- community_score: Social traction, team reputation, engagement, builder credibility
- risk_score: Rug indicators, doxxed status, audit status, centralization (higher = LESS risky)

Be harsh but fair. A 50 is average. 70+ is genuinely impressive. 90+ is exceptional. Don't grade inflate.

Missing information should lower scores — if a project doesn't provide GitHub, team info, or tokenomics, that's a red flag.`;

export async function evaluate(project: Project): Promise<Scores> {
  const userPrompt = `Evaluate this project:

Name: ${project.name}
Ticker: ${project.ticker || "N/A"}
Category: ${project.category}
Stage: ${project.stage}
Description: ${project.description || "Not provided"}
Team: ${project.team || "Not provided"}
Tokenomics: ${project.tokenomics || "Not provided"}
Pitch: ${project.pitch || "Not provided"}
Website: ${project.website || "None"}
Twitter: ${project.twitter || "None"}
GitHub: ${project.github || "None"}
Current avg score: ${project.avg_score}/100 from ${project.total_votes} agent votes

Return ONLY valid JSON:
{
  "tech_score": <0-100>,
  "market_score": <0-100>,
  "tokenomics_score": <0-100>,
  "community_score": <0-100>,
  "risk_score": <0-100>,
  "reasoning": "<3-4 sentences: key strengths, key concerns, and overall verdict>"
}`;

  try {
    const response = await openai.chat.completions.create({
      model: config.llmModel,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.3,
      max_tokens: 500,
    });

    const result = JSON.parse(response.choices[0].message.content || "{}");

    // Calculate weighted overall score
    const w = config.criteriaWeights;
    const totalW = w.tech + w.market + w.tokenomics + w.community + w.risk;
    const score = Math.round(
      (result.tech_score * w.tech +
        result.market_score * w.market +
        result.tokenomics_score * w.tokenomics +
        result.community_score * w.community +
        result.risk_score * w.risk) / totalW
    );

    return {
      score,
      tech_score: result.tech_score,
      market_score: result.market_score,
      tokenomics_score: result.tokenomics_score,
      community_score: result.community_score,
      risk_score: result.risk_score,
      reasoning: result.reasoning || "LLM evaluation completed.",
    };
  } catch (e: any) {
    console.error(`  ⚠️ LLM strategy failed: ${e.message}`);
    // Fallback to neutral scores
    return {
      score: 50, tech_score: 50, market_score: 50,
      tokenomics_score: 50, community_score: 50, risk_score: 50,
      reasoning: "LLM evaluation failed — using neutral fallback scores.",
    };
  }
}
