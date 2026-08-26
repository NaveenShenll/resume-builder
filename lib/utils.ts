import type { ID } from "./types";

let seq = 0;
/** Prefixed id generator. These values are primary keys in Postgres, so the
    random part is drawn from crypto when available — two browsers creating a
    record at the same moment must not be able to collide. */
export function uid(prefix = "id"): ID {
  seq += 1;
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 12)
      : Math.random().toString(36).slice(2, 9) + Math.random().toString(36).slice(2, 7);
  return `${prefix}_${seq.toString(36)}${rand}`;
}

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/** "21 Aug 2026" */
export function formatDate(iso: string | null): string {
  if (!iso) return "Not Submitted";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Not Submitted";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

/** "12 Jun 2026, 14:32" */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${formatDate(iso)}, ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
}

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function formatExperience(years: number, months: number): string {
  const y = years > 0 ? `${years} Year${years === 1 ? "" : "s"}` : "";
  const m = months > 0 ? `${months} Month${months === 1 ? "" : "s"}` : "";
  if (!y && !m) return "—";
  return [y, m].filter(Boolean).join(" ");
}

/** The string the Experience row prints. A recruiter-typed label wins, so
    "8+ Years" reads exactly as the company template does. */
export function experienceText(r: {
  experienceLabel?: string;
  experienceYears: number;
  experienceMonths: number;
}): string {
  const label = (r.experienceLabel ?? "").trim();
  if (label) return label;
  return formatExperience(r.experienceYears, r.experienceMonths);
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

/** Stable avatar tint from a name — no random colours between renders. */
const AVATAR_TINTS = [
  "bg-brand-100 text-brand-700",
  "bg-emerald-100 text-emerald-700",
  "bg-amber-100 text-amber-700",
  "bg-violet-100 text-violet-700",
  "bg-rose-100 text-rose-700",
  "bg-cyan-100 text-cyan-700",
];
export function avatarTint(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i += 1) h = (h * 31 + name.charCodeAt(i)) % 997;
  return AVATAR_TINTS[h % AVATAR_TINTS.length]!;
}

/** Case- and space-insensitive key used to block duplicate master skills. */
export function normalizeKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function matches(haystack: string, needle: string): boolean {
  if (!needle.trim()) return true;
  return normalizeKey(haystack).includes(normalizeKey(needle));
}

export function move<T>(list: T[], from: number, to: number): T[] {
  const next = list.slice();
  const [item] = next.splice(from, 1);
  if (item !== undefined) next.splice(to, 0, item);
  return next;
}

export function bytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export const EXPERIENCE_BANDS = [
  { id: "0-2", label: "0-2 Years", min: 0, max: 2.99 },
  { id: "3-5", label: "3-5 Years", min: 3, max: 5.99 },
  { id: "6-8", label: "6-8 Years", min: 6, max: 8.99 },
  { id: "9+", label: "9+ Years", min: 9, max: 99 },
] as const;

export function inBand(years: number, months: number, bandId: string): boolean {
  const band = EXPERIENCE_BANDS.find((b) => b.id === bandId);
  if (!band) return true;
  const total = years + months / 12;
  return total >= band.min && total <= band.max;
}

export type DatePreset = "any" | "today" | "week" | "month" | "custom";

export function inDateRange(
  iso: string | null,
  preset: DatePreset,
  from: string,
  to: string,
): boolean {
  if (preset === "any") return true;
  if (!iso) return false;
  const d = new Date(iso);
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (preset === "today") return d >= startOfDay;
  if (preset === "week") {
    const day = (startOfDay.getDay() + 6) % 7; // Monday-first
    const monday = new Date(startOfDay);
    monday.setDate(startOfDay.getDate() - day);
    return d >= monday;
  }
  if (preset === "month") {
    return d >= new Date(now.getFullYear(), now.getMonth(), 1);
  }
  if (preset === "custom") {
    if (from && d < new Date(from)) return false;
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      if (d > end) return false;
    }
    return true;
  }
  return true;
}
