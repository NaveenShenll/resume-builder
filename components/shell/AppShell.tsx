"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "@/lib/utils";
import { useStore } from "@/lib/store";
import { useSessionUser } from "@/lib/supabase/useSession";
import { supabaseBrowser } from "@/lib/supabase/client";
import { DataGate } from "./DataGate";
import {
  BrandMark,
  IconBell,
  IconCandidate,
  IconChevronDown,
  IconChevronRight,
  IconClients,
  IconClose,
  IconDashboard,
  IconEmployee,
  IconHelp,
  IconLayers,
  IconMail,
  IconProjects,
  IconReports,
  IconResume,
  IconSettings,
  IconSkills,
  IconSummary,
  IconTask,
  IconTemplate,
  IconAlert,
  IconCheck,
  IconInfo,
} from "@/components/ui/Icon";

type NavItem = {
  label: string;
  href: string;
  icon: (p: { size?: number }) => ReactNode;
  /** Routes that should also light this item up. */
  match?: string;
};

const PRIMARY_NAV: NavItem[] = [
  { label: "Resume", href: "/resumes", icon: IconResume, match: "/resumes" },
];

const MASTER_NAV: NavItem[] = [
  { label: "Templates", href: "/masters/templates", icon: IconTemplate },
  { label: "Skills", href: "/masters/skills", icon: IconSkills },
  { label: "Projects", href: "/masters/projects", icon: IconProjects },
  { label: "Summaries", href: "/masters/summaries", icon: IconSummary },
];

const SETTINGS_NAV: NavItem[] = [
  { label: "Skill Set", href: "/settings/skills", icon: IconSkills, match: "/settings/skills" },
  { label: "Projects", href: "/settings/projects", icon: IconProjects, match: "/settings/projects" },
  { label: "Responsibilities", href: "/settings/responsibilities", icon: IconSummary, match: "/settings/responsibilities" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [settingsOpen, setSettingsOpen] = useState(false);

  // The sign-in screen stands on its own: no navigation into a database the
  // visitor cannot read yet.
  if (pathname === "/login") {
    return (
      <>
        <main className="min-h-screen">{children}</main>
        <ToastStack />
      </>
    );
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar
        pathname={pathname}
        settingsOpen={settingsOpen}
        onSettingsToggle={() => setSettingsOpen((o) => !o)}
      />
      <div className="flex min-w-0 flex-1 flex-col md:pl-[88px]">
        <Topbar />
        <main className="min-w-0 flex-1">
          <DataGate>{children}</DataGate>
        </main>
      </div>
      <ToastStack />
    </div>
  );
}

/* ============================================================
   SIDEBAR — 88px icon rail, matching the sample UI
   ============================================================ */

function Sidebar({
  pathname,
  settingsOpen,
  onSettingsToggle,
}: {
  pathname: string;
  settingsOpen: boolean;
  onSettingsToggle: () => void;
}) {
  const settingsBtnRef = useRef<HTMLButtonElement>(null);
  const settingsPanelRef = useRef<HTMLDivElement>(null);
  const [settingsTop, setSettingsTop] = useState(0);

  // Pin the flyout to the button, kept inside the viewport.
  useEffect(() => {
    if (!settingsOpen) return;
    const place = () => {
      const r = settingsBtnRef.current?.getBoundingClientRect();
      if (!r) return;
      const height = settingsPanelRef.current?.offsetHeight ?? 200;
      setSettingsTop(Math.max(8, Math.min(r.top, window.innerHeight - height - 8)));
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [settingsOpen]);

  // Escape and outside clicks close it.
  useEffect(() => {
    if (!settingsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onSettingsToggle();
    };
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (
        !settingsPanelRef.current?.contains(t) &&
        !settingsBtnRef.current?.contains(t)
      ) {
        onSettingsToggle();
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [settingsOpen, onSettingsToggle]);

  return (
    <aside
      className={cx(
        "fixed left-0 top-0 z-30 hidden h-screen w-[88px] flex-col border-r border-line bg-white md:flex",
        "no-print",
      )}
    >
      <Link
        href="/resumes"
        aria-label="Resume Builder home"
        className="flex h-14 shrink-0 items-center justify-center border-b border-transparent"
      >
        <BrandMark size={34} />
      </Link>

      <nav aria-label="Main" className="flex flex-1 flex-col gap-1 overflow-y-auto px-2 py-4">
        {PRIMARY_NAV.map((item) => (
          <RailLink key={item.href} item={item} pathname={pathname} />
        ))}
      </nav>

      <div className="flex shrink-0 flex-col gap-1 border-t border-line px-2 py-4">
        <RailLink item={{ label: "Help", href: "/help", icon: IconHelp }} pathname={pathname} />
        {/* Settings — triggers the masters flyout */}
        <button
          ref={settingsBtnRef}
          type="button"
          aria-expanded={settingsOpen}
          onClick={onSettingsToggle}
          className={cx(
            "press group flex flex-col items-center gap-1 rounded-[8px] px-1 py-2 text-center",
            settingsOpen || pathname.startsWith("/settings")
              ? "text-brand-600"
              : "text-ink-600 hover:text-ink-900",
          )}
        >
          <span
            className={cx(
              "flex size-9 items-center justify-center rounded-[8px] border transition-all duration-[180ms]",
              settingsOpen || pathname.startsWith("/settings")
                ? "border-brand-200 bg-brand-50 text-brand-600 shadow-[0_0_0_3px_var(--color-brand-50)]"
                : "border-line bg-white group-hover:border-ink-300 group-hover:bg-line-soft",
            )}
          >
            <IconSettings size={18} />
          </span>
          <span className="font-display text-[11px] font-medium leading-tight">Settings</span>
        </button>

        {/* Settings flyout panel */}
        {settingsOpen && (
          <div
            ref={settingsPanelRef}
            className="animate-pop fixed left-[96px] z-40 w-52 rounded-[12px] border border-line bg-white p-2 shadow-pop"
            style={{ top: settingsTop }}
          >
            <p className="px-3 pb-1 pt-1 font-display text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-400">
              Masters
            </p>
            {SETTINGS_NAV.map((item) => (
              <RailLink key={item.href} item={item} pathname={pathname} dense />
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}

function RailLink({
  item,
  pathname,
  dense,
}: {
  item: NavItem;
  pathname: string;
  dense?: boolean;
}) {
  const active = item.match ? pathname.startsWith(item.match) : pathname === item.href;
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cx(
        "press group flex flex-col items-center gap-1 rounded-[8px] px-1 py-2 text-center",
        active ? "text-brand-600" : "text-ink-600 hover:text-ink-900",
      )}
    >
      <span
        className={cx(
          "flex items-center justify-center rounded-[8px] border transition-all duration-[180ms]",
          dense ? "size-8" : "size-9",
          active
            ? "border-brand-200 bg-brand-50 text-brand-600 shadow-[0_0_0_3px_var(--color-brand-50)]"
            : "border-line bg-white group-hover:border-ink-300 group-hover:bg-line-soft",
        )}
      >
        <Icon size={dense ? 16 : 18} />
      </span>
      <span
        className={cx(
          "font-display font-medium leading-tight",
          dense ? "text-[10px]" : "text-[11px]",
        )}
      >
        {item.label}
      </span>
    </Link>
  );
}

/* ============================================================
   TOPBAR
   ============================================================ */

function Topbar() {
  return (
    <header className="no-print sticky top-0 z-20 flex h-14 shrink-0 items-center gap-4 border-b border-line bg-white px-5">
      <Link href="/resumes" className="flex items-center gap-2 md:hidden" aria-label="Home">
        <BrandMark size={26} />
      </Link>
      <div className="flex-1" />
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Notifications, 3 unread"
          className="press relative flex size-9 items-center justify-center rounded-full text-ink-600 hover:bg-line-soft hover:text-ink-900"
        >
          <IconBell size={18} />
          <span className="absolute right-2 top-2 size-1.5 rounded-full bg-accent-red ring-2 ring-white" />
        </button>
        <button
          type="button"
          aria-label="Messages"
          className="press flex size-9 items-center justify-center rounded-full text-ink-600 hover:bg-line-soft hover:text-ink-900"
        >
          <IconMail size={18} />
        </button>
        <div className="mx-1 h-6 w-px bg-line" />
        <AccountMenu />
      </div>
    </header>
  );
}

/* The signed-in user, and the only way out of the app. */
function AccountMenu() {
  const { user } = useSessionUser();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const email = user?.email ?? "";
  const label = user?.name ?? "Signed out";
  const role = user?.role || "Shared workspace";
  // Initials from the recorded name, so the badge reads like a person.
  const badge =
    label
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "--";

  async function signOut() {
    setSigningOut(true);
    try {
      await supabaseBrowser().auth.signOut();
    } finally {
      // A full navigation, so no stale data survives in memory.
      window.location.assign("/login");
    }
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="press flex items-center gap-2 rounded-full py-1 pl-1 pr-2 hover:bg-line-soft"
      >
        <span className="flex size-8 items-center justify-center rounded-full bg-brand-100 font-display text-xs font-semibold text-brand-700">
          {badge}
        </span>
        <span className="hidden max-w-[160px] text-left sm:block">
          <span className="block truncate font-display text-[13px] font-semibold leading-tight text-ink-900">
            {label}
          </span>
          <span className="block truncate text-[11px] leading-tight text-ink-500">
            {user ? role : "Not signed in"}
          </span>
        </span>
        <IconChevronDown size={14} className="text-ink-500" />
      </button>

      {open && (
        <div
          role="menu"
          className="animate-fade absolute right-0 top-11 z-50 w-60 overflow-hidden rounded-[8px] border border-line bg-white shadow-[0_12px_28px_rgba(16,24,40,0.14)]"
        >
          <div className="border-b border-line px-3 py-2.5">
            <p className="truncate font-display text-[13px] font-semibold text-ink-900">
              {email || "Not signed in"}
            </p>
            <p className="mt-0.5 text-[11px] text-ink-500">
              Signed in to the shared Supabase workspace
            </p>
          </div>
          <button
            type="button"
            role="menuitem"
            disabled={signingOut}
            onClick={() => void signOut()}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-ink-700 hover:bg-line-soft hover:text-ink-900 disabled:opacity-60"
          >
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      )}
    </div>
  );
}

/* ============================================================
   PAGE HEADER — white band under the topbar
   ============================================================ */

export function PageHeader({
  title,
  subtitle,
  backHref,
  actions,
}: {
  title: string;
  subtitle?: string;
  backHref?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="no-print border-b border-line bg-white px-5 py-4">
      <div className="flex flex-wrap items-start gap-4">
        {backHref && (
          <Link
            href={backHref}
            aria-label="Go back"
            className="press mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-line text-ink-600 hover:border-ink-300 hover:bg-line-soft hover:text-ink-900"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M19 12H5M11 6l-6 6 6 6"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </Link>
        )}
        <div className="min-w-[180px] flex-1">
          <h1 className="font-display text-xl font-semibold tracking-[-0.02em] text-ink-900">
            {title}
          </h1>
          {subtitle && <p className="mt-1 text-sm text-ink-500">{subtitle}</p>}
        </div>
        {actions && (
          <div className="flex min-w-0 flex-wrap items-center gap-2 sm:shrink-0">{actions}</div>
        )}
      </div>
    </div>
  );
}

/* ============================================================
   TOASTS
   ============================================================ */

function ToastStack() {
  const { toasts, dismissToast } = useStore();
  if (toasts.length === 0) return null;
  return (
    <div
      className="no-print pointer-events-none fixed bottom-6 right-6 z-[60] flex w-[calc(100vw-48px)] max-w-sm flex-col gap-2"
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="animate-slide-up pointer-events-auto flex items-start gap-3 rounded-[8px] border border-line bg-white p-4 shadow-pop"
        >
          <span
            className={cx(
              "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full",
              t.tone === "success" && "bg-success-bg text-success-fg",
              t.tone === "danger" && "bg-danger-soft text-danger",
              t.tone === "info" && "bg-brand-50 text-brand-600",
            )}
          >
            {t.tone === "success" ? (
              <IconCheck size={14} strokeWidth={2.4} />
            ) : t.tone === "danger" ? (
              <IconAlert size={14} />
            ) : (
              <IconInfo size={14} />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-sm font-semibold text-ink-900">{t.title}</p>
            {t.detail && <p className="mt-0.5 text-[13px] leading-snug text-ink-600">{t.detail}</p>}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            className="press flex size-6 shrink-0 items-center justify-center rounded-full text-ink-400 hover:bg-line-soft hover:text-ink-700"
          >
            <IconClose size={13} />
          </button>
        </div>
      ))}
    </div>
  );
}

/** Session-scope reminder: data lives in memory only. */
export function MemoryNotice({ className }: { className?: string }) {
  return (
    <p
      className={cx(
        "flex items-center gap-1.5 text-xs text-ink-500",
        className,
      )}
    >
      <IconInfo size={13} className="shrink-0 text-ink-400" />
      Saved to the shared Supabase database — changes stay after a refresh and are
      visible to the whole team.
    </p>
  );
}
