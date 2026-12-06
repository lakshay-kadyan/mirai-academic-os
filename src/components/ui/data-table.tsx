"use client";
import { useMemo, useState, type ReactNode } from "react";
import { ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { EmptyState, Skeleton } from "./index";

export interface Column<T> {
  key: string;
  header: string;
  render?: (r: T) => ReactNode;
  sort?: (r: T) => string | number;
  className?: string;
  align?: "right";
}

export function DataTable<T extends { id: string }>({
  rows,
  columns,
  searchText,
  pageSize = 8,
  onRowClick,
  toolbar,
  emptyTitle = "No records match",
  emptyHint = "Try adjusting your search or filter.",
  emptyAction,
  loading = false,
  rowLabel,
}: {
  rows: T[];
  columns: Column<T>[];
  searchText?: (r: T) => string;
  pageSize?: number;
  onRowClick?: (r: T) => void;
  toolbar?: ReactNode;
  emptyTitle?: string;
  emptyHint?: string;
  emptyAction?: ReactNode;
  loading?: boolean;
  rowLabel?: (r: T) => string;
}) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [page, setPage] = useState(0);

  const data = useMemo(() => {
    let r = rows;
    if (q && searchText) {
      const needle = q.toLowerCase();
      r = r.filter((x) => searchText(x).toLowerCase().includes(needle));
    }
    const col = columns.find((c) => c.key === sort?.key);
    if (sort && col?.sort) {
      const f = col.sort;
      r = [...r].sort((a, b) => {
        const x = f(a),
          y = f(b);
        return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
      });
    }
    return r;
  }, [rows, q, sort, columns, searchText]);

  const pages = Math.max(1, Math.ceil(data.length / pageSize));
  const cur = Math.min(page, pages - 1);
  const slice = data.slice(cur * pageSize, cur * pageSize + pageSize);

  return (
    <div>
      {(searchText || toolbar) && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
          {searchText && (
            <label className="relative min-w-[180px] flex-1 sm:max-w-xs">
              <span className="sr-only">Search table</span>
              <Search
                className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-text-3"
                strokeWidth={1.75}
              />
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(0);
                }}
                placeholder="Search…"
                className="h-9 w-full rounded-[var(--radius-md)] border border-line bg-panel-2 pl-8 pr-3 text-sm text-text-1 placeholder:text-text-3 transition-[border-color,box-shadow] duration-[var(--dur-instant)] focus:border-accent focus:bg-panel focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
              />
            </label>
          )}
          <div className="ml-auto flex flex-wrap items-center gap-2">{toolbar}</div>
        </div>
      )}

      <div className="max-h-[540px] overflow-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="sticky top-0 z-10 bg-panel-2/95 backdrop-blur-[4px]">
            <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-text-3">
              {columns.map((c) => {
                const active = sort?.key === c.key;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    aria-sort={
                      active ? (sort.dir === 1 ? "ascending" : "descending") : undefined
                    }
                    className={cn("px-4 py-2.5 font-semibold", c.align === "right" && "text-right")}
                  >
                    {c.sort ? (
                      <button
                        type="button"
                        className={cn(
                          "inline-flex items-center gap-1 uppercase tracking-wider transition-colors duration-[var(--dur-instant)] hover:text-text-1",
                          active && "text-text-1"
                        )}
                        onClick={() =>
                          setSort((s) =>
                            s?.key === c.key
                              ? s.dir === 1
                                ? { key: c.key, dir: -1 }
                                : null
                              : { key: c.key, dir: 1 }
                          )
                        }
                      >
                        {c.header}
                        {active ? (
                          <ArrowUp
                            className={cn(
                              "h-3 w-3 text-accent-text transition-transform duration-[var(--dur-fast)] ease-[var(--ease-standard)]",
                              sort.dir === -1 && "rotate-180"
                            )}
                            strokeWidth={2}
                          />
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-40" strokeWidth={1.75} />
                        )}
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {loading &&
              Array.from({ length: Math.min(pageSize, 5) }).map((_, idx) => (
                <tr key={`sk-${idx}`} className="border-b border-line last:border-0">
                  {columns.map((c) => (
                    <td key={c.key} className="px-4 py-3">
                      <Skeleton className="h-4 w-24" />
                    </td>
                  ))}
                </tr>
              ))}
            {!loading &&
              slice.map((r) => (
                <tr
                  key={r.id}
                  onClick={onRowClick ? () => onRowClick(r) : undefined}
                  onKeyDown={
                    onRowClick
                      ? (e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onRowClick(r);
                          }
                        }
                      : undefined
                  }
                  tabIndex={onRowClick ? 0 : undefined}
                  aria-label={onRowClick ? rowLabel?.(r) : undefined}
                  className={cn(
                    "border-b border-line transition-colors duration-[var(--dur-instant)] last:border-0 hover:bg-panel-2/60",
                    onRowClick && "cursor-pointer focus-visible:bg-panel-2"
                  )}
                >
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      className={cn(
                        "px-4 py-3 align-middle text-text-2",
                        c.align === "right" && "text-right tabular-nums",
                        c.className
                      )}
                    >
                      {c.render
                        ? c.render(r)
                        : String((r as Record<string, unknown>)[c.key] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
        {!loading && !slice.length && (
          <EmptyState
            title={emptyTitle}
            hint={emptyHint}
            action={
              emptyAction ??
              (q ? (
                <button
                  type="button"
                  onClick={() => setQ("")}
                  className="text-xs font-medium text-accent-text hover:underline"
                >
                  Clear search
                </button>
              ) : undefined)
            }
          />
        )}
      </div>

      {data.length > pageSize && (
        <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-xs text-text-3">
          <span className="tabular-nums">
            {cur * pageSize + 1}–{Math.min(data.length, (cur + 1) * pageSize)} of {data.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous page"
              disabled={cur === 0}
              onClick={() => setPage(cur - 1)}
              className="rounded-[var(--radius-sm)] p-1.5 text-text-2 transition-colors hover:bg-panel-2 disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <span className="px-1 tabular-nums">
              Page {cur + 1} / {pages}
            </span>
            <button
              type="button"
              aria-label="Next page"
              disabled={cur >= pages - 1}
              onClick={() => setPage(cur + 1)}
              className="rounded-[var(--radius-sm)] p-1.5 text-text-2 transition-colors hover:bg-panel-2 disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
