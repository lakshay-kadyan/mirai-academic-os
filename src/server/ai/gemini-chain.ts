import "server-only";

/** Total time one request may spend across all models. The routes allow 60 s. */
export const GEMINI_BUDGET_MS = 55_000;

/** The configured model first, then backups from the named env var (comma-separated), falling back to `defaults`. */
export function modelChain(primary: string, envName: string, defaults: string): string[] {
  const raw = process.env[envName];
  const backups = (raw === undefined ? defaults : raw).split(",").map((m) => m.trim()).filter(Boolean);
  return [primary, ...backups.filter((m) => m !== primary)];
}

const isTimeout = (e: { name?: unknown; message?: unknown }) => /timeout|abort/i.test(String(e.name ?? "")) || /timed out|timeout/i.test(String(e.message ?? ""));

/** The SDK timeout does not always stop a stalled connection, so every attempt also gets a hard deadline. */
function withDeadline<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const limit = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Object.assign(new Error("timed out"), { name: "TimeoutError" })), ms); });
  p.catch(() => {}); // a late failure of the abandoned call must not become an unhandled rejection
  return Promise.race([p, limit]).finally(() => clearTimeout(timer));
}

/**
 * Tries each model in turn until one answers. Moves on when a model is missing for this account (404), rate limited,
 * overloaded, too slow or unreachable. Anything else (bad key, bad request) would fail on every model, so it stops at once.
 * When every model fails it throws the most useful error: the first one that was not a plain "model not found".
 */
export async function runWithModels<T>(models: string[], attempt: (model: string, timeoutMs: number) => Promise<T>): Promise<{ value: T; model: string }> {
  const started = Date.now();
  let best: unknown, first: unknown;
  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    const remaining = GEMINI_BUDGET_MS - (Date.now() - started);
    if (i > 0 && remaining < 6_000) break;
    const last = i === models.length - 1;
    const timeout = Math.max(1_000, last ? remaining : Math.min(remaining, i === 0 ? 30_000 : 20_000)); // leave time for a backup
    try {
      return { value: await withDeadline(attempt(model, timeout), timeout + 2_000), model };
    } catch (err) {
      const e = (err ?? {}) as { status?: unknown; name?: unknown; message?: unknown };
      first ??= err;
      if (e.status !== 404) best ??= err;
      console.warn("[ai] model attempt failed", { model, status: e.status ?? "none", error: String(e.name ?? "unknown"), ms: Date.now() - started });
      const next = e.status === undefined || e.status === 404 || e.status === 429 || (typeof e.status === "number" && e.status >= 500) || isTimeout(e);
      if (!next) throw err;
    }
  }
  throw best ?? first;
}
