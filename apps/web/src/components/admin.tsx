"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  api,
  friendlyError,
  money,
  isRequestExpired,
  dubaiDate,
} from "@/lib/client/api";
import type {
  AdminDashboard,
  ProductDraftInput,
  RequestRecord,
  RequestStatus,
} from "@/lib/contracts";
import { useShop } from "./shop-provider";
import { AuthContent } from "./auth";
import { Icon } from "./icons";
import { BoutiqueOnboarding } from "./boutique-onboarding";
export function AdminContent() {
  const { session, sessionLoading, refreshSession, announce } = useShop();
  const [storedData, setStoredData] = useState<AdminDashboard | null>(null),
    [dataPrincipal, setDataPrincipal] = useState(""),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [tab, setTab] = useState<"overview" | "requests" | "catalogue">("overview"),
    [selectedId, setSelectedId] = useState(""),
    [busy, setBusy] = useState(false),
    [accepted, setAccepted] = useState(false),
    [showDraft, setShowDraft] = useState(false);
  const allowed = !!session?.staff?.canAccess,
    operations =
      session?.staff?.role === "owner" || session?.staff?.role === "operations",
    catalogueAccess =
      session?.staff?.role === "owner" || session?.staff?.role === "catalogue";
  const principal = allowed
      ? `${session?.user?.id}:${session?.staff?.role}`
      : "",
    data = dataPrincipal === principal ? storedData : null,
    loadVersion = useRef(0);
  const load = useCallback(async () => {
    if (!allowed) return;
    const version = ++loadVersion.current;
    setLoading(true);
    setError("");
    try {
      const result = await api<AdminDashboard>("/api/admin/dashboard");
      if (version === loadVersion.current) {
        setStoredData(result);
        setDataPrincipal(principal);
      }
    } catch (e) {
      if (version === loadVersion.current) setError(friendlyError(e));
    } finally {
      if (version === loadVersion.current) setLoading(false);
    }
  }, [allowed, principal]);
  useEffect(() => {
    setStoredData(null);
    setDataPrincipal("");
    setSelectedId("");
    setAccepted(false);
    void load();
    return () => {
      loadVersion.current += 1;
    };
  }, [load]);
  useEffect(() => {
    setAccepted(false);
  }, [selectedId]);
  const selected = data?.requests.find((request) => request.id === selectedId);
  async function logout() {
    setBusy(true);
    setError("");
    try {
      await api("/api/auth/logout", { method: "POST", body: {} });
      setStoredData(null);
      setDataPrincipal("");
      await refreshSession();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }
  async function mutate(
    path: string,
    body: unknown,
    message: string,
    method = "POST",
  ) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api(path, { method, body });
      announce(message);
      setAccepted(false);
      await load();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }
  async function quote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const form = new FormData(event.currentTarget);
    await mutate(
      `/api/admin/requests/${encodeURIComponent(selected.id)}/quote`,
      {
        shippingMinor: Math.round(Number(form.get("shipping")) * 100),
        deliveryNote: String(form.get("delivery") || "").trim(),
        expectedVersion: selected.version,
      },
      "Quote saved. Share the confirmed details with the customer.",
    );
  }
  async function createDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget,
      form = new FormData(formElement),
      image = String(form.get("image") || "").trim();
    const draft: ProductDraftInput = {
      boutiqueId: String(form.get("boutique") || ""),
      slug: String(form.get("slug") || "").trim(),
      name: String(form.get("name") || "").trim(),
      description: String(form.get("description") || "").trim(),
      category: String(form.get("category") || "").trim(),
      material: String(form.get("material") || "").trim(),
      care: String(form.get("care") || "").trim(),
      images: image
        ? [{ url: image, alt: String(form.get("name") || "").trim() }]
        : [],
      photographyPermissionConfirmed: form.get("rights") === "on",
      variants: [
        {
          sku: String(form.get("sku") || "").trim(),
          size: String(form.get("size") || "").trim(),
          color: String(form.get("color") || "").trim(),
          priceMinor: Math.round(Number(form.get("price")) * 100),
          quantity: Number(form.get("quantity")),
          fulfilmentMode:
            form.get("mode") === "made_to_order"
              ? "made_to_order"
              : "dubai_stock",
          leadTimeMinDays: form.get("days-min")
            ? Number(form.get("days-min"))
            : null,
          leadTimeMaxDays: form.get("days-max")
            ? Number(form.get("days-max"))
            : null,
        },
      ],
    };
    setBusy(true);
    setError("");
    try {
      await api("/api/admin/products", { method: "POST", body: draft });
      formElement.reset();
      setShowDraft(false);
      announce("Draft created. Review all details before publishing.");
      await load();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }
  if (sessionLoading)
    return (
      <div className="loading-line" role="status">
        Opening the order desk…
      </div>
    );
  if (!allowed) return <AuthContent admin />;
  const metrics = data
    ? [
        { title: "New requests", value: data.metrics.pendingRequests },
        { title: "Confirmed orders", value: data.metrics.confirmedOrders },
        { title: "Published pieces", value: data.metrics.publishedProducts },
        { title: "Low stock variants", value: data.metrics.lowStockVariants },
      ]
    : [];
  function requestRows(requests: RequestRecord[]) {
    return (
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Request</th>
              <th>Customer</th>
              <th>Status</th>
              <th>Amount</th>
              <th>
                <span className="sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {requests.map((request) => (
              <tr
                key={request.id}
                className={selectedId === request.id ? "selected-row" : ""}
              >
                <td>
                  {request.reference}
                  <span className="table-subtitle">
                    {new Intl.DateTimeFormat("en-GB", {
                      day: "numeric",
                      month: "short",
                      timeZone: "Asia/Dubai",
                    }).format(new Date(request.createdAt))}
                  </span>
                </td>
                <td>
                  {request.customer.name}
                  <span className="table-subtitle">
                    {request.customer.emirate}
                  </span>
                </td>
                <td>
                  <span
                    className={`status-badge ${isRequestExpired(request) ? "expired" : request.status}`}
                  >
                    {isRequestExpired(request) ? "expired" : request.status}
                  </span>
                </td>
                <td>
                  {money(request.totalMinor ?? request.subtotalMinor)}
                  {request.totalMinor === null && (
                    <span className="table-subtitle">Subtotal only</span>
                  )}
                </td>
                <td>
                  <button
                    className="table-action"
                    onClick={() => {
                      setSelectedId(request.id);
                      setTab("requests");
                    }}
                  >
                    Review
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  const nextStatus: Partial<Record<RequestStatus, RequestStatus>> = {
    confirmed: "packed",
    packed: "dispatched",
    dispatched: "delivered",
  };
  return (
    <div className="admin-section">
      <div className="admin-top">
        <div>
          <p className="eyebrow">NOOL workspace · {session.staff?.role}</p>
          <h1>
            A little care.
            <br />
            <em>Every detail.</em>
          </h1>
          <p>{session.user?.email}</p>
        </div>
        <div className="inline-actions">
          <button
            className="button button-secondary"
            onClick={() => void load()}
            disabled={loading || busy}
          >
            Refresh
          </button>
          <button
            className="button button-secondary"
            onClick={logout}
            disabled={busy}
          >
            <Icon name="logout" size={16} />
            Sign out
          </button>
        </div>
      </div>
      <div
        className="admin-tabs"
        role="tablist"
        aria-label="Order desk sections"
      >
        {(["overview", "requests", "catalogue"] as const).map((value) => (
          <button
            id={`tab-${value}`}
            key={value}
            role="tab"
            aria-selected={tab === value}
            aria-controls={`panel-${value}`}
            onClick={() => setTab(value)}
          >
            {value === "overview"
              ? "Overview"
              : value === "requests"
                ? "Requests & orders"
                : "The collection"}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      {loading && !data ? (
        <p className="loading-line" role="status">
          Bringing the desk up to date…
        </p>
      ) : !data ? (
        <div className="admin-empty">
          <h2>The desk couldn’t load.</h2>
          <p>Your work stays protected. Please try again.</p>
          <button className="button button-primary" onClick={() => void load()}>
            Try again
          </button>
        </div>
      ) : (
        <section
          role="tabpanel"
          id={`panel-${tab}`}
          aria-labelledby={`tab-${tab}`}
        >
          {tab === "overview" && (
            <>
              <div className="metrics-grid">
                {metrics.map((metric) => (
                  <div key={metric.title} className="metric">
                    <span>{metric.title}</span>
                    <strong>{metric.value}</strong>
                  </div>
                ))}
              </div>
              <div className="admin-section-title">
                <h2>The latest conversations</h2>
                <button
                  className="text-link"
                  onClick={() => setTab("requests")}
                >
                  All requests
                </button>
              </div>
              {data.requests.length ? (
                requestRows(data.requests.slice(0, 8))
              ) : (
                <div className="admin-empty">
                  <Icon name="bag" size={32} />
                  <h2 style={{ marginTop: 18 }}>
                    Ready for the first request.
                  </h2>
                  <p>
                    New website requests will appear here once ordering is open.
                  </p>
                </div>
              )}
              <div className="notice subtle" style={{ marginTop: 25 }}>
                <Icon name="shield" size={20} />
                <p>
                  The website records requests. Confirm the customer’s
                  acceptance, availability and delivery before accepting an
                  order. No payment is collected through this website.
                </p>
              </div>
            </>
          )}
          {tab === "requests" && (
            <>
              <div className="admin-section-title">
                <h2>Requests & orders</h2>
                <span className="status-badge">
                  {data.requests.length} records
                </span>
              </div>
              {!data.requests.length ? (
                <div className="admin-empty">
                  <h2>A clear desk.</h2>
                  <p>There are no requests to review yet.</p>
                </div>
              ) : (
                <div className={selected ? "admin-layout" : ""}>
                  <div>{requestRows(data.requests)}</div>
                  {selected && (
                    <aside className="panel admin-panel">
                      <div className="dialog-heading">
                        <div>
                          <p className="eyebrow">{selected.reference}</p>
                          <h2>{selected.customer.name}</h2>
                        </div>
                        <button
                          className="icon-button"
                          aria-label="Close request details"
                          onClick={() => setSelectedId("")}
                        >
                          <Icon name="close" size={20} />
                        </button>
                      </div>
                      <p>
                        {selected.customer.phone || selected.customer.email} ·{" "}
                        {selected.customer.emirate}
                      </p>
                      <span
                        className={`status-badge ${isRequestExpired(selected) ? "expired" : selected.status}`}
                      >
                        {isRequestExpired(selected)
                          ? "expired"
                          : selected.status}
                      </span>
                      <ul className="receipt-lines" style={{ marginTop: 20 }}>
                        {selected.items.map((line) => (
                          <li key={line.variantId}>
                            <div>
                              <h3>{line.productName}</h3>
                              <p>
                                {line.size} / {line.color} · Qty {line.quantity}
                              </p>
                              <p>
                                {line.fulfilmentMode === "made_to_order"
                                  ? "Made to order"
                                  : "Dubai stock"}
                              </p>
                            </div>
                            <span>{money(line.lineTotalMinor)}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="summary-row" style={{ marginTop: 20 }}>
                        <span>Subtotal</span>
                        <span>{money(selected.subtotalMinor)}</span>
                      </div>
                      <div className="summary-row">
                        <span>Delivery</span>
                        <span>
                          {selected.shippingMinor === null
                            ? "Not quoted"
                            : money(selected.shippingMinor)}
                        </span>
                      </div>
                      {selected.totalMinor !== null && (
                        <div className="summary-row total">
                          <span>Quoted total</span>
                          <span>{money(selected.totalMinor)}</span>
                        </div>
                      )}
                      {selected.note && (
                        <p>
                          <strong>Customer note:</strong> {selected.note}
                        </p>
                      )}
                      {selected.deliveryNote && (
                        <p>
                          <strong>Delivery:</strong> {selected.deliveryNote}
                        </p>
                      )}
                      <p className="receipt-meta">
                        No payment collected through the website.
                      </p>
                      {selected.expiresAt &&
                        ["requested", "quoted"].includes(selected.status) && (
                          <p className="receipt-meta">
                            Request valid until {dubaiDate(selected.expiresAt)}{" "}
                            (Dubai).
                          </p>
                        )}
                      {isRequestExpired(selected) && (
                        <div className="notice warning">
                          The request window has closed. Ask the customer to
                          create an updated request.
                        </div>
                      )}
                      {operations && !isRequestExpired(selected) && (
                        <div className="admin-request-actions">
                          {["requested", "quoted"].includes(
                            selected.status,
                          ) && (
                            <form onSubmit={quote}>
                              <h3>Confirm the quote</h3>
                              <div className="form-field">
                                <label htmlFor="quote-shipping">
                                  Delivery fee (AED)
                                </label>
                                <input
                                  id="quote-shipping"
                                  name="shipping"
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  max="10000"
                                  required
                                  key={`${selected.id}-${selected.version}`}
                                  defaultValue={
                                    selected.shippingMinor === null
                                      ? ""
                                      : selected.shippingMinor / 100
                                  }
                                  placeholder="0.00"
                                />
                              </div>
                              <div className="form-field">
                                <label htmlFor="quote-delivery">
                                  Delivery details
                                </label>
                                <textarea
                                  id="quote-delivery"
                                  name="delivery"
                                  required
                                  minLength={3}
                                  maxLength={500}
                                  placeholder="Confirmed timing for each delivery group"
                                  key={`${selected.id}-delivery-${selected.version}`}
                                  defaultValue={selected.deliveryNote || ""}
                                />
                              </div>
                              <button
                                className="button button-secondary"
                                disabled={busy}
                              >
                                {busy ? "Saving…" : "Save quote"}
                              </button>
                            </form>
                          )}
                          {selected.status === "quoted" && (
                            <>
                              <label className="checkbox-field">
                                <input
                                  type="checkbox"
                                  checked={accepted}
                                  onChange={(e) =>
                                    setAccepted(e.target.checked)
                                  }
                                />
                                <span>
                                  The customer accepted this quote and delivery
                                  details.
                                </span>
                              </label>
                              <button
                                className="button button-primary"
                                disabled={busy || !accepted}
                                onClick={() =>
                                  void mutate(
                                    `/api/admin/requests/${encodeURIComponent(selected.id)}/confirm`,
                                    {
                                      expectedVersion: selected.version,
                                      customerAccepted: true,
                                    },
                                    "Order confirmed. Stock allocation was checked by the server.",
                                  )
                                }
                              >
                                Confirm order
                              </button>
                            </>
                          )}
                          {nextStatus[selected.status] && (
                            <button
                              className="button button-primary"
                              disabled={busy}
                              onClick={() =>
                                void mutate(
                                  `/api/admin/requests/${encodeURIComponent(selected.id)}/status`,
                                  {
                                    expectedVersion: selected.version,
                                    status: nextStatus[selected.status],
                                  },
                                  `Order marked ${nextStatus[selected.status]}.`,
                                )
                              }
                            >
                              Mark as {nextStatus[selected.status]}
                            </button>
                          )}
                          {[
                            "requested",
                            "quoted",
                            "confirmed",
                            "packed",
                          ].includes(selected.status) && (
                            <details style={{ marginTop: 20 }}>
                              <summary className="text-link">
                                Cancel this request
                              </summary>
                              <p>
                                Only cancel after confirming the decision with
                                the customer. The server releases applicable
                                stock allocations.
                              </p>
                              <button
                                className="button button-secondary"
                                disabled={busy}
                                onClick={() =>
                                  void mutate(
                                    `/api/admin/requests/${encodeURIComponent(selected.id)}/status`,
                                    {
                                      expectedVersion: selected.version,
                                      status: "cancelled",
                                      note: "Cancelled by staff after customer review.",
                                    },
                                    "Request cancelled.",
                                  )
                                }
                              >
                                Confirm cancellation
                              </button>
                            </details>
                          )}
                        </div>
                      )}
                    </aside>
                  )}
                </div>
              )}
            </>
          )}
          {tab === "catalogue" && (
            <>
              <div className="admin-section-title">
                <h2>The collection</h2>
                {catalogueAccess && (
                  <button
                    className="button button-primary button-small"
                    onClick={() => setShowDraft(!showDraft)}
                  >
                    <Icon name={showDraft ? "close" : "plus"} size={17} />
                    {showDraft ? "Close draft" : "New draft"}
                  </button>
                )}
              </div>
              {catalogueAccess && (
                <BoutiqueOnboarding
                  owner={session.staff?.role === "owner"}
                  onSaved={load}
                />
              )}
              {showDraft && (
                <form
                  onSubmit={createDraft}
                  className="panel"
                  style={{ marginBottom: 25 }}
                >
                  <h2>Give a new piece its place.</h2>
                  <p className="summary-note">
                    Create a draft first. Verify product details, photography
                    permission, pricing and stock before publishing.
                  </p>
                  {!data.boutiques.length && (
                    <div className="notice warning">
                      Add the boutique through the approved onboarding process
                      before creating its pieces.
                    </div>
                  )}
                  <div className="form-row">
                    <div className="form-field">
                      <label htmlFor="draft-name">Piece name</label>
                      <input
                        id="draft-name"
                        name="name"
                        required
                        maxLength={150}
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="draft-slug">Page address</label>
                      <input
                        id="draft-slug"
                        name="slug"
                        required
                        pattern="[a-z0-9]+(-[a-z0-9]+)*"
                        maxLength={100}
                        placeholder="linen-midi-dress"
                      />
                      <small>Lowercase words separated by hyphens.</small>
                    </div>
                  </div>
                  <div className="form-row">
                    <div className="form-field">
                      <label htmlFor="draft-boutique">Boutique</label>
                      <div className="select-wrap">
                        <select
                          id="draft-boutique"
                          name="boutique"
                          required
                          defaultValue=""
                        >
                          <option value="" disabled>
                            Select a boutique
                          </option>
                          {data.boutiques.map((b) => (
                            <option value={b.id} key={b.id}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="form-field">
                      <label htmlFor="draft-category">Category</label>
                      <input
                        id="draft-category"
                        name="category"
                        required
                        placeholder="Dresses"
                        maxLength={70}
                      />
                    </div>
                  </div>
                  <div className="form-field">
                    <label htmlFor="draft-description">Description</label>
                    <textarea
                      id="draft-description"
                      name="description"
                      required
                      maxLength={3000}
                    />
                  </div>
                  <div className="form-row">
                    <div className="form-field">
                      <label htmlFor="draft-material">Material</label>
                      <input
                        id="draft-material"
                        name="material"
                        maxLength={150}
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="draft-care">Care</label>
                      <input id="draft-care" name="care" maxLength={250} />
                    </div>
                  </div>
                  <div className="form-field">
                    <label htmlFor="draft-image">Approved image URL</label>
                    <input
                      id="draft-image"
                      name="image"
                      type="url"
                      placeholder="https://…"
                    />
                    <small>
                      Use an approved image asset. Permission is checked before
                      publication.
                    </small>
                  </div>
                  <label className="checkbox-field">
                    <input type="checkbox" name="rights" />
                    <span>
                      Photography permission for these images has been verified.
                    </span>
                  </label>
                  <h3>First variant</h3>
                  <div className="form-row">
                    <div className="form-field">
                      <label htmlFor="draft-sku">SKU</label>
                      <input
                        id="draft-sku"
                        name="sku"
                        required
                        minLength={2}
                        maxLength={80}
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="draft-size">Size</label>
                      <input
                        id="draft-size"
                        name="size"
                        required
                        maxLength={30}
                        placeholder="M"
                      />
                    </div>
                  </div>
                  <div className="form-row">
                    <div className="form-field">
                      <label htmlFor="draft-color">Colour</label>
                      <input
                        id="draft-color"
                        name="color"
                        required
                        maxLength={60}
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="draft-price">Retail price (AED)</label>
                      <input
                        id="draft-price"
                        name="price"
                        type="number"
                        min="0.01"
                        step="0.01"
                        max="100000"
                        required
                      />
                    </div>
                  </div>
                  <div className="form-row">
                    <div className="form-field">
                      <label htmlFor="draft-mode">Availability</label>
                      <div className="select-wrap">
                        <select id="draft-mode" name="mode">
                          <option value="dubai_stock">
                            Physical Dubai stock
                          </option>
                          <option value="made_to_order">Made to order</option>
                        </select>
                      </div>
                    </div>
                    <div className="form-field">
                      <label htmlFor="draft-quantity">
                        Verified physical quantity
                      </label>
                      <input
                        id="draft-quantity"
                        name="quantity"
                        type="number"
                        min="0"
                        max="100000"
                        step="1"
                        required
                        defaultValue="0"
                      />
                    </div>
                  </div>
                  <div className="form-row">
                    <div className="form-field">
                      <label htmlFor="draft-days-min">
                        Lead time minimum (days)
                      </label>
                      <input
                        id="draft-days-min"
                        name="days-min"
                        type="number"
                        min="1"
                        max="365"
                        step="1"
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="draft-days-max">
                        Lead time maximum (days)
                      </label>
                      <input
                        id="draft-days-max"
                        name="days-max"
                        type="number"
                        min="1"
                        max="365"
                        step="1"
                      />
                    </div>
                  </div>
                  <button
                    className="button button-primary"
                    disabled={busy || !data.boutiques.length}
                  >
                    {busy ? "Saving draft…" : "Create draft"}
                  </button>
                </form>
              )}
              {data.products.length ? (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Piece</th>
                        <th>Boutique</th>
                        <th>Price</th>
                        <th>Status</th>
                        <th>Manage</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.products.map((product) => (
                        <tr key={product.id}>
                          <td>
                            <div className="admin-catalogue-name">
                              {product.images[0] && (
                                <img src={product.images[0].url} alt="" />
                              )}
                              <span>
                                {product.name}
                                <span className="table-subtitle">
                                  {product.variants.length} variants
                                </span>
                              </span>
                            </div>
                          </td>
                          <td>{product.boutiqueName}</td>
                          <td>{money(product.priceMinor)}</td>
                          <td>
                            <span className="status-badge">
                              {product.status || "draft"}
                            </span>
                          </td>
                          <td>
                            {catalogueAccess && (
                              <button
                                className="table-action"
                                disabled={busy}
                                onClick={() =>
                                  void mutate(
                                    `/api/admin/products/${encodeURIComponent(product.id)}`,
                                    {
                                      status:
                                        product.status === "published"
                                          ? "draft"
                                          : "published",
                                    },
                                    product.status === "published"
                                      ? "Piece returned to draft."
                                      : "Piece published after server checks.",
                                    "PATCH",
                                  )
                                }
                              >
                                {product.status === "published"
                                  ? "Unpublish"
                                  : "Publish"}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="admin-empty">
                  <h2>Room for your first collection.</h2>
                  <p>
                    Create verified boutique drafts, then publish pieces when
                    their details and stock are ready.
                  </p>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
