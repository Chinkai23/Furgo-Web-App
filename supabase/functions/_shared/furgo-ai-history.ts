// Server-only preparation. The caller supplies the actual provider tokenizer in WP04.
export type HistoryItem = { role: "user" | "assistant"; content: string };
export type ContextPart = { label: string; value: unknown };
export type TokenCounter = (serializedInput: string) => number | Promise<number>;

export async function selectWithinBudget(
  instructions: string, current: string, history: HistoryItem[], context: ContextPart[],
  count: TokenCounter,
) {
  if (!instructions || !current || Array.from(current).length > 1200) throw new Error("invalid_input");
  const input = { instructions, current, history: [] as HistoryItem[], context: [] as ContextPart[] };
  const tokens = async () => {
    const n = await count(JSON.stringify(input));
    if (!Number.isSafeInteger(n) || n < 0) throw new Error("invalid_token_count");
    return n;
  };
  if (await tokens() > 4000) throw new Error("essential_input_too_large");
  // Keep whole records. The caller supplies context in relevance order.
  for (const part of context) {
    input.context.push(part);
    if (await tokens() > 1000) input.context.pop();
  }
  for (const message of [...history].reverse()) {
    if (message.role !== "user" && message.role !== "assistant") continue;
    input.history.unshift(message);
    if (await tokens() > 1000) input.history.shift();
  }
  return { input, countedTokens: await tokens() };
}
