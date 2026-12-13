"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { api, friendlyError } from "@/lib/client/api";
import type { RequestStatus, StaffRole } from "@/lib/contracts";

export const STATUS_LABEL: Record<RequestStatus, string> = {
  requested: "New request",
  quoted: "Quote sent",
  confirmed: "Confirmed",
  packed: "Packed",
  dispatched: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
  expired: "Expired",
};
export const ROLE_LABEL: Record<StaffRole, string> = {
  owner: "Owner",
  operations: "Orders",
  catalogue: "Catalogue",
};
export const ROLE_HELP: Record<StaffRole, string> = {
  owner: "Everything, including costs, team and settings",
  operations: "Orders and customers, no costs or settings",
  catalogue: "Products, stock and boutiques, no customer details",
};
/** Parses an AED amount typed by staff ("149", "149.50") into fils. */
export function toFils(value: FormDataEntryValue | null | string): number {
  const text = String(value ?? "").trim().replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return Number.NaN;
  return Math.round(Number(text) * 100);
}
export function fromFils(value: number | null | undefined): string {
  if (value === null || value === undefined) return "";
  return (value / 100).toFixed(value % 100 ? 2 : 0);
}
export function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 100);
}
export function ago(value: string) {
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

/** Loads one admin resource and keeps a single in-flight version. */
export function useResource<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    version = useRef(0);
  const load = useCallback(async () => {
    if (!path) return;
    const current = ++version.current;
    setLoading(true);
    setError("");
    try {
      const result = await api<T>(path);
      if (current === version.current) setData(result);
    } catch (e) {
      if (current === version.current) setError(friendlyError(e));
    } finally {
      if (current === version.current) setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    setData(null);
    void load();
    return () => {
      version.current += 1;
    };
  }, [load]);
  return { data, error, loading, reload: load, setData };
}

export type Mutate = <T = unknown>(
  path: string,
  body: unknown,
  success: string,
  method?: string,
) => Promise<T | null>;

export function Sheet({
  title,
  eyebrow,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  eyebrow?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null),
    close = useRef(onClose);
  close.current = onClose;
  // Runs once per opening so typing inside the sheet never moves focus.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close.current();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      previous?.focus();
    };
  }, []);
  return (
    <div className="ws-sheet-backdrop" onClick={onClose}>
      <div
        className={`ws-sheet${wide ? " wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={ref}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="ws-sheet-head">
          <div>
            {eyebrow && <p className="ws-eyebrow">{eyebrow}</p>}
            <h2>{title}</h2>
          </div>
          <button className="ws-icon-button" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className="ws-sheet-body">{children}</div>
      </div>
    </div>
  );
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="ws-empty">
      <h3>{title}</h3>
      {children && <p>{children}</p>}
    </div>
  );
}
export function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: "good" | "warn";
}) {
  return (
    <div className={`ws-stat${tone ? ` ${tone}` : ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {hint && <small>{hint}</small>}
    </div>
  );
}
export function Search({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <input
      className="ws-search"
      type="search"
      value={value}
      placeholder={placeholder}
      aria-label={placeholder}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
export function Chips<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string; count?: number }[];
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div className="ws-chips" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {option.count !== undefined && <span>{option.count}</span>}
        </button>
      ))}
    </div>
  );
}
