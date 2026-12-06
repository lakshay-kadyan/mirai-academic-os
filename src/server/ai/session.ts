import "server-only";
import { createClient } from "@supabase/supabase-js";

const ALLOWED_ROLES = new Set(["faculty", "admin"]);

/**
 * Verifies a Supabase access token (the signed-in user's session) and returns their role.
 * The token is checked by Supabase Auth itself (not decoded locally), and the role comes from the profiles table
 * through row-level security as that user, so it cannot be forged from the browser.
 * Returns null when Supabase is not configured, the token is invalid, or the user has no role yet.
 */
export async function verifyUser(token: string): Promise<{ userId: string; role: string } | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key || !token) return null;
  try {
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user) return null;
    const { data: profile } = await client.from("profiles").select("role").eq("user_id", data.user.id).maybeSingle();
    return profile?.role ? { userId: data.user.id, role: String(profile.role) } : null;
  } catch {
    return null;
  }
}

/** Only faculty (who log classes) and admins may use the AI endpoints. */
export const canUseAi = (role: string) => ALLOWED_ROLES.has(role);

export const supabaseAuthConfigured = () =>
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() && (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()));
