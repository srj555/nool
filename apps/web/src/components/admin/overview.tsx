"use client";
import { money, isRequestExpired } from "@/lib/client/api";
import type { AdminInsights } from "@/lib/contracts";
import { Stat, STATUS_LABEL, ago, useResource } from "./ui";
import type { WorkspaceProps } from "./workspace";

const STOCK_GOAL = 50;
export const LOW = 2;

export function Overview({ role, dashboard, settings, go }: WorkspaceProps) {
  const insights = useResource<AdminInsights>("/api/admin/insights");
  const orders = role !== "catalogue";
  const waiting = dashboard.requests.filter(
    (r) => r.status === "requested" && !isRequestExpired(r),
  );
  const toPack = dashboard.requests.filter((r) => ["confirmed", "packed"].includes(r.status));
  const lowStock = dashboard.products.flatMap((p) =>
    p.variants
      .filter(
        (v) =>
          v.active !== false &&
          v.fulfilmentMode === "dubai_stock" &&
          v.availableQuantity < LOW &&
          p.status === "published",
      )
      .map((v) => ({ product: p, variant: v })),
  );
  const drafts = dashboard.products.filter((p) => p.status === "draft");
  const funnel = insights.data?.funnel;
  const stock = insights.data?.stock;
  return (
    <div className="ws-stack">
      {settings && !settings.orderingEnabled && (
        <p className="ws-note warn">
          Ordering is paused. Customers can browse but can’t send requests.
          {role === "owner" && (
            <button className="ws-link" onClick={() => go("settings")}>
              Open settings
            </button>
          )}
        </p>
      )}
      <section>
        <h2 className="ws-h2">Needs you now</h2>
        <div className="ws-todo">
          {orders && (
            <button className="ws-todo-item" onClick={() => go("orders", "requested")}>
              <strong>{waiting.length}</strong>
              <span>
                {waiting.length === 1 ? "request waiting for a quote" : "requests waiting for a quote"}
                {waiting[0] && <small>Oldest {ago(waiting.at(-1)!.createdAt)}</small>}
              </span>
            </button>
          )}
          {orders && (
            <button className="ws-todo-item" onClick={() => go("orders", "active")}>
              <strong>{toPack.length}</strong>
              <span>confirmed orders to pack or send</span>
            </button>
          )}
          <button className="ws-todo-item" onClick={() => go("stock", "low")}>
            <strong>{lowStock.length}</strong>
            <span>
              sizes with 1 left or sold out
              {lowStock[0] && (
                <small>
                  {lowStock[0].product.name} · {lowStock[0].variant.size}
                </small>
              )}
            </span>
          </button>
          {role !== "operations" && (
            <button className="ws-todo-item" onClick={() => go("products", "draft")}>
              <strong>{drafts.length}</strong>
              <span>draft products not yet live</span>
            </button>
          )}
        </div>
      </section>
      {orders && funnel && (
        <section>
          <h2 className="ws-h2">Last 30 days</h2>
          <div className="ws-funnel">
            {[
              ["Requests", funnel.requests30d],
              ["Opened WhatsApp", funnel.whatsappOpened30d],
              ["Quoted", funnel.quoted30d],
              ["Confirmed", funnel.confirmed30d],
              ["Delivered", funnel.delivered30d],
            ].map(([label, value], index, all) => {
              const top = Math.max(1, Number(all[0][1]));
              return (
                <div key={label} className="ws-funnel-row">
                  <span>{label}</span>
                  <div className="ws-bar">
                    <i style={{ width: `${Math.round((Number(value) / top) * 100)}%` }} />
                  </div>
                  <strong>{value}</strong>
                </div>
              );
            })}
          </div>
          <p className="ws-muted">
            Confirmed value {money(funnel.confirmedValue30dMinor)}. “Opened WhatsApp” counts taps on
            the button, not messages received.
          </p>
        </section>
      )}
      {stock && (
        <section>
          <h2 className="ws-h2">Stock in Dubai</h2>
          <div className="ws-stats">
            <Stat
              label="Units on the shelf"
              value={stock.physicalUnits}
              hint={`Goal for launch: ${STOCK_GOAL}`}
              tone={stock.physicalUnits >= STOCK_GOAL ? "good" : "warn"}
            />
            <Stat label="Held for confirmed orders" value={stock.reservedUnits} />
            <Stat label="Live and sellable" value={stock.sellableUnits} />
            <Stat label="Made-to-order sizes" value={stock.madeToOrderVariants} />
            <Stat label="Active boutiques" value={stock.activeBoutiques} />
          </div>
          <div className="ws-bar big" aria-label={`${stock.physicalUnits} of ${STOCK_GOAL} units`}>
            <i style={{ width: `${Math.min(100, Math.round((stock.physicalUnits / STOCK_GOAL) * 100))}%` }} />
          </div>
        </section>
      )}
      {orders && (
        <section>
          <h2 className="ws-h2">Latest requests</h2>
          <ul className="ws-list">
            {dashboard.requests.slice(0, 5).map((r) => (
              <li key={r.id}>
                <button className="ws-row" onClick={() => go("orders", r.id)}>
                  <span>
                    <strong>{r.reference}</strong>
                    <small>
                      {r.customer.name} · {r.customer.emirate} · {ago(r.createdAt)}
                    </small>
                  </span>
                  <span className={`ws-status ${isRequestExpired(r) ? "expired" : r.status}`}>
                    {isRequestExpired(r) ? "Expired" : STATUS_LABEL[r.status]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
