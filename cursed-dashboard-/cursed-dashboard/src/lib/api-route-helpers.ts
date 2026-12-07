import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { ZodError } from "zod";
import { readBoundedJson } from "@/lib/bounded-json";

/**
 * Every guild-config payload this app accepts (welcome embeds, autorole
 * lists, ...) is capped well under this by its own field-level `max()`
 * validators — 256 KB is a generous ceiling, not a real-world size. Its
 * only job is to stop an oversized/malicious body from being buffered into
 * memory and JSON-parsed in full before Zod ever gets a chance to reject
 * it (Next.js Route Handlers don't enforce a body-size limit on their own,
 * unlike the old Pages API's default 1 MB `bodyParser`).
 */
const MAX_BODY_BYTES = 256 * 1024;

export type JsonBodyResult =
  | { ok: true; body: unknown }
  | { ok: false; response: NextResponse };

/**
 * Reads and parses JSON while enforcing the raw byte limit before parsing.
 */
export async function readJsonBody(
  request: NextRequest
): Promise<JsonBodyResult> {
  const result = await readBoundedJson(request, MAX_BODY_BYTES);
  if (result.ok) return result;
  return {
    ok: false,
    response: NextResponse.json(
      { error: result.status === 413 ? "Request body is too large." : "Request body must be valid JSON." },
      { status: result.status }
    ),
  };
}

/** Consistent 422 shape for a failed `schema.parse()` across every guild config route. */
export function zodErrorResponse(err: ZodError): NextResponse {
  return NextResponse.json(
    {
      error: "Some fields need fixing before this can be saved.",
      fieldErrors: err.flatten().fieldErrors,
      formErrors: err.flatten().formErrors,
    },
    { status: 422 }
  );
}
