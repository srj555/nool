"use client";
import { useCallback, useEffect, useState } from "react";
import { api, friendlyError } from "@/lib/client/api";
import type {
  AdminDashboard,
  CommerceSettings,
  StaffRole,
} from "@/lib/contracts";
import { useShop } from "../shop-provider";
import { AuthContent } from "../auth";
import { ROLE_LABEL, useResource, type Mutate } from "./ui";
import { Overview } from "./overview";
import { Orders } from "./orders";
import { Products } from "./products";
import { Stock } from "./stock";
import { Boutiques } from "./boutiques";
import { Team } from "./team";
import { Settings } from "./settings";
import { Activity } from "./activity";

export type Tab =
  | "overview"
  | "orders"
  | "products"
  | "stock"
  | "boutiques"
  | "team"
  | "settings"
  | "activity";
const TABS: { id: Tab; label: string; roles: StaffRole[] }[] = [
  { id: "overview", label: "Today", roles: ["owner", "operations", "catalogue"] },
  { id: "orders", label: "Orders", roles: ["owner", "operations"] },
  { id: "products", label: "Products", roles: ["owner", "catalogue"] },
  { id: "stock", label: "Stock", roles: ["owner", "operations", "catalogue"] },
  { id: "boutiques", label: "Boutiques", roles: ["owner", "catalogue"] },
  { id: "team", label: "Team", roles: ["owner"] },
  { id: "settings", label: "Settings", roles: ["owner"] },
  { id: "activity", label: "Activity", roles: ["owner", "operations", "catalogue"] },
];
export type WorkspaceProps = {
  role: StaffRole;
  dashboard: AdminDashboard;
  settings: CommerceSettings | null;
  busy: boolean;
  mutate: Mutate;
  reload: () => Promise<void>;
  go: (tab: Tab, focus?: string) => void;
  focus: string;
  demo: boolean;
};

export function AdminContent() {
  const { session, sessionLoading, refreshSession, announce, config } = useShop();
  const role = session?.staff?.canAccess ? session.staff.role : null;
  if (sessionLoading && !session)
    return (
      <div className="ws">
        <p className="ws-loading" role="status">Opening the workspace…</p>
      </div>
    );
  if (!role) return <AuthContent admin />;
  return (
    <Workspace
      key={`${session?.user?.id}:${role}`}
      role={role}
      email={session?.user?.email || ""}
      demo={!!config?.demo}
      announce={announce}
      refreshSession={refreshSession}
    />
  );
}

function Workspace({
  role,
  email,
  demo,
  announce,
  refreshSession,
}: {
  role: StaffRole;
  email: string;
  demo: boolean;
  announce: (message: string) => void;
  refreshSession: () => Promise<unknown>;
}) {
  const tabs = TABS.filter((tab) => tab.roles.includes(role));
  const [tab, setTab] = useState<Tab>("overview"),
    [focus, setFocus] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const board = useResource<AdminDashboard>("/api/admin/dashboard");
  const settings = useResource<CommerceSettings>("/api/admin/settings");
  useEffect(() => {
    const fromHash = window.location.hash.slice(1) as Tab;
    if (tabs.some((item) => item.id === fromHash)) setTab(fromHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const go = useCallback((next: Tab, target = "") => {
    setTab(next);
    setFocus(target);
    setError("");
    history.replaceState(null, "", `#${next}`);
    window.scrollTo({ top: 0 });
  }, []);
  const reload = useCallback(async () => {
    await Promise.all([board.reload(), settings.reload()]);
  }, [board, settings]);
  const mutate: Mutate = async (path, body, success, method = "POST") => {
    if (busy) return null;
    setBusy(true);
    setError("");
    try {
      const result = await api<never>(path, { method, body });
      announce(success);
      await board.reload();
      return result;
    } catch (e) {
      const message = friendlyError(e);
      setError(message);
      announce(message);
      return null;
    } finally {
      setBusy(false);
    }
  };
  async function signOut() {
    setBusy(true);
    try {
      await api("/api/auth/logout", { method: "POST", body: {} });
    } catch {
      /* Local sign-out still clears the browser session. */
    }
    await refreshSession();
    setBusy(false);
  }
  const data = board.data;
  const counts: Partial<Record<Tab, number>> = data
    ? {
        orders: data.requests.filter((r) => r.status === "requested").length,
      }
    : {};
  const props: WorkspaceProps | null = data
    ? {
        role,
        dashboard: data,
        settings: settings.data,
        busy,
        mutate,
        reload,
        go,
        focus,
        demo,
      }
    : null;
  return (
    <div className="ws">
      <header className="ws-head">
        <div>
          <p className="ws-eyebrow">
            NOOL workspace · {ROLE_LABEL[role]}
            {demo && <span className="ws-demo-tag">Demo data</span>}
          </p>
          <h1>
            Different hands. <em>One desk.</em>
          </h1>
        </div>
        <div className="ws-head-actions">
          <span className="ws-who">{email}</span>
          <button className="ws-button ghost" onClick={() => void reload()} disabled={busy || board.loading}>
            Refresh
          </button>
          <button className="ws-button ghost" onClick={() => void signOut()} disabled={busy}>
            Sign out
          </button>
        </div>
      </header>
      <nav className="ws-tabs" aria-label="Workspace sections">
        {tabs.map((item) => (
          <button
            key={item.id}
            aria-current={tab === item.id ? "page" : undefined}
            onClick={() => go(item.id)}
          >
            {item.label}
            {!!counts[item.id] && <span className="ws-count">{counts[item.id]}</span>}
          </button>
        ))}
      </nav>
      {(error || board.error) && (
        <p className="ws-alert" role="alert">
          {error || board.error}
        </p>
      )}
      {!props ? (
        <p className="ws-loading" role="status">
          {board.loading ? "Bringing the desk up to date…" : "The desk couldn’t load. Try Refresh."}
        </p>
      ) : (
        <main className="ws-body">
          {tab === "overview" && <Overview {...props} />}
          {tab === "orders" && <Orders {...props} />}
          {tab === "products" && <Products {...props} />}
          {tab === "stock" && <Stock {...props} />}
          {tab === "boutiques" && <Boutiques {...props} />}
          {tab === "team" && <Team {...props} />}
          {tab === "settings" && (
            <Settings {...props} onSaved={(next) => settings.setData(next)} />
          )}
          {tab === "activity" && <Activity {...props} />}
        </main>
      )}
    </div>
  );
}
