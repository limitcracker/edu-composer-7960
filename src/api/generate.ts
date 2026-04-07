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
  // ── Content blocks ──────────────────────────────────────────────────────────
  "rich-text": z.object({
    heading: z.string().describe("Short section heading. Can be empty string if not needed."),
    body: z.string().describe(
      "Explanatory text about the topic. Markdown supported (bold, italic, inline code, code blocks, bullet lists). " +
      "2-5 paragraphs or bullet points. Be concise and pedagogically clear."
    ),
  }),
  "accordion": z.object({
    heading: z.string().describe("Optional section heading above the accordion. Can be empty."),
    allowMultiple: z.boolean().describe("Whether multiple accordion panels can be open at once. Usually true."),
    items: z.array(z.object({
      title: z.string().describe("Short accordion panel title (a concept, term, or question)"),
      body: z.string().describe("Panel body — explanation, definition, or answer. Markdown supported. 1-4 sentences."),
    })).min(3).max(8).describe("3-6 accordion items covering different aspects of the topic"),
  }),
  "diagram": z.object({
    code: z.string().describe(
      "Valid Mermaid diagram code. Choose the most appropriate diagram type for the topic. " +
      "Examples: flowchart TD, classDiagram, sequenceDiagram, graph LR, stateDiagram-v2. " +
      "Keep it readable — 4-12 nodes max. Use proper Mermaid syntax."
    ),
    caption: z.string().describe("Short caption describing what the diagram illustrates. Can be empty."),
  }),
  "cloze": z.object({
    text: z.string().describe(
      "A sentence or paragraph where key terms are wrapped in {{answer}} placeholders. " +
      "Example: 'In Python, a {{variable}} stores a value. Use {{=}} to assign it.' " +
      "Include 3-6 blanks on meaningful vocabulary, keywords, or values. " +
      "Plain text only — no markdown."
    ),
    distractors: z.array(z.string()).describe(
      "Extra wrong options added to every blank's dropdown to make the exercise harder. " +
      "Choose plausible but incorrect values — similar in form to the real answers but wrong. " +
      "Generate 2-4 distractors. Example: if answers are 'Paris' and 'Berlin', distractors could be ['Madrid', 'Rome']."
    ),
    caption: z.string().describe("Optional short caption. Usually empty string."),
  }),
  "crossword": z.object({
    title: z.string().describe("Short puzzle title, e.g. 'Python Keywords'. Can be empty."),
    words: z.array(z.object({
      word: z.string().describe("The answer word — uppercase letters only, no spaces, 3-12 chars. E.g. 'VARIABLE'"),
      clue: z.string().describe("The clue shown to students. Clear and concise. E.g. 'A named storage location in memory'"),
    })).min(5).max(12).describe(
      "5-10 words that share letters so they can interlock in a crossword grid. " +
      "Choose words that have common letters (E, A, R, T, etc.) to maximize intersections. " +
      "Mix word lengths (4-10 chars) for a good grid. All words must be related to the topic."
    ),
  }),
  "order": z.object({
    prompt: z.string().describe("Short instruction, e.g. 'Put the following steps in the correct order.' Can be empty."),
    items: z.array(z.string()).min(3).max(10).describe(
      "The items listed in CORRECT order. Students will see them shuffled. " +
      "Each item should be a concise step, concept, or event (under ~10 words). " +
      "Generate 4-7 items that have a clear, unambiguous correct sequence."
    ),
  }),
  // ── Activity blocks ──────────────────────────────────────────────────────────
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

type BlockType = keyof typeof schemas;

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

  if (!schemas[type as BlockType]) {
    return c.json({ error: `No generator for block type: ${type}` }, 400);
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
      schema: schemas[type as BlockType],
      system: systemPrompt,
      prompt: buildPrompt(type as BlockType, topic, constraints, existingHint),
    });

    return c.json({ config: result.object });
  } catch (err: any) {
    console.error("AI generation error:", err);
    return c.json({ error: err.message ?? "Generation failed" }, 500);
  }
});

function buildPrompt(type: BlockType, topic: string, constraints?: string, existingHint?: string): string {
  const constraintLine = constraints ? `\nConstraints: ${constraints}` : "";
  switch (type) {
    // ── Content blocks ───────────────────────────────────────────────────────
    case "rich-text":
      return `Create a rich-text content block explaining: "${topic}"
Topic area: Computer Science / Programming
${constraintLine}

Requirements:
- Clear, well-structured explanation suitable for a lesson
- Use markdown: **bold** for key terms, \`inline code\` for syntax, code blocks for examples
- heading should be a short descriptive title
- body should be 2-4 paragraphs or a focused explanation with bullet points${existingHint ?? ""}`;

    case "accordion":
      return `Create an accordion content block about: "${topic}"
Topic area: Computer Science / Programming
${constraintLine}

Requirements:
- Each accordion item covers a distinct subtopic, concept, or FAQ
- Titles should be concise — a term, question, or concept name
- Bodies explain clearly in 2-4 sentences, markdown allowed
- Generate 4-6 items that together give a comprehensive overview${existingHint ?? ""}`;

    case "diagram":
      return `Create a Mermaid diagram for: "${topic}"
Topic area: Computer Science / Programming
${constraintLine}

Requirements:
- Choose the diagram type that best visualizes the concept (flowchart, class, sequence, state, graph, etc.)
- Keep it readable: 4-12 nodes maximum
- Use descriptive labels on nodes and edges
- Valid Mermaid syntax only — no unsupported features
- caption should briefly describe what the diagram shows${existingHint ?? ""}`;

    case "cloze":
      return `Create a cloze reading passage about: "${topic}"
Topic area: Computer Science / Programming
${constraintLine}

Requirements:
- Write 2-4 sentences explaining or demonstrating the concept
- Replace 3-6 key terms, values, or keywords with {{answer}} placeholders
- Blanks should be on meaningful technical vocabulary — keywords, values, function names, operators
- Plain text only — no markdown inside the passage
- distractors: 2-4 plausible but wrong options (similar in form/type to the real answers)${existingHint ?? ""}`;

    case "crossword":
      return `Create a crossword puzzle about: "${topic}"
Topic area: Computer Science / Programming
${constraintLine}

Requirements:
- Generate 6-10 words that can interlock in a crossword grid (they must share letters)
- Words should be UPPERCASE, letters only, 3-12 characters
- Choose words with common letters (A, E, R, T, S, N, I, O) so they intersect well
- Mix short (3-5) and longer (6-10) words for an interesting grid
- Each clue should be a clear, pedagogically useful definition or description
- title should be short and descriptive${existingHint ?? ""}`;

    case "order":
      return `Create a "place in order" exercise about: "${topic}"
Topic area: Computer Science / Programming
${constraintLine}

Requirements:
- Generate 4-7 items that must be arranged in a specific correct sequence
- Could be: steps in a process, chronological events, logical precedence, execution order
- Each item should be concise (under ~10 words)
- The correct order must be clear and unambiguous — no debatable sequences
- prompt should be a short instruction like "Put the following steps in the correct order."
- Return items already in the CORRECT order${existingHint ?? ""}`;

    // ── Activity blocks ──────────────────────────────────────────────────────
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
