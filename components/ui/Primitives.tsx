"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { cx } from "@/lib/utils";
import {
  IconCheck,
  IconChevronDown,
  IconClose,
  IconSearch,
} from "./Icon";

/* ============================================================
   BUTTON
   Every interactive control is at least 40px tall (36px for the
   compact size used inside dense table rows, where the hit area
   is padded out by the surrounding cell).
   ============================================================ */

type ButtonTone = "primary" | "secondary" | "ghost" | "danger" | "outline-brand";
type ButtonSize = "sm" | "md" | "lg";

const TONE: Record<ButtonTone, string> = {
  primary:
    "bg-brand-600 text-white border border-brand-600 hover:bg-brand-700 hover:border-brand-700 shadow-[0_1px_2px_rgba(16,24,40,0.08)]",
  secondary:
    "bg-white text-ink-700 border border-line hover:bg-line-soft hover:text-ink-900",
  "outline-brand":
    "bg-white text-brand-600 border border-brand-600 hover:bg-brand-50",
  ghost: "bg-transparent text-ink-600 border border-transparent hover:bg-line-soft hover:text-ink-900",
  danger: "bg-danger text-white border border-danger hover:bg-red-700 hover:border-red-700",
};

const SIZE: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-[13px] gap-1",
  md: "h-10 px-4 text-sm gap-1",
  lg: "h-11 px-6 text-sm gap-2",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: ButtonTone;
  size?: ButtonSize;
  icon?: ReactNode;
  iconRight?: ReactNode;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { tone = "secondary", size = "md", icon, iconRight, loading, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        "press inline-flex items-center justify-center rounded-[6px] font-display font-medium whitespace-nowrap",
        "disabled:pointer-events-none disabled:opacity-45",
        TONE[tone],
        SIZE[size],
        className,
      )}
      {...rest}
    >
      {loading ? (
        <span
          className="mr-1 size-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      ) : (
        icon
      )}
      {children}
      {iconRight}
    </button>
  );
});

/* ============================================================
   ICON BUTTON — 32px visual, 40px hit target via padding box
   ============================================================ */

type IconTone = "neutral" | "brand" | "danger" | "solid";

/* Each tone declares its own background. The base class must not also set
   one: two same-rank bg utilities on one element resolve by stylesheet
   order, not class order, so the winner would be unpredictable. */
const ICON_TONE: Record<IconTone, string> = {
  neutral:
    "border-line bg-white text-ink-500 hover:border-ink-300 hover:bg-line-soft hover:text-ink-800",
  brand: "border-brand-200 bg-white text-brand-600 hover:border-brand-400 hover:bg-brand-50",
  danger: "border-danger-line bg-white text-danger hover:border-danger hover:bg-danger-soft",
  solid: "border-brand-600 bg-brand-600 text-white hover:border-brand-700 hover:bg-brand-700",
};

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  tone?: IconTone;
  size?: 28 | 32 | 36;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, tone = "neutral", size = 32, className, children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      title={label}
      aria-label={label}
      className={cx(
        "press inline-flex shrink-0 items-center justify-center rounded-full border",
        "disabled:pointer-events-none disabled:opacity-40",
        ICON_TONE[tone],
        size === 28 ? "size-7" : size === 32 ? "size-8" : "size-9",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});

/* ============================================================
   FIELD WRAPPER — label is always visible, never a placeholder
   ============================================================ */

export function Field({
  label,
  required,
  hint,
  error,
  htmlFor,
  className,
  children,
  action,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={cx("flex min-w-0 flex-col gap-1", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label
          htmlFor={htmlFor}
          className="font-display text-[13px] font-medium text-ink-800"
        >
          {label}
          {required && (
            <span className="ml-0.5 text-danger" aria-hidden="true">
              *
            </span>
          )}
        </label>
        {action}
      </div>
      {children}
      {error ? (
        <p className="flex items-center gap-1 text-xs text-danger">{error}</p>
      ) : hint ? (
        <p className="text-xs text-ink-500">{hint}</p>
      ) : null}
    </div>
  );
}

/* ============================================================
   INPUT / TEXTAREA / SELECT
   ============================================================ */

const CONTROL =
  "w-full rounded-[6px] border bg-white px-3 text-sm text-ink-900 transition-colors duration-[120ms] " +
  "placeholder:text-ink-400 hover:border-ink-300 focus:border-brand-500 focus:outline-none " +
  "focus:ring-2 focus:ring-brand-600/25 disabled:bg-line-soft disabled:text-ink-400";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  function Input({ className, invalid, ...rest }, ref) {
    return (
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cx(CONTROL, "h-10", invalid ? "border-danger" : "border-line", className)}
        {...rest}
      />
    );
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, rows = 4, ...rest }, ref) {
    return (
      <textarea
        ref={ref}
        rows={rows}
        className={cx(CONTROL, "resize-y border-line py-2 leading-relaxed", className)}
        {...rest}
      />
    );
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...rest }, ref) {
    return (
      <div className="relative">
        <select
          ref={ref}
          className={cx(
            CONTROL,
            "h-10 appearance-none border-line pr-9",
            className,
          )}
          {...rest}
        >
          {children}
        </select>
        <IconChevronDown
          size={16}
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-500"
        />
      </div>
    );
  },
);

/* ============================================================
   SEARCH INPUT
   ============================================================ */

export function SearchInput({
  value,
  onValueChange,
  placeholder = "Search",
  className,
  autoFocus,
  label,
}: {
  value: string;
  onValueChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
  label?: string;
}) {
  const id = useId();
  return (
    <div className={cx("relative", className)}>
      <label htmlFor={id} className="sr-only">
        {label ?? placeholder}
      </label>
      <IconSearch
        size={16}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"
      />
      <input
        id={id}
        type="search"
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onValueChange(e.target.value)}
        placeholder={placeholder}
        className={cx(CONTROL, "h-10 border-line pl-9", value && "pr-9")}
      />
      {value && (
        <button
          type="button"
          onClick={() => onValueChange("")}
          aria-label="Clear search"
          className="press absolute right-2 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-ink-400 hover:bg-line-soft hover:text-ink-700"
        >
          <IconClose size={14} />
        </button>
      )}
    </div>
  );
}

/* ============================================================
   CHECKBOX
   ============================================================ */

export function Checkbox({
  checked,
  onChange,
  label,
  className,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <label
      className={cx(
        "group inline-flex cursor-pointer items-start gap-2 text-sm text-ink-700",
        disabled && "cursor-not-allowed opacity-50",
        className,
      )}
    >
      <span className="relative mt-px flex size-[18px] shrink-0 items-center justify-center">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="peer absolute inset-0 size-full cursor-inherit appearance-none rounded-[4px] border border-ink-300 bg-white transition-colors duration-[120ms] checked:border-brand-600 checked:bg-brand-600 hover:border-brand-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        />
        <IconCheck
          size={12}
          className="pointer-events-none relative scale-0 text-white opacity-0 transition-all duration-[120ms] peer-checked:scale-100 peer-checked:opacity-100"
          strokeWidth={3}
        />
      </span>
      <span className="min-w-0">{label}</span>
    </label>
  );
}

/* ============================================================
   PILL / CHIP / BADGE
   ============================================================ */

export function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    Submitted: "bg-success-bg text-success-fg",
    Completed: "bg-success-bg text-success-fg",
    Ready: "bg-brand-50 text-brand-700",
    Draft: "bg-line-soft text-ink-600",
    Archived: "bg-warn-bg text-warn-fg",
    Active: "bg-success-bg text-success-fg",
    Inactive: "bg-line-soft text-ink-600",
  };
  return (
    <span
      className={cx(
        "inline-flex h-6 items-center whitespace-nowrap rounded-full px-2.5 font-display text-xs font-medium",
        map[status] ?? "bg-line-soft text-ink-600",
      )}
    >
      {status}
    </span>
  );
}

export function Chip({
  children,
  onRemove,
  tone = "brand",
  dragHandle,
  className,
}: {
  children: ReactNode;
  onRemove?: () => void;
  tone?: "brand" | "neutral";
  dragHandle?: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "animate-pop inline-flex h-7 min-w-0 max-w-full items-center gap-1 rounded-[6px] px-2 font-display text-xs font-medium",
        tone === "brand"
          ? "bg-brand-600 text-white"
          : "border border-line bg-white text-ink-700",
        className,
      )}
    >
      {dragHandle}
      <span className="truncate">{children}</span>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${typeof children === "string" ? children : "item"}`}
          className={cx(
            "press -mr-0.5 flex size-5 shrink-0 items-center justify-center rounded",
            tone === "brand" ? "hover:bg-white/25" : "hover:bg-line-soft",
          )}
        >
          <IconClose size={11} strokeWidth={2.2} />
        </button>
      )}
    </span>
  );
}

/* ============================================================
   CARD / SECTION
   ============================================================ */

export function Card({
  children,
  className,
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <div
      className={cx(
        "rounded-[8px] border border-line bg-white shadow-card",
        padded && "p-6",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Collapsible band, matching the grey section headers in the sample UI. */
export function SectionBand({
  title, subtitle, open, onToggle, actions, children, className, tone = "grey",
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  open: boolean;
  onToggle: () => void;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
  tone?: "grey" | "white";
}) {
  const id = useId();
  return (
    <div
      className={cx(
        "overflow-hidden rounded-[8px] border transition-colors duration-[180ms]",
        open ? "border-brand-400" : "border-line",
        className,
      )}
    >
      <div
        className={cx(
          "flex items-center gap-3 px-4 py-3",
          tone === "grey" ? "bg-line-soft" : "bg-white",
        )}
      >
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={id}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <span className="min-w-0">
            <span className="block truncate font-display text-sm font-semibold text-ink-900">
              {title}
            </span>
            {subtitle && (
              <span className="mt-0.5 block truncate text-xs text-ink-500">{subtitle}</span>
            )}
          </span>
        </button>
        <div className="flex shrink-0 items-center gap-2">
          {actions}
          <IconButton
            label={open ? "Collapse section" : "Expand section"}
            tone={open ? "solid" : "neutral"}
            onClick={onToggle}
            aria-expanded={open}
            aria-controls={id}
          >
            <IconChevronDown
              size={16}
              className={cx("transition-transform duration-[180ms]", open && "rotate-180")}
            />
          </IconButton>
        </div>
      </div>
      {open && children && (
        <div id={id} className="animate-fade border-t border-line bg-white p-4">
          {children}
        </div>
      )}
    </div>
  );
}

/* ============================================================
   EMPTY STATE
   ============================================================ */

export function EmptyState({
  title,
  detail,
  action,
  compact,
}: {
  title: string;
  detail?: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={cx(
        "animate-fade flex flex-col items-center justify-center text-center",
        compact ? "gap-2 px-4 py-8" : "gap-3 px-6 py-16",
      )}
    >
      <svg
        width={compact ? 48 : 72}
        height={compact ? 48 : 72}
        viewBox="0 0 72 72"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M18 12h24l12 12v36H18z"
          fill="#F2F4F8"
          stroke="var(--color-ink-300)"
          strokeWidth="1.6"
        />
        <path d="M42 12v12h12" stroke="var(--color-ink-300)" strokeWidth="1.6" fill="#fff" />
        <path
          d="M28 38l4 4M32 38l-4 4M40 38l4 4M44 38l-4 4"
          stroke="var(--color-ink-400)"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M28 52c2.5-3 5.5-4.5 8-4.5s5.5 1.5 8 4.5"
          stroke="var(--color-ink-400)"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
      <p className={cx("font-display font-medium text-ink-700", compact ? "text-sm" : "text-base")}>
        {title}
      </p>
      {detail && <p className="max-w-sm text-sm text-ink-500">{detail}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/* ============================================================
   MODAL — focus trap, Escape to close, click-outside to close
   ============================================================ */

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = "sm",
  tone = "neutral",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  width?: "sm" | "md" | "lg";
  tone?: "neutral" | "danger";
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && panelRef.current) {
        const nodes = panelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]),[href],input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])',
        );
        if (nodes.length === 0) return;
        const first = nodes[0]!;
        const last = nodes[nodes.length - 1]!;
        if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    const previous = document.activeElement as HTMLElement | null;
    const timer = window.setTimeout(() => {
      panelRef.current
        ?.querySelector<HTMLElement>("[data-autofocus],button,input,select,textarea")
        ?.focus();
    }, 20);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      window.clearTimeout(timer);
      document.body.style.overflow = "";
      previous?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="animate-fade absolute inset-0 bg-ink-900/45 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cx(
          "animate-slide-up relative w-full rounded-[12px] bg-white shadow-pop",
          width === "sm" ? "max-w-md" : width === "md" ? "max-w-xl" : "max-w-3xl",
        )}
      >
        <div className="flex items-start gap-4 p-6 pb-4">
          {tone === "danger" && (
            <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13h10l1-13"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="font-display text-base font-semibold text-ink-900">
              {title}
            </h2>
            {description && <p className="mt-1 text-sm text-ink-600">{description}</p>}
          </div>
          <IconButton label="Close dialog" onClick={onClose} tone="neutral">
            <IconClose size={16} />
          </IconButton>
        </div>
        {children && <div className="max-h-[60vh] overflow-y-auto px-6 pb-2">{children}</div>}
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-line px-6 py-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================
   POPOVER — anchored panel used by the filter and picker menus
   ============================================================ */

export function Popover({
  open,
  onClose,
  children,
  className,
  align = "left",
  strategy = "absolute",
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  align?: "left" | "right";
  /** `fixed` positions the panel against the viewport instead of the parent,
      so it escapes any scrolling ancestor that would otherwise clip it.
      Use it inside `overflow-*` containers — a table wrapper, for instance.
      Panels sized with `w-full` must stay `absolute`. */
  strategy?: "absolute" | "fixed";
}) {
  const ref = useRef<HTMLDivElement>(null);
  /** Stays in the normal tree when the panel is portalled, purely so the
      trigger's position can still be measured. */
  const anchorRef = useRef<HTMLSpanElement>(null);
  /** Measured placement. Null until the panel has been measured. */
  const [placement, setPlacement] = useState<CSSProperties | null>(null);
  /** Absolute panels flip by swapping the anchoring edge, not coordinates. */
  const [flipUp, setFlipUp] = useState(false);
  /** document.body only exists on the client. */
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const fixed = strategy === "fixed";

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  /* Reset between openings so a panel measured at the bottom of the list does
     not open upwards next time it is used near the top. */
  useEffect(() => {
    if (!open) {
      setPlacement(null);
      setFlipUp(false);
    }
  }, [open]);

  const place = useCallback(() => {
    const panel = ref.current;
    // A portalled panel's parent is <body>, so the anchor comes from the
    // marker left behind in the original position.
    const anchor = fixed ? anchorRef.current?.parentElement : panel?.parentElement;
    if (!panel || !anchor) return;

    const a = anchor.getBoundingClientRect();
    const h = panel.offsetHeight;
    const w = panel.offsetWidth;
    const GAP = 8;
    const EDGE = 8;

    // Flip up only when below does not fit AND above actually does. Flipping
    // a tall panel into a shorter gap would just clip the other end instead.
    const below = window.innerHeight - a.bottom;
    const above = a.top;
    const up = below < h + GAP && above >= h + GAP;

    if (!fixed) {
      setFlipUp(up);
      return;
    }

    const next: CSSProperties = {
      position: "fixed",
      top: up
        ? Math.max(EDGE, a.top - h - GAP)
        : Math.min(a.bottom + GAP, window.innerHeight - h - EDGE),
    };
    // Keep the panel inside the viewport horizontally as well.
    next.left =
      align === "right"
        ? Math.max(EDGE, Math.min(a.right - w, window.innerWidth - w - EDGE))
        : Math.max(EDGE, Math.min(a.left, window.innerWidth - w - EDGE));
    setPlacement(next);
  }, [align, fixed]);

  /* Measured before paint, so the panel never appears in the wrong spot.
     `capture` catches scrolling of any ancestor, not just the window. */
  useLayoutEffect(() => {
    if (!open) return;
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open, place, mounted]);

  if (!open) return null;

  const panel = (
    <div
      ref={ref}
      // Parked off-screen for the single unmeasured frame, so nothing flashes
      // at the wrong position.
      style={fixed ? (placement ?? { position: "fixed", top: -9999, left: -9999 }) : undefined}
      className={cx(
        "animate-slide-up rounded-[8px] border border-line bg-white shadow-pop",
        fixed ? "z-[60]" : "absolute z-40",
        !fixed && (flipUp ? "bottom-[calc(100%+8px)]" : "top-[calc(100%+8px)]"),
        !fixed && (align === "right" ? "right-0" : "left-0"),
        className,
      )}
    >
      {children}
    </div>
  );

  if (!fixed) return panel;

  /* Portalled to <body> on purpose. `position: fixed` resolves against the
     nearest ancestor with a transform, filter or containment — a table row
     picks up an identity transform from its utility classes, which was
     shifting this panel by the row's offset. Escaping the tree removes that
     class of bug entirely, along with any overflow clipping. */
  return (
    <>
      <span ref={anchorRef} aria-hidden="true" className="hidden" />
      {mounted ? createPortal(panel, document.body) : null}
    </>
  );
}

/* ============================================================
   TOGGLE
   ============================================================ */

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx(
        "press relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-[180ms]",
        checked ? "bg-brand-600" : "bg-ink-300",
      )}
    >
      <span
        className={cx(
          "absolute size-4 rounded-full bg-white shadow-sm transition-transform duration-[180ms]",
          checked ? "translate-x-[18px]" : "translate-x-0.5",
        )}
      />
    </button>
  );
}

/* ============================================================
   TOOLTIP — hover and focus, never hover-only
   ============================================================ */

export function Tooltip({ text, children }: { text: string; children: ReactNode }) {
  const [show, setShow] = useState(false);
  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
      onFocus={() => setShow(true)}
      onBlur={() => setShow(false)}
    >
      {children}
      {show && (
        <span
          role="tooltip"
          className="animate-fade pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-[6px] bg-ink-900 px-2 py-1 text-xs font-medium text-white shadow-pop"
        >
          {text}
        </span>
      )}
    </span>
  );
}
