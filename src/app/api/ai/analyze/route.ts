import { analyzeTranscript } from "@/server/ai/analyze";
import { AiError } from "@/server/ai/errors";
import { guardUser } from "@/server/ai/guard";
import { fail, ok } from "@/server/ai/http";

/**
 * POST JSON: { transcript, subjectName?, syllabusTopics?: [{id,name,unit?}], syllabusText? }
 * Requires `Authorization: Bearer <signed-in Supabase access token>` (faculty/admin) or the server's AI_ACCESS_TOKEN. Returns an AI SUGGESTION only; it never updates progress or a database.
 */
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    await guardUser(req, "analyze", 20);
    if (Number(req.headers.get("content-length") ?? 0) > 1_500_000) throw new AiError("invalid_request", 413, "Request body is too large.");
    let body: unknown;
    try { body = await req.json(); } catch { throw new AiError("invalid_request", 400, "Body must be valid JSON."); }
    return ok({ analysis: await analyzeTranscript(body) });
  } catch (e) {
    return fail(e, "analyze");
  }
}
