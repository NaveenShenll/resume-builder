"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { restrictToWindowEdges } from "@dnd-kit/modifiers";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
  rectSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState, type ReactNode } from "react";
import { cx } from "@/lib/utils";
import { IconGrip } from "@/components/ui/Icon";

/* ============================================================
   Drag and drop.

   Pointer and keyboard both work: every handle is a real button,
   so Space picks an item up, arrows move it, Space drops it.
   Drop targets always show an explicit rail, never a guess.
   ============================================================ */

export type DragKind = "source" | "sort";

export interface DragPayload {
  kind: DragKind;
  /** Which list this item belongs to (target lists only). */
  list?: string;
  /** Master record id, for items dragged out of a picker. */
  sourceId?: string;
  label: string;
}

export function DragBoard({
  children,
  onDrop,
  onSort,
  overlayLabel,
}: {
  children: ReactNode;
  /** A picker item was dropped onto a target list. */
  onDrop: (sourceId: string, listId: string, index: number | null) => void;
  /** An item inside a list was reordered. */
  onSort: (listId: string, activeId: string, overId: string) => void;
  overlayLabel?: (payload: DragPayload) => ReactNode;
}) {
  const [active, setActive] = useState<DragPayload | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function handleStart(e: DragStartEvent) {
    setActive((e.active.data.current as DragPayload | undefined) ?? null);
  }

  function handleEnd(e: DragEndEvent) {
    setActive(null);
    const a = e.active.data.current as DragPayload | undefined;
    const over = e.over;
    if (!a || !over) return;

    const overData = over.data.current as (DragPayload & { listId?: string }) | undefined;

    if (a.kind === "source" && a.sourceId) {
      // Dropped on a list container, or on an item inside one.
      const listId =
        (over.data.current as { listId?: string } | undefined)?.listId ??
        overData?.list ??
        String(over.id).replace(/^list:/, "");
      if (listId) onDrop(a.sourceId, listId, null);
      return;
    }

    if (a.kind === "sort" && a.list && String(e.active.id) !== String(over.id)) {
      onSort(a.list, String(e.active.id), String(over.id));
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToWindowEdges]}
      onDragStart={handleStart}
      onDragEnd={handleEnd}
      onDragCancel={() => setActive(null)}
      accessibility={{
        announcements: {
          onDragStart: ({ active: a }) => `Picked up ${describe(a.data.current)}.`,
          onDragOver: ({ active: a, over }) =>
            over ? `${describe(a.data.current)} is over ${describe(over.data.current)}.` : "",
          onDragEnd: ({ active: a, over }) =>
            over
              ? `${describe(a.data.current)} dropped on ${describe(over.data.current)}.`
              : `${describe(a.data.current)} dropped.`,
          onDragCancel: ({ active: a }) => `Dragging ${describe(a.data.current)} cancelled.`,
        },
      }}
    >
      {children}
      <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.2,0.8,0.2,1)" }}>
        {active && (
          <div className="pointer-events-none max-w-[420px] rounded-[8px] border border-brand-400 bg-white px-3 py-2 shadow-drag">
            <span className="flex items-center gap-2 font-display text-[13px] font-medium text-ink-900">
              <IconGrip size={14} className="text-brand-500" />
              <span className="truncate">{overlayLabel?.(active) ?? active.label}</span>
            </span>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

function describe(data: unknown): string {
  const p = data as DragPayload | undefined;
  return p?.label ?? "item";
}

/* ---------------- picker source item ---------------- */

export function DraggableSource({
  id,
  sourceId,
  label,
  children,
  className,
  disabled,
}: {
  id: string;
  sourceId: string;
  label: string;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggableSafe({
    id,
    data: { kind: "source", sourceId, label } satisfies DragPayload,
    disabled,
  });

  return (
    <div
      ref={setNodeRef}
      className={cx(
        "group/src relative rounded-[6px] transition-all duration-[120ms]",
        isDragging && "opacity-35",
        className,
      )}
    >
      <div className="flex items-start gap-1.5">
        <button
          type="button"
          aria-label={`Drag ${label}`}
          className={cx(
            "press mt-1 flex size-6 shrink-0 cursor-grab items-center justify-center rounded text-ink-300",
            "hover:bg-line-soft hover:text-ink-600 active:cursor-grabbing",
            disabled && "pointer-events-none opacity-30",
          )}
          {...attributes}
          {...listeners}
        >
          <IconGrip size={14} />
        </button>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}

// Thin wrapper so the hook name reads clearly at call sites.
function useDraggableSafe(args: Parameters<typeof useDraggable>[0]) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable(args);
  return { attributes, listeners, setNodeRef, isDragging };
}

/* ---------------- drop target ---------------- */

export function DropList({
  listId,
  ids,
  strategy = "vertical",
  children,
  className,
  emptyHint,
  label,
}: {
  listId: string;
  ids: string[];
  strategy?: "vertical" | "grid";
  children: ReactNode;
  className?: string;
  emptyHint?: string;
  label: string;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `list:${listId}`,
    data: { listId, label },
  });

  return (
    <div
      ref={setNodeRef}
      aria-label={label}
      className={cx(
        "relative rounded-[8px] border-2 border-dashed transition-colors duration-[180ms]",
        isOver ? "border-brand-400 bg-brand-50/70" : "border-transparent",
        className,
      )}
    >
      <SortableContext
        items={ids}
        strategy={strategy === "grid" ? rectSortingStrategy : verticalListSortingStrategy}
      >
        {children}
      </SortableContext>
      {ids.length === 0 && (
        <div
          className={cx(
            "flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-[6px] border border-dashed px-4 py-4 text-center transition-colors duration-[180ms]",
            isOver ? "border-brand-400 bg-white" : "border-line bg-line-soft/60",
          )}
        >
          {isOver ? (
            <span className="drag-rail h-0.5 w-32" aria-hidden="true" />
          ) : (
            <p className="text-[13px] text-ink-500">{emptyHint ?? "Drag items here"}</p>
          )}
        </div>
      )}
      {isOver && ids.length > 0 && (
        <span
          className="drag-rail pointer-events-none absolute inset-x-3 bottom-1 h-0.5"
          aria-hidden="true"
        />
      )}
    </div>
  );
}

/* ---------------- sortable item ---------------- */

export function SortableRow({
  id,
  listId,
  label,
  children,
  className,
  handleClassName,
  handleAlign = "start",
}: {
  id: string;
  listId: string;
  label: string;
  children: ReactNode;
  className?: string;
  handleClassName?: string;
  handleAlign?: "start" | "center";
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortableSafe({ id, data: { kind: "sort", list: listId, label } satisfies DragPayload });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cx(
        "group/row relative flex gap-1.5",
        isDragging && "z-10 opacity-45",
        className,
      )}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        aria-label={`Reorder ${label}`}
        className={cx(
          "press flex size-6 shrink-0 cursor-grab items-center justify-center rounded text-ink-300",
          "hover:bg-line-soft hover:text-ink-600 active:cursor-grabbing",
          handleAlign === "start" ? "mt-1" : "self-center",
          handleClassName,
        )}
        {...attributes}
        {...listeners}
      >
        <IconGrip size={14} />
      </button>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Sortable chip — the handle is the chip itself, to keep chips compact. */
export function SortableChip({
  id,
  listId,
  label,
  children,
}: {
  id: string;
  listId: string;
  label: string;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortableSafe({
    id,
    data: { kind: "sort", list: listId, label } satisfies DragPayload,
  });

  return (
    <span
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cx("inline-flex max-w-full", isDragging && "opacity-40")}
      {...attributes}
      {...listeners}
    >
      {children}
    </span>
  );
}

function useSortableSafe(args: Parameters<typeof useSortable>[0]) {
  const s = useSortable(args);
  return {
    attributes: s.attributes,
    listeners: s.listeners,
    setNodeRef: s.setNodeRef,
    setActivatorNodeRef: s.setActivatorNodeRef,
    transform: s.transform,
    transition: s.transition,
    isDragging: s.isDragging,
  };
}
