"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  BookOpen,
  Building2,
  Check,
  Eye,
  EyeOff,
  GraduationCap,
  Info,
  Loader2,
  Mic,
  Moon,
  ShieldAlert,
  Sun,
  Users,
} from "lucide-react";
import { Footer } from "@/components/Footer";
import { Button, Checkbox, Field, Input, Modal, useToast } from "@/components/ui";
import { DURATION, EASE, Reveal, STAGGER_STEP, usePrefersReducedMotion } from "@/lib/motion";
import { useStore } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { PERSONAS } from "@/lib/data";
import { getSupabase } from "@/lib/supabase/client";
import type { Role } from "@/lib/types";

const ENTRIES: { role: Role; label: string; desc: string; icon: typeof Users }[] = [
  { role: "admin", label: "Admin / Program Manager", desc: "Institution-wide setup and control", icon: Building2 },
  { role: "manager", label: "Campus Manager", desc: "Course health and early intervention", icon: Users },
  { role: "faculty", label: "Faculty", desc: "Log and verify classes", icon: Mic },
  { role: "student", label: "Student", desc: "Learn, practise, prepare", icon: GraduationCap },
];

const CONSTELLATION_NODES = [
  { label: "Plan", x: 56, y: 46 },
  { label: "Teach", x: 168, y: 34 },
  { label: "Capture", x: 286, y: 48 },
  { label: "Verify", x: 404, y: 36 },
  { label: "Measure", x: 404, y: 148 },
  { label: "Learn", x: 286, y: 162 },
  { label: "Practice", x: 168, y: 146 },
  { label: "Predict", x: 56, y: 158 },
] as const;

const CONSTELLATION_EDGES: [number, number][] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 5],
  [5, 6],
  [6, 7],
  [7, 0],
  [1, 6],
  [2, 5],
];

const subscribeNoop = () => () => {};
function readRememberedEmail() {
  try {
    return localStorage.getItem("mirai-remember") ?? "";
  } catch {
    return "";
  }
}

function HeroConstellation() {
  const reduced = usePrefersReducedMotion();

  return (
    <div className="mt-8 rounded-[var(--radius-lg)] border border-slate-800/80 bg-[#0b1328]/80 p-4">
      <svg
        viewBox="0 0 460 194"
        className="w-full overflow-visible"
        role="img"
        aria-label="Connected academic workflow: Plan, Teach, Capture, Verify, Measure, Learn, Practice, Predict"
      >
        {/* Ambient connecting lines that link up on load */}
        {CONSTELLATION_EDGES.map(([a, b], i) => {
          const n1 = CONSTELLATION_NODES[a];
          const n2 = CONSTELLATION_NODES[b];
          const isCross = i >= 8;
          return (
            <motion.line
              key={`${a}-${b}`}
              x1={n1.x}
              y1={n1.y}
              x2={n2.x}
              y2={n2.y}
              stroke={isCross ? "rgba(129, 140, 248, 0.2)" : "rgba(129, 140, 248, 0.42)"}
              strokeWidth={isCross ? 1 : 1.5}
              strokeDasharray={isCross ? "3 4" : undefined}
              initial={{ pathLength: reduced ? 1 : 0, opacity: reduced ? 1 : 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{
                duration: reduced ? 0 : DURATION.hero,
                delay: reduced ? 0 : i * STAGGER_STEP,
                ease: EASE.emphasized,
              }}
            />
          );
        })}

        {/* Eight workflow nodes with gentle drift */}
        {CONSTELLATION_NODES.map((node, i) => (
          <motion.g
            key={node.label}
            initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.9 }}
            animate={
              reduced
                ? { opacity: 1 }
                : {
                    opacity: 1,
                    scale: 1,
                    y: [0, i % 2 === 0 ? -3 : 3, 0],
                  }
            }
            transition={{
              opacity: { duration: DURATION.base, delay: i * STAGGER_STEP, ease: EASE.standard },
              scale: { duration: DURATION.base, delay: i * STAGGER_STEP, ease: EASE.standard },
              y: reduced
                ? undefined
                : {
                    duration: 7 + (i % 3) * 1.4,
                    repeat: Infinity,
                    ease: EASE.standard,
                    delay: i * 0.3,
                  },
            }}
          >
            <circle
              cx={node.x}
              cy={node.y}
              r={16}
              fill="#111b36"
              stroke="rgba(129, 140, 248, 0.45)"
              strokeWidth={1.25}
            />
            <circle cx={node.x} cy={node.y} r={3.5} fill="#818cf8" />
            <text
              x={node.x}
              y={node.y + 29}
              textAnchor="middle"
              fill="#cbd5e1"
              fontSize="11"
              fontWeight="500"
              style={{ fontFamily: "var(--font-sans)" }}
            >
              {node.label}
            </text>
          </motion.g>
        ))}
      </svg>
    </div>
  );
}

export default function LoginPage() {
  const { login, signIn, cloud, state, ready } = useStore();
  const { theme, toggleTheme } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const reduced = usePrefersReducedMotion();

  const rememberedEmail = useSyncExternalStore(subscribeNoop, readRememberedEmail, () => "");
  const [emailDraft, setEmailDraft] = useState<string | null>(null);
  const email = emailDraft ?? rememberedEmail;
  const setEmail = (val: string) => setEmailDraft(val);

  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [errs, setErrs] = useState<{ email?: string; pw?: string; form?: string }>({});
  const [shakeKey, setShakeKey] = useState(0);
  const [forgot, setForgot] = useState(false);
  const [fEmail, setFEmail] = useState("");
  const [fSent, setFSent] = useState(false);
  const [submitState, setSubmitState] = useState<"idle" | "busy" | "success">("idle");

  useEffect(() => {
    if (ready && state.loggedIn) router.replace(`/app/${state.role}`);
  }, [ready, state.loggedIn, state.role, router]);

  const enter = (role: Role) => {
    setSubmitState("success");
    login(role);
    setTimeout(
      () => router.push(`/app/${role}`),
      reduced ? 60 : 280
    );
  };

  const triggerErrorShake = () => setShakeKey((k) => k + 1);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: typeof errs = {};
    if (!/^\S+@\S+\.\S+$/.test(email)) er.email = "Enter a valid email address";
    if (pw.length < 6) er.pw = "Password must be at least 6 characters";
    setErrs(er);
    if (Object.keys(er).length) {
      triggerErrorShake();
      return;
    }

    try {
      if (remember) localStorage.setItem("mirai-remember", email);
      else localStorage.removeItem("mirai-remember");
    } catch {
      /* noop */
    }

    if (cloud) {
      setSubmitState("busy");
      const res = await signIn(email.trim(), pw);
      if ("error" in res) {
        setSubmitState("idle");
        setErrs({ form: res.error });
        triggerErrorShake();
        return;
      }
      setSubmitState("success");
      setTimeout(() => router.push(`/app/${res.role}`), reduced ? 60 : 280);
      return;
    }

    const match = (Object.keys(PERSONAS) as Role[]).find(
      (r) => PERSONAS[r].email === email.trim().toLowerCase()
    );
    if (!match || pw !== "demo1234") {
      setErrs({
        form: "Those demo credentials don't match. Use a demo email with password demo1234, or pick a role below.",
      });
      triggerErrorShake();
      return;
    }
    enter(match);
  };

  const busy = submitState !== "idle";

  return (
    <div className="grid min-h-screen bg-app text-text-2 lg:grid-cols-[1.05fr_1fr]">
      <aside className="grid-bg relative hidden flex-col justify-between overflow-hidden border-r border-line bg-[#080e22] p-10 lg:flex">
        <div
          className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-indigo-500/15 blur-3xl"
          aria-hidden
        />
        <div className="relative flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-[var(--radius-md)] bg-accent font-bold text-white shadow-[var(--shadow-sm)]">
            M
          </span>
          <div className="leading-tight">
            <p className="font-semibold tracking-tight text-slate-100">Mirai School of Technology</p>
            <p className="text-[11px] font-medium uppercase tracking-widest text-slate-400">
              Academic Operating System
            </p>
          </div>
        </div>

        <div className="relative max-w-lg">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight text-white">
            Know whether every course will finish on time,{" "}
            <span className="text-indigo-300">before the exam finds out.</span>
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            One connected workflow links the planned curriculum to verified classroom delivery,
            student practice, and a clear forecast for management.
          </p>
          <HeroConstellation />
        </div>

        <p className="relative flex items-center gap-2 text-xs text-slate-400">
          <BookOpen className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
          {cloud
            ? "Connected to Supabase. Sign in with your Mirai account."
            : "Frontend prototype with sample data. No real accounts, AI, or transcription are connected."}
        </p>
      </aside>

      <main className="relative flex items-center justify-center bg-app p-5 pb-16 sm:p-10 sm:pb-16">
        <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            className="grid h-9 w-9 place-items-center rounded-[var(--radius-md)] border border-line bg-panel text-text-2 transition-colors hover:border-line-strong hover:bg-panel-2 hover:text-text-1"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <Moon className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>
        </div>

        <Reveal y={8} className="w-full max-w-md">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-[var(--radius-md)] bg-accent font-bold text-accent-fg">
              M
            </span>
            <p className="font-semibold tracking-tight text-text-1">Mirai Academic OS</p>
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-text-1">Sign in</h2>
          <p className="mt-1 text-sm text-text-3">
            {cloud
              ? "Use the email and password for your Mirai account."
              : "Demo sign-in. Credentials are checked against sample accounts only."}
          </p>

          <motion.form
            key={shakeKey}
            onSubmit={submit}
            noValidate
            animate={
              shakeKey > 0 && !reduced
                ? { x: [0, -6, 6, -4, 4, 0] }
                : { x: 0 }
            }
            transition={{ duration: DURATION.base, ease: EASE.standard }}
            className="mt-6 space-y-4"
          >
            <div aria-live="polite">
              {errs.form && (
                <div
                  role="alert"
                  className="rounded-[var(--radius-md)] border border-[var(--health-danger-ring)] bg-[var(--health-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--health-danger-text)]"
                >
                  {errs.form}
                </div>
              )}
            </div>

            <Field
              label="Email"
              error={errs.email}
              hint={cloud ? undefined : "Try faculty: priya.nair@mirai.demo"}
            >
              {(a) => (
                <Input
                  {...a}
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@mirai.demo"
                />
              )}
            </Field>

            <Field label="Password" error={errs.pw} hint={cloud ? undefined : "Demo password: demo1234"}>
              {(a) => (
                <div className="relative">
                  <Input
                    {...a}
                    type={show ? "text" : "password"}
                    autoComplete="current-password"
                    value={pw}
                    onChange={(e) => setPw(e.target.value)}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    aria-label={show ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1.5 rounded-[var(--radius-sm)] p-1.5 text-text-3 transition-colors hover:bg-panel-3 hover:text-text-1"
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span
                        key={show ? "hide" : "show"}
                        initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
                        transition={{ duration: DURATION.instant, ease: EASE.standard }}
                        className="block"
                      >
                        {show ? (
                          <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                        ) : (
                          <Eye className="h-4 w-4" strokeWidth={1.75} />
                        )}
                      </motion.span>
                    </AnimatePresence>
                  </button>
                </div>
              )}
            </Field>

            <div className="flex items-center justify-between text-sm">
              <Checkbox checked={remember} onChange={setRemember} label="Remember me" />
              <button
                type="button"
                onClick={() => {
                  setForgot(true);
                  setFSent(false);
                  setFEmail(email);
                }}
                className="font-medium text-accent-text hover:underline"
              >
                Forgot password?
              </button>
            </div>

            <Button type="submit" variant="primary" className="w-full" disabled={busy}>
              {submitState === "busy" && (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden />
              )}
              {submitState === "success" && (
                <Check className="h-4 w-4" strokeWidth={2.25} aria-hidden />
              )}
              {submitState === "success"
                ? "Signed in"
                : submitState === "busy"
                  ? "Signing in…"
                  : cloud
                    ? "Sign in"
                    : "Sign in to demo"}
            </Button>
          </motion.form>

          {!cloud && (
            <>
              <div className="my-6 flex items-center gap-3 text-[11px] font-medium uppercase tracking-widest text-text-3">
                <span className="h-px flex-1 bg-line" />
                or enter a demo role
                <span className="h-px flex-1 bg-line" />
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {ENTRIES.map((e) => (
                  <button
                    key={e.role}
                    type="button"
                    disabled={busy}
                    onClick={() => enter(e.role)}
                    className="group rounded-[var(--radius-md)] border border-line bg-panel p-3 text-left shadow-[var(--shadow-sm)] transition-[transform,border-color,box-shadow] duration-[var(--dur-fast)] ease-[var(--ease-standard)] hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-[var(--shadow-md)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60"
                  >
                    <e.icon className="h-4 w-4 text-accent-text" strokeWidth={1.75} />
                    <p className="mt-2 text-sm font-medium text-text-1">{e.label}</p>
                    <p className="text-xs text-text-3">{e.desc}</p>
                  </button>
                ))}
              </div>

              <p className="mt-5 flex items-start gap-2 text-[11px] leading-snug text-text-3">
                <ShieldAlert
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--health-tight)]"
                  strokeWidth={1.75}
                />
                Role entry is for demonstration. It does not verify identity or enforce permissions.
              </p>
            </>
          )}
        </Reveal>

        <Footer className="absolute inset-x-0 bottom-4 px-4" />
      </main>

      <Modal
        open={forgot}
        onClose={() => setForgot(false)}
        title="Reset password"
        description={
          cloud ? "We will email you a link to choose a new password." : "Demo interaction only."
        }
        footer={
          <>
            <Button onClick={() => setForgot(false)}>Close</Button>
            {!fSent && (
              <Button
                variant="primary"
                loading={busy}
                onClick={async () => {
                  if (!/^\S+@\S+\.\S+$/.test(fEmail)) {
                    toast("error", "Enter a valid email");
                    return;
                  }
                  if (!cloud) {
                    setFSent(true);
                    return;
                  }
                  setSubmitState("busy");
                  try {
                    await getSupabase().auth.resetPasswordForEmail(fEmail.trim(), {
                      redirectTo: `${window.location.origin}/reset-password`,
                    });
                    setFSent(true);
                  } catch {
                    toast("error", "Could not send the email. Please try again in a few minutes.");
                  } finally {
                    setSubmitState("idle");
                  }
                }}
              >
                Send reset link
              </Button>
            )}
          </>
        }
      >
        {fSent ? (
          <p className="flex items-start gap-2 text-sm text-text-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent-text" strokeWidth={1.75} />
            {cloud ? (
              "If that email belongs to an account, a reset link is on its way. Check your inbox and spam folder. The link works once and expires soon."
            ) : (
              <>
                Simulated: no email was sent in demo mode. Use password{" "}
                <code className="rounded bg-panel-2 px-1 font-mono text-text-1">demo1234</code>.
              </>
            )}
          </p>
        ) : (
          <Field label="Account email">
            {(a) => (
              <Input
                {...a}
                type="email"
                value={fEmail}
                onChange={(e) => setFEmail(e.target.value)}
              />
            )}
          </Field>
        )}
      </Modal>
    </div>
  );
}
