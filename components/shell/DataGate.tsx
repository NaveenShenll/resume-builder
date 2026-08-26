"use client";

import { useState, type ReactNode } from "react";
import { useStore } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { Button } from "@/components/ui/Primitives";
import { IconAlert, IconInfo, IconRefresh } from "@/components/ui/Icon";

/* ============================================================
   Stands between the app shell and every page.

   The screens were all written against a fully loaded dataset —
   the resume list filters in memory, the masters screens count
   usage across every resume, the editor asks for the active
   template on its first render. So a half-loaded state must never
   reach them: while the first fetch is in flight, or if it failed,
   or if the database has no template yet, this renders the
   situation instead of a broken page.
   ============================================================ */

export function DataGate({ children }: { children: ReactNode }) {
  const { status, loadError, reload, templates, notify } = useStore();
  const [seeding, setSeeding] = useState(false);

  if (!isSupabaseConfigured) {
    return (
      <Panel
        tone="warn"
        title="Supabase is not configured"
        detail="Create a .env.local file in the project root with your project URL and publishable key, then restart the dev server."
      >
        <pre className="w-full max-w-xl overflow-x-auto rounded-[6px] border border-line bg-canvas px-4 py-3 text-left text-xs leading-relaxed text-ink-700">
          {`NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your anon / publishable key>`}
        </pre>
      </Panel>
    );
  }

  if (status === "loading") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-5">
        <div className="flex flex-col items-center gap-3">
          <span
            className="size-7 animate-spin rounded-full border-2 border-line border-t-brand-600"
            aria-hidden="true"
          />
          <p className="text-sm text-ink-500">Loading from Supabase…</p>
        </div>
      </div>
    );
  }

  if (status === "error") {
    return (
      <Panel
        tone="danger"
        title="Could not load your data"
        detail={loadError ?? "The database could not be reached."}
      >
        <Button tone="primary" icon={<IconRefresh size={16} />} onClick={() => void reload()}>
          Try again
        </Button>
      </Panel>
    );
  }

  // Connected, but nothing to work with: a resume cannot exist without a
  // template, so send the user to the one action that fixes it.
  if (templates.length === 0) {
    return (
      <Panel
        tone="info"
        title="The database is empty"
        detail="Load the starter master data — employees, clients, skills, the project and summary libraries, and the company document templates."
      >
        <Button
          tone="primary"
          loading={seeding}
          onClick={async () => {
            setSeeding(true);
            try {
              const res = await fetch("/api/admin/seed", { method: "POST" });
              const body = (await res.json().catch(() => ({}))) as {
                error?: string;
                inserted?: Record<string, number>;
              };
              if (!res.ok) throw new Error(body.error ?? `Seed failed (${res.status})`);
              await reload();
              notify(
                "success",
                "Starter data loaded",
                Object.entries(body.inserted ?? {})
                  .map(([k, v]) => `${v} ${k}`)
                  .join(" · "),
              );
            } catch (error) {
              notify(
                "danger",
                "Could not load the starter data",
                error instanceof Error ? error.message : String(error),
              );
            } finally {
              setSeeding(false);
            }
          }}
        >
          Load starter data
        </Button>
      </Panel>
    );
  }

  return <>{children}</>;
}

function Panel({
  tone,
  title,
  detail,
  children,
}: {
  tone: "danger" | "warn" | "info";
  title: string;
  detail: string;
  children?: ReactNode;
}) {
  const Icon = tone === "info" ? IconInfo : IconAlert;
  const ring =
    tone === "danger"
      ? "border-danger/30 bg-danger-soft text-danger"
      : tone === "warn"
        ? "border-warn-fg/25 bg-warn-bg text-warn-fg"
        : "border-brand-100 bg-brand-50 text-brand-700";

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-5 py-12">
      <div className="flex max-w-xl flex-col items-center gap-4 text-center">
        <span className={`flex size-11 items-center justify-center rounded-full border ${ring}`}>
          <Icon size={20} />
        </span>
        <div>
          <h2 className="font-display text-base font-semibold text-ink-900">{title}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-600">{detail}</p>
        </div>
        {children}
      </div>
    </div>
  );
}
