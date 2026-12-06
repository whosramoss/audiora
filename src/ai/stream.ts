export async function readProviderText(
  response: Response,
  parsePayload: (payload: string) => string,
  onText?: (chunk: string) => void,
): Promise<string> {
  if (!response.body) return emitWhole(await response.text(), parsePayload, onText);

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  let raw = "";
  let full = "";
  let streamed = false;

  const take = (piece: string) => {
    if (!piece) return;
    streamed = true;
    full += piece;
    onText?.(piece);
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const decoded = decoder.decode(value, { stream: true });
    raw += decoded;
    pending += decoded;
    const lines = pending.split("\n");
    pending = lines.pop() ?? "";
    for (const line of lines) take(textFromLine(line, parsePayload));
  }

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
