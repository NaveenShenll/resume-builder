"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { Button, Field, Input } from "@/components/ui/Primitives";
import {
  BrandMark,
  IconAlert,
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

   The password is deliberately NOT available to this component. A
   NEXT_PUBLIC_ value is compiled into the JavaScript bundle, so
   putting the password there would publish it to anyone who opens
   the page source — hiding the field would have been cosmetic. The
   password now lives only in Supabase (as a hash) and in whatever
   your team uses to share it, so a leaked URL is no longer a leaked
   database.

   The email address is not a secret, so it can still be pre-filled
   as a convenience when NEXT_PUBLIC_DEMO_EMAIL is set.
   ============================================================ */

/** Pre-fills the email field only. Never the password. */
const KNOWN_EMAIL = process.env.NEXT_PUBLIC_DEMO_EMAIL ?? "";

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

  const [email, setEmail] = useState(KNOWN_EMAIL);
  const [password, setPassword] = useState("");
  const [reveal, setReveal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
            ? "This workspace does not accept new accounts."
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
                    autoFocus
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

            <p className="mt-6 flex items-start gap-2 rounded-[8px] border border-line bg-canvas px-3.5 py-3 text-[12px] leading-relaxed text-ink-600">
              <IconInfo size={14} className="mt-0.5 shrink-0 text-ink-400" />
              <span>
                Ask your administrator for the workspace password. New accounts are disabled, and
                signed-out visitors cannot read any of the data.
              </span>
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
