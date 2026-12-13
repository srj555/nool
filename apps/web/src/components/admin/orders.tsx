"use client";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { money, dubaiDate, isRequestExpired } from "@/lib/client/api";
import type { ActivityEvent, RequestRecord, RequestStatus } from "@/lib/contracts";
import {
  Chips,
  Empty,
  Search,
  Sheet,
  STATUS_LABEL,
  ago,
  fromFils,
  toFils,
  useResource,
} from "./ui";
import type { WorkspaceProps } from "./workspace";

type Filter = "requested" | "quoted" | "active" | "done" | "closed" | "all";
const GROUPS: Record<Filter, RequestStatus[]> = {
  requested: ["requested"],
  quoted: ["quoted"],
  active: ["confirmed", "packed", "dispatched"],
  done: ["delivered"],
  closed: ["cancelled", "expired"],
  all: [],
};
function statusOf(r: RequestRecord): RequestStatus {
  return isRequestExpired(r) ? "expired" : r.status;
}
/** Customer phone to a wa.me number. UAE local numbers (05x) get the 971 prefix. */
export function customerWhatsapp(phone?: string) {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (/^05\d{8}$/.test(digits)) digits = `971${digits.slice(1)}`;
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
}
function customerMessage(r: RequestRecord) {
  const first = r.customer.name.split(" ")[0];
  const pieces = r.items
    .map((i) => `• ${i.productName} (${i.size}${i.color ? `, ${i.color}` : ""}) × ${i.quantity}`)
    .join("\n");
  if (r.status === "requested")
    return `Hi ${first}, thank you for your NOOL request ${r.reference}.\n${pieces}\nI’m checking availability and delivery to ${r.customer.emirate} now.`;
  if (r.status === "quoted")
    return `Hi ${first}, here’s your NOOL quote for ${r.reference}:\n${pieces}\nPieces ${money(r.subtotalMinor)}, delivery ${money(r.shippingMinor ?? 0)}, total ${money(r.totalMinor ?? r.subtotalMinor)}.\n${r.deliveryNote ?? ""}\nShall I confirm it for you?`;
  if (r.status === "dispatched")
    return `Hi ${first}, your NOOL order ${r.reference} is on its way to you today.`;
  if (r.status === "delivered")
    return `Hi ${first}, I hope you love your pieces from NOOL. Thank you for your order ${r.reference}.`;
  return `Hi ${first}, your NOOL order ${r.reference} is confirmed. Total ${money(r.totalMinor ?? r.subtotalMinor)}. ${r.deliveryNote ?? ""}`;
}

export function Orders(props: WorkspaceProps) {
  const { dashboard, focus } = props;
  const [filter, setFilter] = useState<Filter>("requested"),
    [query, setQuery] = useState(""),
    [openId, setOpenId] = useState("");
  useEffect(() => {
    if (focus in GROUPS) setFilter(focus as Filter);
    else if (focus) {
      setOpenId(focus);
      setFilter("all");
    }
  }, [focus]);
  const counts = useMemo(() => {
    const result = {} as Record<Filter, number>;
    for (const key of Object.keys(GROUPS) as Filter[])
      result[key] = key === "all"
        ? dashboard.requests.length
        : dashboard.requests.filter((r) => GROUPS[key].includes(statusOf(r))).length;
    return result;
  }, [dashboard.requests]);
  const needle = query.trim().toLowerCase();
  const rows = dashboard.requests.filter(
    (r) =>
      (filter === "all" || GROUPS[filter].includes(statusOf(r))) &&
      (!needle ||
        [r.reference, r.customer.name, r.customer.phone, r.customer.email, ...r.items.map((i) => i.productName)]
          .join(" ")
          .toLowerCase()
          .includes(needle)),
  );
  const open = dashboard.requests.find((r) => r.id === openId);
  return (
    <div className="ws-stack">
      <div className="ws-toolbar">
        <Search value={query} onChange={setQuery} placeholder="Search reference, name, phone or piece" />
      </div>
      <Chips<Filter>
        label="Filter orders"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "requested", label: "To quote", count: counts.requested },
          { value: "quoted", label: "Waiting on customer", count: counts.quoted },
          { value: "active", label: "To pack and send", count: counts.active },
          { value: "done", label: "Delivered", count: counts.done },
          { value: "closed", label: "Closed", count: counts.closed },
          { value: "all", label: "All", count: counts.all },
        ]}
      />
      {!rows.length ? (
        <Empty title="Nothing here right now.">New requests from the shop appear under To quote.</Empty>
      ) : (
        <ul className="ws-list">
          {rows.map((r) => (
            <li key={r.id}>
              <button className="ws-row" onClick={() => setOpenId(r.id)}>
                <span>
                  <strong>
                    {r.reference} · {r.customer.name}
                  </strong>
                  <small>
                    {r.items.reduce((n, i) => n + i.quantity, 0)} pieces · {r.customer.emirate} · {ago(r.createdAt)}
                    {r.whatsappOpenedAt ? " · opened WhatsApp" : ""}
                  </small>
                </span>
                <span className="ws-row-end">
                  <strong>{money(r.totalMinor ?? r.subtotalMinor)}</strong>
                  <span className={`ws-status ${statusOf(r)}`}>{STATUS_LABEL[statusOf(r)]}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && <OrderSheet {...props} order={open} onClose={() => setOpenId("")} />}
    </div>
  );
}

function OrderSheet({
  order,
  onClose,
  mutate,
  busy,
  settings,
}: WorkspaceProps & { order: RequestRecord; onClose: () => void }) {
  const activity = useResource<ActivityEvent[]>(`/api/admin/activity/${order.id}`);
  const [accepted, setAccepted] = useState(false),
    [cancelling, setCancelling] = useState(false);
  const status = statusOf(order);
  const base = `/api/admin/requests/${order.id}`;
  const freeOver = settings?.freeDeliveryThresholdMinor ?? 0;
  const suggestedDelivery =
    freeOver > 0 && order.subtotalMinor >= freeOver ? 0 : (settings?.defaultDeliveryMinor ?? 1500);
  const madeToOrder = order.items.filter((i) => i.fulfilmentMode === "made_to_order");
  const longest = Math.max(0, ...madeToOrder.map((i) => i.leadTimeMaxDays ?? 0));
  const suggestedNote = madeToOrder.length
    ? `Made to order: ready in up to ${longest} days, then delivered to ${order.customer.emirate}. We’ll message you before dispatch.`
    : `Delivered to ${order.customer.emirate} within 2 to 3 working days. Cash or card on delivery.`;
  const phone = customerWhatsapp(order.customer.phone);
  const after = async (result: unknown) => {
    if (result) {
      setAccepted(false);
      setCancelling(false);
      await activity.reload();
    }
  };
  async function quote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await after(
      await mutate(
        `${base}/quote`,
        {
          shippingMinor: toFils(form.get("shipping")),
          deliveryNote: String(form.get("note") || "").trim(),
          expectedVersion: order.version,
        },
        "Quote saved. Send it to the customer on WhatsApp.",
      ),
    );
  }
  const move = async (next: RequestStatus, message: string, note = "") =>
    after(await mutate(`${base}/status`, { status: next, expectedVersion: order.version, note }, message));
  return (
    <Sheet title={`${order.reference} · ${order.customer.name}`} eyebrow={STATUS_LABEL[status]} onClose={onClose}>
      <div className="ws-detail">
        <section className="ws-card">
          <h3>Customer</h3>
          <p>
            {order.customer.name} · {order.customer.emirate}
            {order.customer.phone && <><br />{order.customer.phone}</>}
            {order.customer.email && <><br />{order.customer.email}</>}
          </p>
          {phone ? (
            <a
              className="ws-button whatsapp"
              href={`https://wa.me/${phone}?text=${encodeURIComponent(customerMessage(order))}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Message on WhatsApp
            </a>
          ) : (
            <p className="ws-muted">No WhatsApp number given. Use the email above.</p>
          )}
          <p className="ws-muted">
            Requested {dubaiDate(order.createdAt)}
            {order.whatsappOpenedAt
              ? `. Customer tapped Continue in WhatsApp ${ago(order.whatsappOpenedAt)}.`
              : ". Customer hasn’t tapped Continue in WhatsApp."}
          </p>
        </section>
        <section className="ws-card">
          <h3>Pieces</h3>
          <ul className="ws-lines">
            {order.items.map((item) => (
              <li key={item.variantId}>
                <span>
                  <strong>{item.productName}</strong>
                  <small>
                    {item.boutiqueName} · {item.size}
                    {item.color ? ` · ${item.color}` : ""} · {item.sku}
                    <br />
                    {item.fulfilmentMode === "made_to_order"
                      ? `Made to order, ${item.leadTimeMinDays}–${item.leadTimeMaxDays} days`
                      : "From Dubai stock"}
                  </small>
                </span>
                <span>
                  {item.quantity} × {money(item.unitPriceMinor)}
                </span>
              </li>
            ))}
          </ul>
          <dl className="ws-totals">
            <dt>Pieces</dt>
            <dd>{money(order.subtotalMinor)}</dd>
            <dt>Delivery</dt>
            <dd>{order.shippingMinor === null ? "Not quoted yet" : money(order.shippingMinor)}</dd>
            <dt>Total</dt>
            <dd>
              <strong>{money(order.totalMinor ?? order.subtotalMinor)}</strong>
            </dd>
          </dl>
          {order.note && <p className="ws-quote">“{order.note}”</p>}
          {order.deliveryNote && <p className="ws-muted">Delivery: {order.deliveryNote}</p>}
          <p className="ws-muted">Payment is collected on delivery. NOOL doesn’t take card payments online yet.</p>
        </section>
        <section className="ws-card">
          <h3>Next step</h3>
          {status === "requested" && (
            <form onSubmit={quote} className="ws-form">
              <p className="ws-muted">
                Check the pieces are on the shelf, then send the customer a total. Stock isn’t held until you confirm.
              </p>
              <label>
                Delivery charge (AED)
                <input name="shipping" inputMode="decimal" defaultValue={fromFils(suggestedDelivery)} required pattern="\d+(\.\d{1,2})?" />
                {freeOver > 0 && <small>Free over {money(freeOver)} in settings.</small>}
              </label>
              <label>
                Delivery details for the customer
                <textarea name="note" rows={3} defaultValue={suggestedNote} minLength={3} maxLength={500} required />
              </label>
              <button className="ws-button primary" disabled={busy}>
                Save quote
              </button>
            </form>
          )}
          {status === "quoted" && (
            <div className="ws-form">
              <p className="ws-muted">
                Confirm once the customer says yes on WhatsApp. Confirming holds the stock for this order.
              </p>
              <label className="ws-check">
                <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
                The customer accepted {money(order.totalMinor ?? 0)} and the delivery details
              </label>
              <button
                className="ws-button primary"
                disabled={busy || !accepted}
                onClick={async () =>
                  after(
                    await mutate(
                      `${base}/confirm`,
                      { expectedVersion: order.version, customerAccepted: true },
                      "Order confirmed and stock held.",
                    ),
                  )
                }
              >
                Confirm order
              </button>
            </div>
          )}
          {status === "confirmed" && (
            <button className="ws-button primary" disabled={busy} onClick={() => move("packed", "Marked as packed.")}>
              Mark as packed
            </button>
          )}
          {status === "packed" && (
            <button
              className="ws-button primary"
              disabled={busy}
              onClick={() => move("dispatched", "Out for delivery. Stock taken off the shelf.")}
            >
              Hand to delivery
            </button>
          )}
          {status === "dispatched" && (
            <button className="ws-button primary" disabled={busy} onClick={() => move("delivered", "Marked as delivered.")}>
              Mark as delivered
            </button>
          )}
          {["delivered", "cancelled", "expired"].includes(status) && (
            <p className="ws-muted">This order is closed.</p>
          )}
          {["requested", "quoted", "confirmed", "packed"].includes(order.status) && status !== "expired" && (
            <div className="ws-danger-zone">
              {!cancelling ? (
                <button className="ws-link danger" onClick={() => setCancelling(true)}>
                  Cancel this {order.status === "requested" || order.status === "quoted" ? "request" : "order"}
                </button>
              ) : (
                <form
                  className="ws-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void move(
                      "cancelled",
                      "Cancelled. Any held stock is back on sale.",
                      String(new FormData(event.currentTarget).get("reason") || ""),
                    );
                  }}
                >
                  <label>
                    Reason (for the team)
                    <input name="reason" maxLength={500} placeholder="For example: customer changed their mind" />
                  </label>
                  <div className="ws-actions">
                    <button className="ws-button danger" disabled={busy}>
                      Cancel it
                    </button>
                    <button type="button" className="ws-button ghost" onClick={() => setCancelling(false)}>
                      Keep it
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </section>
        <section className="ws-card">
          <h3>History</h3>
          {activity.data?.length ? (
            <ol className="ws-timeline">
              {activity.data.map((event) => (
                <li key={event.id}>
                  <strong>{describe(event)}</strong>
                  <small>
                    {dubaiDate(event.createdAt)}
                    {event.actorEmail ? ` · ${event.actorEmail}` : ""}
                  </small>
                </li>
              ))}
            </ol>
          ) : (
            <p className="ws-muted">{activity.loading ? "Loading…" : "No staff actions yet."}</p>
          )}
        </section>
      </div>
    </Sheet>
  );
}
function describe(event: ActivityEvent) {
  const status = event.action.replace(/^request\./, "") as RequestStatus;
  const note = typeof event.details?.note === "string" && event.details.note ? `: ${event.details.note}` : "";
  if (event.action === "request.created") return "Request received";
  if (event.action === "request.quoted") return "Quote saved";
  if (STATUS_LABEL[status]) return `${STATUS_LABEL[status]}${note}`;
  return event.action;
}
