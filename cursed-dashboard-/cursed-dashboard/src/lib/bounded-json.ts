export type BoundedJsonResult =
  | { ok: true; body: unknown }
  | { ok: false; status: 400 | 413 };

// Count bytes before decoding or parsing. Cancel on overflow; never buffer beyond limit.
export async function readBoundedJson(request: Request, limit: number): Promise<BoundedJsonResult> {
  if (!Number.isSafeInteger(limit) || limit <= 0) throw new TypeError("Invalid body limit");
  const length = request.headers.get("content-length");
  if (length !== null && (!/^\d+$/.test(length))) return { ok: false, status: 400 };
  if (length !== null && Number(length) > limit) {
    void request.body?.cancel().catch(() => {});
    return { ok: false, status: 413 };
  }
  if (!request.body) return { ok: false, status: 400 };
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let raw = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) {
        void reader.cancel().catch(() => {});
        return { ok: false, status: 413 };
      }
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
    return { ok: true, body: JSON.parse(raw) };
  } catch {
    void reader.cancel().catch(() => {});
    return { ok: false, status: 400 };
  } finally {
    reader.releaseLock();
  }
}
