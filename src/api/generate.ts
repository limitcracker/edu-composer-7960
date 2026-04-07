import { Hono } from "hono";
import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateObject } from "ai";
import { z } from "zod";

type Env = {
  AI_GATEWAY_BASE_URL: string;
  AI_GATEWAY_API_KEY: string;
};

export const generateRouter = new Hono<{ Bindings: Env }>();

// ── Schemas per activity type ─────────────────────────────────────────────────
const schemas = {
  "multiple-choice": z.object({
    question:     z.string().describe("The question text"),
    options:      z.array(z.string()).length(4).describe("Exactly 4 answer options"),
    correctIndex: z.number().min(0).max(3).describe("0-based index of the correct option"),
    shuffle:      z.boolean().describe("Whether to shuffle options for each student"),
  }),
  "fill-blanks": z.object({
    text: z.string().describe(
      "A sentence or paragraph where key terms are replaced with {{answer}} placeholders. " +
      "Example: 'In Python, a {{variable}} stores a value. Use {{=}} to assign it.' " +
      "Include 2-5 blanks. Each {{answer}} must contain exactly the correct answer word or short phrase. " +
      "Markdown is supported outside the blanks."
    ),
    caseSensitive: z.boolean().describe("Whether answers must match case exactly. Usually false."),
  }),
  "matching-pairs": z.object({
    prompt: z.string().describe("Short instruction shown above the pairs, e.g. 'Match each term to its definition.' Can be empty string."),
    pairs: z.array(z.object({
      left:  z.string().describe("The term, concept, or prompt on the left side"),
      right: z.string().describe("The matching definition, value, or answer on the right side"),
    })).min(3).max(8).describe("3 to 6 pairs. Left items are shown in fixed order; right items are shuffled for the student."),
  }),
};

type ActivityType = keyof typeof schemas;

type ByokParams = {
  provider: "openai-compat" | "anthropic" | "google";
  baseURL?: string;
  apiKey: string;
  model: string;
};

function buildModel(byok: ByokParams | undefined, defaultBaseURL: string, defaultApiKey: string) {
  if (!byok) {
    // server default — OpenAI-compat gateway
    const openai = createOpenAI({ baseURL: defaultBaseURL, apiKey: defaultApiKey });
    return openai.chat("gpt-4o-mini");
  }

  switch (byok.provider) {
    case "anthropic": {
      const anthropic = createAnthropic({ apiKey: byok.apiKey });
      return anthropic(byok.model);
    }
    case "google": {
      const google = createGoogleGenerativeAI({ apiKey: byok.apiKey });
      return google(byok.model);
    }
    case "openai-compat":
    default: {
      const openai = createOpenAI({
        baseURL: byok.baseURL || defaultBaseURL,
        apiKey: byok.apiKey || defaultApiKey,
      });
      return openai.chat(byok.model);
    }
  }
}

// ── Route ─────────────────────────────────────────────────────────────────────
generateRouter.post("/generate-activity", async (c) => {
  const body = await c.req.json<{
    type: string;
    topic: string;
    constraints?: string;
    language?: string;
    existingConfig?: unknown;
    byok?: ByokParams;
  }>();

  const { type, topic, constraints, language = "English", existingConfig, byok } = body;

  if (!schemas[type as ActivityType]) {
    return c.json({ error: `No generator for activity type: ${type}` }, 400);
  }

  const hasDefault = c.env.AI_GATEWAY_BASE_URL && c.env.AI_GATEWAY_API_KEY;
  const hasKey = byok?.apiKey;
  if (!hasDefault && !hasKey) {
    return c.json({ error: "No AI provider configured. Add your API key via ✦ AI in the toolbar." }, 400);
  }

  const model = buildModel(byok, c.env.AI_GATEWAY_BASE_URL, c.env.AI_GATEWAY_API_KEY);

  const existingHint = existingConfig
    ? `\n\nExisting config for reference (improve or replace as needed):\n${JSON.stringify(existingConfig, null, 2)}`
    : "";

  const systemPrompt = `You are an expert CS teacher assistant helping create interactive lesson activities.
Generate high-quality, educationally appropriate content.
Be precise, clear, and pedagogically sound. Avoid trivial or ambiguous questions.
${language !== "English" ? `Write ALL text content in ${language}.` : ""}`;

  try {
    const result = await generateObject({
      model,
      schema: schemas[type as ActivityType],
      system: systemPrompt,
      prompt: buildPrompt(type as ActivityType, topic, constraints, existingHint),
    });

    return c.json({ config: result.object });
  } catch (err: any) {
    console.error("AI generation error:", err);
    return c.json({ error: err.message ?? "Generation failed" }, 500);
  }
});

function buildPrompt(type: ActivityType, topic: string, constraints?: string, existingHint?: string): string {
  const constraintLine = constraints ? `\nConstraints: ${constraints}` : "";
  switch (type) {
    case "multiple-choice":
      return `Create a multiple-choice question about: "${topic}"
Topic area: Computer Science / Programming
${constraintLine}

Requirements:
- One clearly correct answer
- Three plausible but wrong distractors (not obviously wrong)
- Options should be roughly similar in length
- Question should test understanding, not just memorization${existingHint ?? ""}`;

    case "fill-blanks":
      return `Create a fill-in-the-blanks exercise about: "${topic}"
Topic area: Computer Science / Programming
${constraintLine}

Requirements:
- Write 1-3 sentences that explain or demonstrate a concept
- Replace 2-5 key terms or values with {{answer}} placeholders
- Each {{answer}} must contain the exact correct word or short phrase students should type
- Blanks should test meaningful vocabulary or syntax, not trivial filler words
- Prefer blanks on keywords, operators, function names, or short values
- Example format: "A {{function}} is defined using the \`{{def}}\` keyword in Python."
- caseSensitive should be false unless capitalization is meaningful${existingHint ?? ""}`;

    case "matching-pairs":
      return `Create a matching-pairs exercise about: "${topic}"
Topic area: Computer Science / Programming
${constraintLine}

Requirements:
- Generate 4-6 pairs of related items students must match
- Left side: terms, concepts, keywords, or short code snippets
- Right side: definitions, descriptions, outputs, or explanations
- All right-side items must be clearly distinct (no ambiguous matches)
- Pairs should test meaningful understanding, not trivial associations
- Keep each item concise (under ~8 words)
- prompt should be a short instruction like "Match each term to its definition."${existingHint ?? ""}`;

    default:
      return `Generate activity content for topic: "${topic}"${constraintLine}${existingHint ?? ""}`;
  }
}
