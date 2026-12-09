import Anthropic from "@anthropic-ai/sdk";

/** JSON schema for a tool's input (subset we use). */
export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown> & { type: "object" };
}

export interface LlmRequest {
  model: string;
  system: string;
  /** Single user turn: the review prompt. */
  prompt: string;
  /** The tool the model must call. */
  tool: ToolDefinition;
  maxTokens: number;
  signal?: AbortSignal;
}

export interface LlmResponse {
  /** Input of the forced tool call, or null if the model did not call it. */
  toolInput: unknown;
  usage: { inputTokens: number; outputTokens: number };
  stopReason: string | null;
}

/**
 * Minimal LLM surface used by the pipeline. Injected so tests (and the benchmark's
 * caching layer) can swap in a fake without touching the network.
 */
export interface LlmClient {
  complete(req: LlmRequest): Promise<LlmResponse>;
}

export interface AnthropicClientOptions {
  apiKey?: string;
  /** SDK-level retries for 429/5xx (exponential backoff). */
  maxRetries?: number;
  timeoutMs?: number;
}

export function createAnthropicClient(opts: AnthropicClientOptions = {}): LlmClient {
  const apiKey = opts.apiKey ?? process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new MissingApiKeyError();
  const sdk = new Anthropic({ apiKey, maxRetries: opts.maxRetries ?? 3, timeout: opts.timeoutMs ?? 120_000 });

  return {
    async complete(req) {
      const message = await sdk.messages.create(
        {
          model: req.model,
          max_tokens: req.maxTokens,
          system: req.system,
          messages: [{ role: "user", content: req.prompt }],
          tools: [
            {
              name: req.tool.name,
              description: req.tool.description,
              input_schema: req.tool.inputSchema,
            },
          ],
          tool_choice: { type: "tool", name: req.tool.name, disable_parallel_tool_use: true },
        },
        { signal: req.signal },
      );
      const call = message.content.find((b) => b.type === "tool_use" && b.name === req.tool.name);
      return {
        toolInput: call && call.type === "tool_use" ? call.input : null,
        usage: { inputTokens: message.usage.input_tokens, outputTokens: message.usage.output_tokens },
        stopReason: message.stop_reason ?? null,
      };
    },
  };
}

export class MissingApiKeyError extends Error {
  constructor() {
    super("ANTHROPIC_API_KEY is not set. Export it or pass `apiKey`/`client` in the review options.");
    this.name = "MissingApiKeyError";
  }
}

/* ------------------------------------------------------------------ */
/* Pricing                                                             */
/* ------------------------------------------------------------------ */

/** USD per million tokens. */
export interface ModelPrice {
  input: number;
  output: number;
}

/**
 * List prices used for cost tracking. Override via `ReviewOptions.pricing` when prices change;
 * unknown models fall back to the family (opus/sonnet/haiku) price.
 */
export const DEFAULT_PRICING: Record<string, ModelPrice> = {
  "claude-opus-5-5": { input: 5, output: 25 },
  "claude-sonnet-5-5": { input: 3, output: 15 },
  "claude-haiku-5-5": { input: 1, output: 5 },
};

const FAMILY_PRICING: Array<[RegExp, ModelPrice]> = [
  [/opus/, { input: 5, output: 25 }],
  [/sonnet/, { input: 3, output: 15 }],
  [/haiku/, { input: 1, output: 5 }],
];

export function priceFor(model: string, pricing: Record<string, ModelPrice> = DEFAULT_PRICING): ModelPrice {
  const exact = pricing[model];
  if (exact) return exact;
  const family = FAMILY_PRICING.find(([re]) => re.test(model));
  return family ? family[1] : { input: 3, output: 15 };
}

export function costUsd(
  model: string,
  usage: { inputTokens: number; outputTokens: number },
  pricing?: Record<string, ModelPrice>,
): number {
  const p = priceFor(model, pricing);
  return (usage.inputTokens * p.input + usage.outputTokens * p.output) / 1_000_000;
}
