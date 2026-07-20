// Parse a Lovable AI Gateway SSE stream and emit ONLY the final assistant
// text (delta.content). All reasoning, tool, role, usage, and metadata
// fields are ignored so they never leak into the UI.
export async function readAiTextStream(
  body: ReadableStream<Uint8Array>,
  onText: (fullText: string) => void,
): Promise<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let acc = "";
  while (true) {
    const { value, done } = await reader.read();
    const chunk = value ? decoder.decode(value, { stream: !done }) : "";
    if (done) break;
    buffer += value;
    const events = buffer.split("\n\n");
    buffer = events.pop() ?? "";
    for (const evt of events) {
      for (const rawLine of evt.split("\n")) {
        const line = rawLine.trim();
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (!data || data === "[DONE]") continue;
        let parsed: unknown;
        try {
          parsed = JSON.parse(data);
        } catch {
          continue;
        }
        const delta =
          (parsed as { choices?: Array<{ delta?: { content?: unknown } }> })
            ?.choices?.[0]?.delta?.content;
        if (typeof delta === "string" && delta.length > 0) {
          acc += delta;
          onText(acc);
        }
      }
    }
  }
  return acc;
}
