"use client";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { money, dubaiDate } from "@/lib/client/api";
import type { AdminInventory, InventoryVariant } from "@/lib/contracts";
import { Chips, Empty, Search, Sheet, Stat, fromFils, toFils, useResource } from "./ui";
import type { WorkspaceProps } from "./workspace";

type Filter = "all" | "low" | "mto" | "hidden";
const REASONS: Record<string, string> = {
  "staff.initial_count": "First count",
  "staff.adjustment": "Count changed",
  "order.confirmed": "Held for an order",
  "order.cancelled": "Order cancelled, released",
  "order.dispatched": "Sent to a customer",
};

export function Stock({ role, focus, mutate, busy }: WorkspaceProps) {
  const inventory = useResource<AdminInventory>("/api/admin/inventory");
  const [filter, setFilter] = useState<Filter>("all"),
    [query, setQuery] = useState(""),
    [counting, setCounting] = useState<InventoryVariant | null>(null),
    [costing, setCosting] = useState<InventoryVariant | null>(null),
    [history, setHistory] = useState(false);
  useEffect(() => {
    if (focus === "low") setFilter("low");
  }, [focus]);
  const variants = useMemo(() => inventory.data?.variants ?? [], [inventory.data]);
  const needle = query.trim().toLowerCase();
  const rows = variants.filter(
    (v) =>
      (filter === "all"
        ? v.active
        : filter === "low"
          ? v.active && v.fulfilmentMode === "dubai_stock" && v.availableQuantity <= 1
          : filter === "mto"
            ? v.active && v.fulfilmentMode === "made_to_order"
            : !v.active) &&
      (!needle || `${v.productName} ${v.boutiqueName} ${v.sku} ${v.size} ${v.color}`.toLowerCase().includes(needle)),
  );
  const shelf = variants.filter((v) => v.active && v.fulfilmentMode === "dubai_stock");
  const units = shelf.reduce((n, v) => n + v.stockOnHand, 0);
  const owner = role === "owner";
  const costed = shelf.filter((v) => v.landedAedMinor);
  const stockValue = shelf.reduce((n, v) => n + v.stockOnHand * v.priceMinor, 0);
  const landedValue = costed.reduce((n, v) => n + v.stockOnHand * (v.landedAedMinor ?? 0), 0);
  const canCount = role !== "operations";
  async function after(result: unknown) {
    if (result) {
      setCounting(null);
      setCosting(null);
      await inventory.reload();
    }
  }
  if (!inventory.data) return <p className="ws-loading">{inventory.error || "Counting the shelves…"}</p>;
  return (
    <div className="ws-stack">
      <div className="ws-stats">
        <Stat label="Units in Dubai" value={units} hint="Goal for launch: 50" tone={units >= 50 ? "good" : "warn"} />
        <Stat label="Held for orders" value={shelf.reduce((n, v) => n + v.reservedQuantity, 0)} />
        <Stat label="Shelf value at retail" value={money(stockValue)} />
        {owner && (
          <Stat
            label="Landed cost of shelf"
            value={costed.length ? money(landedValue) : "Not set"}
            hint={`${costed.length} of ${shelf.length} sizes costed`}
          />
        )}
      </div>
      <div className="ws-toolbar">
        <Search value={query} onChange={setQuery} placeholder="Search product, SKU or size" />
        <button className="ws-button ghost" onClick={() => setHistory(true)}>
          Stock history
        </button>
      </div>
      <Chips<Filter>
        label="Filter stock"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: "On sale" },
          { value: "low", label: "1 left or sold out", count: variants.filter((v) => v.active && v.fulfilmentMode === "dubai_stock" && v.availableQuantity <= 1).length },
          { value: "mto", label: "Made to order" },
          { value: "hidden", label: "Hidden sizes" },
        ]}
      />
      {!rows.length ? (
        <Empty title="Nothing to show." />
      ) : (
        <div className="ws-table-wrap">
          <table className="ws-table ws-stock-table">
            <thead>
              <tr>
                <th>Piece</th>
                <th>Size</th>
                <th className="num">In Dubai</th>
                <th className="num">Held</th>
                <th className="num">Free to sell</th>
                <th className="num">Price</th>
                {owner && <th className="num">Margin</th>}
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((v) => {
                const margin = v.landedAedMinor ? Math.round(((v.priceMinor - v.landedAedMinor) / v.priceMinor) * 100) : null;
                return (
                  <tr key={v.id} className={v.fulfilmentMode === "dubai_stock" && v.availableQuantity <= 0 ? "out" : ""}>
                    <td data-label="Piece">
                      <strong>{v.productName}</strong>
                      <small>
                        {v.boutiqueName} · {v.sku}
                        {v.productStatus !== "published" ? ` · ${v.productStatus}` : ""}
                      </small>
                    </td>
                    <td data-label="Size">
                      {v.size} · {v.color}
                    </td>
                    {v.fulfilmentMode === "made_to_order" ? (
                      <td colSpan={3} data-label="Ships">
                        Made to order, {v.leadTimeMinDays}–{v.leadTimeMaxDays} days
                      </td>
                    ) : (
                      <>
                        <td className="num" data-label="In Dubai">{v.stockOnHand}</td>
                        <td className="num" data-label="Held">{v.reservedQuantity}</td>
                        <td className="num" data-label="Free to sell">
                          <strong>{v.availableQuantity}</strong>
                        </td>
                      </>
                    )}
                    <td className="num" data-label="Price">{money(v.priceMinor)}</td>
                    {owner && (
                      <td className="num" data-label="Margin">
                        <button className="ws-link" onClick={() => setCosting(v)}>
                          {margin === null ? "Add cost" : `${margin}%`}
                        </button>
                      </td>
                    )}
                    <td>
                      {canCount && v.fulfilmentMode === "dubai_stock" && (
                        <button className="ws-button ghost small" onClick={() => setCounting(v)}>
                          Count
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {counting && (
        <Sheet title={`${counting.productName} · ${counting.size}`} eyebrow="Update the count" onClose={() => setCounting(null)}>
          <CountForm variant={counting} busy={busy} onSubmit={async (body) => after(await mutate(`/api/admin/variants/${counting.id}`, body, "Count saved.", "PATCH"))} />
        </Sheet>
      )}
      {costing && (
        <Sheet title={`${costing.productName} · ${costing.size}`} eyebrow="Cost (only owners see this)" onClose={() => setCosting(null)}>
          <CostForm variant={costing} busy={busy} onSubmit={async (body) => after(await mutate(`/api/admin/variants/${costing.id}/cost`, body, "Cost saved."))} />
        </Sheet>
      )}
      {history && (
        <Sheet title="Stock history" eyebrow="Latest 150 movements" onClose={() => setHistory(false)} wide>
          <ol className="ws-timeline">
            {inventory.data.movements.map((m) => (
              <li key={m.id}>
                <strong>
                  {m.sku}: {REASONS[m.reason] ?? m.reason}
                  {m.delta ? ` (${m.delta > 0 ? "+" : ""}${m.delta} on shelf)` : ""}
                  {m.reservedDelta ? ` (${m.reservedDelta > 0 ? "+" : ""}${m.reservedDelta} held)` : ""}
                </strong>
                <small>
                  {dubaiDate(m.createdAt)}
                  {m.actorEmail ? ` · ${m.actorEmail}` : ""}
                </small>
              </li>
            ))}
          </ol>
        </Sheet>
      )}
    </div>
  );
}

function CountForm({
  variant,
  busy,
  onSubmit,
}: {
  variant: InventoryVariant;
  busy: boolean;
  onSubmit: (body: Record<string, unknown>) => Promise<void>;
}) {
  const [count, setCount] = useState(variant.stockOnHand);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void onSubmit({
      expectedStockOnHand: variant.stockOnHand,
      stockOnHand: count,
      reason: String(form.get("reason") || "").trim(),
    });
  }
  return (
    <form className="ws-form" onSubmit={submit}>
      <p className="ws-muted">
        Count what’s on the shelf now, including pieces held for orders ({variant.reservedQuantity} held).
      </p>
      <div className="ws-stepper">
        <button type="button" onClick={() => setCount((n) => Math.max(variant.reservedQuantity, n - 1))} aria-label="One less">
          −
        </button>
        <input
          type="number"
          min={variant.reservedQuantity}
          max={100000}
          value={count}
          onChange={(e) => setCount(Math.max(0, Number(e.target.value)))}
          aria-label="Units on the shelf"
        />
        <button type="button" onClick={() => setCount((n) => n + 1)} aria-label="One more">
          +
        </button>
      </div>
      <p className="ws-muted">
        {count === variant.stockOnHand ? "No change yet." : `${count > variant.stockOnHand ? "+" : ""}${count - variant.stockOnHand} from ${variant.stockOnHand}.`}
      </p>
      <label>
        Reason
        <select name="reason" required defaultValue="">
          <option value="" disabled>
            Choose a reason
          </option>
          <option>New delivery from Kerala</option>
          <option>Shelf count correction</option>
          <option>Damaged or not sellable</option>
          <option>Returned by a customer</option>
          <option>Taken for a photo shoot</option>
        </select>
      </label>
      <button className="ws-button primary" disabled={busy || count === variant.stockOnHand}>
        Save count
      </button>
    </form>
  );
}

function CostForm({
  variant,
  busy,
  onSubmit,
}: {
  variant: InventoryVariant;
  busy: boolean;
  onSubmit: (body: Record<string, unknown>) => Promise<void>;
}) {
  const [currency, setCurrency] = useState<"INR" | "AED">(variant.wholesaleCurrency ?? "INR");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const landed = String(form.get("landed") || "").trim();
    void onSubmit({
      currency,
      wholesaleMinor: toFils(form.get("wholesale")),
      landedAedMinor: landed ? toFils(landed) : null,
    });
  }
  return (
    <form className="ws-form" onSubmit={submit}>
      <div className="ws-inline">
        <label>
          Paid to the boutique
          <input name="wholesale" inputMode="decimal" defaultValue={fromFils(variant.wholesaleMinor)} required pattern="\d+(\.\d{1,2})?" />
        </label>
        <label>
          Currency
          <select value={currency} onChange={(e) => setCurrency(e.target.value as "INR" | "AED")}>
            <option value="INR">INR</option>
            <option value="AED">AED</option>
          </select>
        </label>
      </div>
      <label>
        Landed cost in Dubai (AED)
        <input name="landed" inputMode="decimal" defaultValue={fromFils(variant.landedAedMinor)} pattern="\d+(\.\d{1,2})?" />
        <small>Include freight, duty and packaging per piece. Margin uses this number.</small>
      </label>
      <p className="ws-muted">Sells for {money(variant.priceMinor)}. Only owners can see costs.</p>
      <button className="ws-button primary" disabled={busy}>
        Save cost
      </button>
    </form>
  );
}
