"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Button, Field, Input } from "@/components/ui";
import { Reveal } from "@/lib/motion";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";

/** Opened from the link in the password-reset email. Supabase signs the person into a short "recovery" session, and they choose a new password. */
export default function ResetPasswordPage() {
  const [ready, setReady] = useState(false);
  const [expired, setExpired] = useState(false);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!supabaseConfigured) return;
    const client = getSupabase();
    const { data: sub } = client.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (event === "SIGNED_IN" && session)) setReady(true);
    });
    const t = setTimeout(async () => {
      const { data } = await client.auth.getSession();
      if (data.session) setReady(true);
      else setExpired(true);
    }, 2500);
    return () => {
      sub.subscription.unsubscribe();
      clearTimeout(t);
    };
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) {
      setErr("Use at least 8 characters.");
      return;
    }
    if (pw !== pw2) {
      setErr("The two passwords do not match.");
      return;
    }
    setBusy(true);
    setErr("");
    const client = getSupabase();
    const { error } = await client.auth.updateUser({ password: pw });
    if (error) {
      setBusy(false);
      setErr(
        error.message.includes("different")
          ? "Choose a password you have not used before."
          : "Could not change the password. The link may have expired. Request a new one."
      );
      return;
    }
    await client.auth.signOut();
    setDone(true);
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center bg-app px-4 py-10 text-text-2">
      <Reveal y={8} className="rounded-[var(--radius-lg)] border border-line bg-panel p-6 shadow-[var(--shadow-sm)]">
        <h1 className="text-xl font-semibold tracking-tight text-text-1">Choose a new password</h1>
        {!supabaseConfigured ? (
          <p className="mt-3 text-sm text-text-2">
            Password reset is only available when the app is connected to Supabase.
          </p>
        ) : done ? (
          <div className="mt-4 space-y-3 text-sm text-text-2">
            <p role="status">Your password has been changed.</p>
            <Link href="/login" className="font-medium text-accent-text hover:underline">
              Go to sign in
            </Link>
          </div>
        ) : expired && !ready ? (
          <div className="mt-4 space-y-3 text-sm text-text-2">
            <p role="alert">This reset link is invalid or has expired.</p>
            <Link href="/login" className="font-medium text-accent-text hover:underline">
              Back to sign in to request a new one
            </Link>
          </div>
        ) : !ready ? (
          <p className="mt-3 text-sm text-text-3" role="status">
            Checking your link…
          </p>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
            <Field label="New password" hint="At least 8 characters">
              {(a) => (
                <Input
                  {...a}
                  type="password"
                  autoComplete="new-password"
                  value={pw}
                  onChange={(e) => setPw(e.target.value)}
                />
              )}
            </Field>
            <Field label="Confirm new password">
              {(a) => (
                <Input
                  {...a}
                  type="password"
                  autoComplete="new-password"
                  value={pw2}
                  onChange={(e) => setPw2(e.target.value)}
                />
              )}
            </Field>
            {err && (
              <p role="alert" className="text-xs font-medium text-[var(--health-danger-text)]">
                {err}
              </p>
            )}
            <Button type="submit" variant="primary" loading={busy}>
              {busy ? "Saving…" : "Change password"}
            </Button>
          </form>
        )}
      </Reveal>
      <Footer className="mt-8" />
    </main>
  );
}
