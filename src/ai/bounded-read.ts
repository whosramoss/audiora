export const PROVIDER_BYTE_LIMIT = 5 * 1024 * 1024;
export const PROVIDER_TIMEOUT_MS = 10_000;

const BYTE_LIMIT_MESSAGE = "response exceeds 5242880 bytes.";
const TIMEOUT_MESSAGE = "request timed out.";

export function providerDeadline(): { signal: AbortSignal; cancel(): void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
  return {
    signal: controller.signal,
    cancel: () => clearTimeout(timer),
  };
}

export function assertWithinLimit(byteLength: number): void {
  if (byteLength > PROVIDER_BYTE_LIMIT) throw new Error(BYTE_LIMIT_MESSAGE);
}

export function assertDeclaredLength(response: Response): void {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > PROVIDER_BYTE_LIMIT) {
    response.body?.cancel().catch(() => {});
    throw new Error(BYTE_LIMIT_MESSAGE);
  }
}

export async function withProviderDeadline<T>(run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const deadline = providerDeadline();
  try {
    return await run(deadline.signal);
  } catch (error) {
    if (deadline.signal.aborted) throw new Error(TIMEOUT_MESSAGE);
    throw error;
  } finally {
    deadline.cancel();
  }
}

export async function readBounded(response: Response, signal: AbortSignal): Promise<Uint8Array> {
  if (signal.aborted) throw new Error(TIMEOUT_MESSAGE);
  assertDeclaredLength(response);

  const reader = response.body?.getReader();
  if (!reader) {
    const bytes = new Uint8Array(await response.arrayBuffer());
    assertWithinLimit(bytes.byteLength);
    return bytes;
  }

  const chunks: Uint8Array[] = [];
  let total = 0;
  const failOnAbort = () => {
    reader.cancel().catch(() => {});
  };
  signal.addEventListener("abort", failOnAbort, { once: true });
  try {
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value?.byteLength) continue;
      if (total + value.byteLength > PROVIDER_BYTE_LIMIT) {
        throw new Error(BYTE_LIMIT_MESSAGE);
      }
      chunks.push(value);
      total += value.byteLength;
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    if (signal.aborted) throw new Error(TIMEOUT_MESSAGE);
    throw error;
  } finally {
    signal.removeEventListener("abort", failOnAbort);
  }
  if (signal.aborted) throw new Error(TIMEOUT_MESSAGE);

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}
