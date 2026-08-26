"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { Button, Field, Input } from "@/components/ui/Primitives";
import {
  BrandMark,
  IconAlert,
  IconCheck,
  IconCopy,
  IconEye,
  IconEyeOff,
  IconInfo,
  IconLayers,
  IconResume,
  IconTemplate,
} from "@/components/ui/Icon";

/* ============================================================
   Sign in.

   One shared account holds the whole workspace, and the RLS
   policies grant everything to the `authenticated` role — so the
   only decision this screen makes is whether the visitor has that
   account. Self-service sign-up is disabled in Supabase, so there
   is no second door.

   The credentials are printed on the panel on purpose: this is an
   internal tool and nobody should have to look them up. It also
   means anyone who can reach this page can sign in — an accepted
   trade-off, not an oversight.

   They come from the environment rather than from this file, because
   the repository is public and a password committed to a public repo
   is published permanently, whereas an environment variable is only
   visible to whoever can already see the deployed page. Set them in
   .env.local for local work and in the hosting provider for deploys;
   with neither set, the panel simply does not render.
   ============================================================ */

/** The single account provisioned in Supabase Auth. */
const ACCOUNT = {
  email: process.env.NEXT_PUBLIC_DEMO_EMAIL ?? "",
  password: process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? "",
};

/** Only prefill and advertise the account when both values are configured. */
const SHOW_CREDENTIALS = Boolean(ACCOUNT.email && ACCOUNT.password);

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginScreen />
    </Suspense>
  );
}

function LoginScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/resumes";

  const [email, setEmail] = useState(ACCOUNT.email);
  const [password, setPassword] = useState(ACCOUNT.password);
  const [reveal, setReveal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<"email" | "password" | null>(null);

  async function copy(what: "email" | "password") {
    try {
      await navigator.clipboard.writeText(what === "email" ? ACCOUNT.email : ACCOUNT.password);
      setCopied(what);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      // Clipboard blocked (insecure origin, or permission denied). The value is
      // on screen anyway, so there is nothing to recover from.
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!isSupabaseConfigured) {
      setError(
        "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local, then restart the server.",
      );
      return;
    }
    if (!email.trim() || !password) {
      setError("Enter the email address and password.");
      return;
    }

    setBusy(true);
    try {
      const { error: signInError } = await supabaseBrowser().auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) throw signInError;
      router.replace(next);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(
        /invalid login credentials/i.test(message)
          ? "That email and password do not match the workspace account."
          : /signups not allowed/i.test(message)
            ? "This workspace does not accept new accounts. Use the credentials shown below."
            : message,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto grid min-h-screen w-full max-w-6xl items-center gap-10 px-5 py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:gap-16 lg:py-0">
        {/* ---------- Left: what this is ---------- */}
        <section className="order-2 lg:order-1">
          <div className="flex items-center gap-2.5">
            <BrandMark size={34} />
            <span className="font-display text-base font-semibold text-ink-900">Shenll</span>
          </div>

          <h1 className="mt-7 font-display text-3xl font-semibold leading-tight tracking-[-0.01em] text-ink-900 sm:text-[40px]">
            Resume Builder
          </h1>
          <p className="mt-3 max-w-md text-[15px] leading-relaxed text-ink-600">
            Take an employee&apos;s existing profile, tailor it to one client&apos;s requirement,
            and download a formatted resume — without retyping or reformatting anything.
          </p>

          <ul className="mt-8 grid max-w-md gap-3">
            <Feature
              icon={<IconResume size={16} />}
              title="Client-specific resumes"
              detail="Each resume holds its own copy of the profile, so editing one never touches the employee master or another client's version."
            />
            <Feature
              icon={<IconLayers size={16} />}
              title="Reusable master libraries"
              detail="Skills, projects and summary blocks are curated once, then pulled into any resume."
            />
            <Feature
              icon={<IconTemplate size={16} />}
              title="Versioned templates"
              detail="A resume stays locked to the template version it was approved under, even after a newer one is activated."
            />
          </ul>
        </section>

        {/* ---------- Right: the form ---------- */}
        <section className="order-1 w-full lg:order-2">
          <div className="rounded-[12px] border border-line bg-white p-6 shadow-[0_12px_28px_-12px_rgba(16,24,40,0.16)] sm:p-7">
            <h2 className="font-display text-lg font-semibold text-ink-900">Sign in</h2>
            <p className="mt-1 text-[13px] text-ink-500">
              One shared account for the recruitment team.
            </p>

            <form onSubmit={submit} className="mt-6 grid gap-4">
              <Field label="Email" required htmlFor="email">
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                />
              </Field>

              <Field label="Password" required htmlFor="password">
                <div className="relative">
                  <Input
                    id="password"
                    type={reveal ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setReveal((r) => !r)}
                    aria-label={reveal ? "Hide password" : "Show password"}
                    className="absolute right-1 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-[6px] text-ink-500 hover:bg-line-soft hover:text-ink-800"
                  >
                    {reveal ? <IconEyeOff size={16} /> : <IconEye size={16} />}
                  </button>
                </div>
              </Field>

              {error && (
                <p
                  role="alert"
                  className="animate-fade flex items-start gap-2 rounded-[6px] border border-danger-line bg-danger-soft px-3 py-2 text-[13px] text-danger"
                >
                  <IconAlert size={15} className="mt-0.5 shrink-0" />
                  {error}
                </p>
              )}

              <Button type="submit" tone="primary" size="lg" loading={busy} className="w-full">
                Sign in
              </Button>
            </form>

            {/* ---------- The credentials, on the page by request ---------- */}
            {SHOW_CREDENTIALS && (
            <div className="mt-6 rounded-[8px] border border-brand-100 bg-brand-50 p-4">
              <p className="flex items-center gap-1.5 font-display text-[12px] font-semibold uppercase tracking-wide text-brand-700">
                <IconInfo size={13} className="shrink-0" />
                Workspace credentials
              </p>
              <dl className="mt-3 grid gap-2">
                <Credential
                  label="Email"
                  value={ACCOUNT.email}
                  copied={copied === "email"}
                  onCopy={() => void copy("email")}
                />
                <Credential
                  label="Password"
                  value={ACCOUNT.password}
                  copied={copied === "password"}
                  onCopy={() => void copy("password")}
                />
              </dl>
              <p className="mt-3 text-[12px] leading-relaxed text-brand-800">
                Already filled in — just press Sign in. This account can create, edit and delete
                every resume and master record.
              </p>
            </div>
            )}

            <p className="mt-4 text-center text-[12px] leading-relaxed text-ink-500">
              New accounts are disabled. Everyone shares this one workspace, and signed-out
              visitors cannot read any of the data.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

function Feature({
  icon,
  title,
  detail,
}: {
  icon: React.ReactNode;
  title: string;
  detail: string;
}) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[8px] border border-line bg-white text-brand-600">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="font-display text-[13px] font-semibold text-ink-900">{title}</p>
        <p className="mt-0.5 text-[13px] leading-relaxed text-ink-600">{detail}</p>
      </div>
    </li>
  );
}

function Credential({
  label,
  value,
  copied,
  onCopy,
}: {
  label: string;
  value: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="flex items-center gap-2 rounded-[6px] border border-brand-100 bg-white px-2.5 py-1.5">
      <dt className="w-[62px] shrink-0 text-[12px] font-medium text-ink-500">{label}</dt>
      <dd className="min-w-0 flex-1 truncate font-mono text-[12.5px] text-ink-900">{value}</dd>
      <button
        type="button"
        onClick={onCopy}
        aria-label={`Copy ${label.toLowerCase()}`}
        className="flex size-7 shrink-0 items-center justify-center rounded-[6px] text-ink-500 hover:bg-brand-50 hover:text-brand-700"
      >
        {copied ? <IconCheck size={14} className="text-success-fg" /> : <IconCopy size={14} />}
      </button>
    </div>
  );
}
