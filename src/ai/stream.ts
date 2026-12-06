import { assertDeclaredLength, assertWithinLimit, readBounded } from "./bounded-read";

const TIMEOUT_MESSAGE = "request timed out.";

export async function readProviderText(
  response: Response,
  parsePayload: (payload: string) => string,
  onText: ((chunk: string) => void) | undefined,
  signal: AbortSignal,
): Promise<string> {
  assertDeclaredLength(response);
  if (signal.aborted) {
    response.body?.cancel().catch(() => {});
    throw new Error(TIMEOUT_MESSAGE);
  }
  if (!response.body) {
    const bytes = await readBounded(response, signal);
    return emitWhole(new TextDecoder().decode(bytes), parsePayload, onText);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  let raw = "";
  let full = "";
  let streamed = false;
  let received = 0;
  const failOnAbort = () => {
    reader.cancel().catch(() => {});
  };
  signal.addEventListener("abort", failOnAbort, { once: true });

  const take = (piece: string) => {
    if (!piece) return;
    streamed = true;
    full += piece;
    onText?.(piece);
  };

  try {
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value?.byteLength) continue;
      assertWithinLimit(received + value.byteLength);
      received += value.byteLength;
      const decoded = decoder.decode(value, { stream: true });
      raw += decoded;
      pending += decoded;
      const lines = pending.split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) take(textFromLine(line, parsePayload));
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    if (signal.aborted) throw new Error(TIMEOUT_MESSAGE);
    throw error;
  } finally {
    signal.removeEventListener("abort", failOnAbort);
  }
  if (signal.aborted) throw new Error(TIMEOUT_MESSAGE);

  const tail = decoder.decode();
  raw += tail;
  pending += tail;
  if (streamed) {
    take(textFromLine(pending, parsePayload));
    return full;
  }

  return emitWhole(raw, parsePayload, onText);
}

function emitWhole(
  raw: string,
  parsePayload: (payload: string) => string,
  onText?: (chunk: string) => void,
): string {
  const whole = textFromLine(raw, parsePayload) || safeParse(raw, parsePayload);
  if (whole) onText?.(whole);
  return whole;
}

function textFromLine(line: string, parsePayload: (payload: string) => string): string {
  const trimmed = line.trim();
  if (!trimmed) return "";
  const payload = trimmed.startsWith("data:") ? trimmed.slice(5).trim() : trimmed;
  if (!payload || payload === "[DONE]") return "";
  return safeParse(payload, parsePayload);
}

function safeParse(payload: string, parsePayload: (payload: string) => string): string {
  try {
    return parsePayload(payload);
  } catch {
    return "";
  }
}
