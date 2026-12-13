"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  api,
  ApiFailure,
  friendlyError,
  money,
  validWhatsApp,
  PENDING_REQUEST_KEY,
  isRequestExpired,
  dubaiDate,
  type RequestRecord,
} from "@/lib/client/api";
import type { CreateRequestInput } from "@/lib/contracts";
import { useShop } from "./shop-provider";
import { Icon } from "./icons";
import { CatalogueState } from "./catalogue";
export function BagContent() {
  const {
      cart,
      catalogue,
      config,
      loading,
      error: catalogueError,
      hydrated,
      quantity,
      remove,
      clear,
      session,
    } = useShop(),
    router = useRouter();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [recovery, setRecovery] = useState<RequestRecord[] | null>(null),
    [recovering, setRecovering] = useState(false),
    [recoveryError, setRecoveryError] = useState("");
  const submission = useRef(false),
    retry = useRef<{ signature: string; key: string } | null>(null);
  useEffect(() => {
    retry.current = null;
  }, [cart]);
  const lines = cart.map((line) => {
    const product = catalogue?.products.find((p) => p.id === line.productId),
      variant = product?.variants.find((v) => v.id === line.variantId);
    return {
      ...line,
      product,
      variant,
      accessibleName: `${product?.name || "unavailable piece"}${variant ? `, size ${variant.size}${variant.color ? `, ${variant.color}` : ""}` : ""}`,
    };
  });
  const subtotal = lines.reduce(
      (total, line) => total + (line.variant?.priceMinor || 0) * line.quantity,
      0,
    ),
    invalid = lines.some((line) => !line.product || !line.variant),
    preview = catalogue?.source === "sample";
  async function recover() {
    setRecovering(true);
    setRecoveryError("");
    try {
      const result = await api<{ requests: RequestRecord[] }>("/api/requests");
      setRecovery(result.requests);
    } catch (e) {
      setRecoveryError(friendlyError(e));
    } finally {
      setRecovering(false);
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submission.current || !config?.orderingEnabled || preview || invalid)
      return;
    const form = new FormData(event.currentTarget),
      phone = String(form.get("phone") || "").replace(/[\s()\-]/g, ""),
      email = String(form.get("email") || "").trim();
    const payload: Omit<CreateRequestInput, "idempotencyKey"> = {
      items: lines.map((line) => ({
        variantId: line.variantId,
        quantity: line.quantity,
        expectedUnitPriceMinor: line.variant!.priceMinor,
      })),
      customer: {
        name: String(form.get("name") || "").trim(),
        phone,
        ...(email ? { email } : {}),
        emirate: "Dubai",
      },
      note: String(form.get("note") || "").trim(),
      expectedSubtotalMinor: subtotal,
    };
    const signature = JSON.stringify(payload);
    if (!retry.current) {
      let pending: string | null = null;
      try {
        pending = sessionStorage.getItem(PENDING_REQUEST_KEY);
      } catch {
        /* In-memory retry still works when browser storage is unavailable. */
      }
      const key =
        pending && /^[0-9a-f-]{36}$/i.test(pending)
          ? pending
          : crypto.randomUUID();
      retry.current = { signature, key };
      try {
        sessionStorage.setItem(PENDING_REQUEST_KEY, key);
      } catch {
        /* Do not persist customer details. */
      }
    }
    submission.current = true;
    setBusy(true);
    setError("");
    try {
      if (!session?.authenticated)
        await api("/api/guest/session", { method: "POST", body: {} });
      const saved = await api<RequestRecord>("/api/requests", {
        method: "POST",
        body: { ...payload, idempotencyKey: retry.current.key },
      });
      try {
        sessionStorage.removeItem(PENDING_REQUEST_KEY);
      } catch {
        /* Storage is optional. */
      }
      retry.current = null;
      clear();
      router.push(`/request/${encodeURIComponent(saved.id)}`);
    } catch (e) {
      setError(friendlyError(e));
      submission.current = false;
      setBusy(false);
    }
  }
  if (!hydrated || loading || catalogueError)
    return (
      <div className="section">
        <CatalogueState />
      </div>
    );
  if (!cart.length)
    return (
      <div className="section empty-state">
        <Icon name="bag" size={42} />
        <p className="eyebrow">A little room for something lovely</p>
        <h1>Your bag is waiting.</h1>
        <p>
          Find a piece that feels like you. We’ll keep it here while you
          explore.
        </p>
        <Link href="/shop" className="button button-primary">
          Discover the collection
        </Link>
      </div>
    );
  return (
    <div className="section bag-page">
      <div className="bag-heading">
        <h1>
          Your <em>bag.</em>
        </h1>
        <span>
          {cart.reduce((n, line) => n + line.quantity, 0)}{" "}
          {cart.reduce((n, line) => n + line.quantity, 0) === 1
            ? "piece"
            : "pieces"}
        </span>
      </div>
      <div className="bag-layout">
        <div>
          {lines.map((line) => (
            <article key={line.variantId} className="bag-line">
              {line.product && (
                <Link
                  href={`/product/${line.product.slug}`}
                  className="bag-line-image"
                >
                  <Image
                    src={
                      line.product.images[0]?.url ||
                      "/img/81e93ea2cba798e010a959bd1379e135.jpg"
                    }
                    alt={line.product.images[0]?.alt || line.product.name}
                    fill
                    sizes="110px"
                  />
                </Link>
              )}
              <div className="bag-line-info">
                <div className="bag-line-top">
                  <div>
                    <span className="product-boutique">
                      {line.product?.boutiqueName || "Collection update"}
                    </span>
                    <h2>
                      {line.product ? (
                        <Link href={`/product/${line.product.slug}`}>
                          {line.product.name}
                        </Link>
                      ) : (
                        "This piece is no longer available"
                      )}
                    </h2>
                    <p>
                      {line.variant
                        ? `${line.variant.size}${line.variant.color ? ` / ${line.variant.color}` : ""}`
                        : "Please remove this piece to continue."}
                    </p>
                    <p>
                      {preview
                        ? "Sample piece · Not available to order"
                        : line.variant?.fulfilmentMode === "made_to_order"
                          ? "Made to order · Date confirmed by our team"
                          : "Dubai availability checked before confirmation"}
                    </p>
                  </div>
                  {line.variant && (
                    <span className="bag-line-price">
                      {money(line.variant.priceMinor * line.quantity)}
                    </span>
                  )}
                </div>
                <div className="bag-line-controls">
                  <div className="quantity-control">
                    <button
                      disabled={line.quantity <= 1}
                      aria-label={`Decrease quantity of ${line.accessibleName}`}
                      onClick={() =>
                        quantity(line.variantId, line.quantity - 1)
                      }
                    >
                      <Icon name="minus" size={14} />
                    </button>
                    <span>
                      <span className="sr-only">
                        Quantity for {line.accessibleName}:{" "}
                      </span>
                      {line.quantity}
                    </span>
                    <button
                      disabled={line.quantity >= 9}
                      aria-label={`Increase quantity of ${line.accessibleName}`}
                      onClick={() =>
                        quantity(line.variantId, line.quantity + 1)
                      }
                    >
                      <Icon name="plus" size={14} />
                    </button>
                  </div>
                  <button
                    className="remove-link"
                    onClick={() => remove(line.variantId)}
                    aria-label={`Remove ${line.accessibleName}`}
                  >
                    Remove
                  </button>
                </div>
              </div>
            </article>
          ))}
          <Link
            href="/shop"
            className="underlined-link"
            style={{ marginTop: 15 }}
          >
            Keep exploring
          </Link>
        </div>
        <aside className="order-summary">
          <p className="eyebrow">A few good choices</p>
          <h2>{preview ? "Your preview edit" : "Your request"}</h2>
          <div className="summary-row">
            <span>Pieces subtotal</span>
            <span>{money(subtotal)}</span>
          </div>
          <div className="summary-row muted">
            <span>Delivery</span>
            <span>
              {preview ? "Not available yet" : "Confirmed by our team"}
            </span>
          </div>
          <div className="summary-row total">
            <span>{preview ? "Sample subtotal" : "Estimated subtotal"}</span>
            <span>{money(subtotal)}</span>
          </div>
          <p className="summary-note">
            {preview
              ? "Prices and pieces in this collection are examples. Your preview bag is saved on this device."
              : "No payment is collected here. Our team will confirm stock, delivery and your final total on WhatsApp."}
          </p>
          {!config?.orderingEnabled || preview ? (
            <>
              <div className="notice subtle">
                <Icon name="leaf" size={20} />
                <p>
                  We’re preparing the first collection. Real orders are not open
                  yet.
                </p>
              </div>
              <button className="button button-primary button-full" disabled>
                Ordering opens soon
              </button>
              <p className="auth-small">
                <Link href="/help">How shopping with NOOL will work</Link>
              </p>
            </>
          ) : (
            <form className="order-form" onSubmit={submit}>
              <h3>Let’s get to know you</h3>
              {!session?.authenticated && (
                <p className="summary-note">
                  Continue as a guest, or{" "}
                  <Link href="/login?next=/bag" className="text-link">
                    sign in
                  </Link>{" "}
                  to use your account.
                </p>
              )}
              <div className="form-field">
                <label htmlFor="customer-name">Your name</label>
                <input
                  id="customer-name"
                  name="name"
                  required
                  autoComplete="name"
                  maxLength={100}
                  placeholder="Full name"
                />
              </div>
              <div className="form-field">
                <label htmlFor="customer-phone">WhatsApp number</label>
                <input
                  id="customer-phone"
                  name="phone"
                  type="tel"
                  required
                  autoComplete="tel"
                  minLength={7}
                  maxLength={25}
                  placeholder="+971 50 123 4567"
                />
                <small>Use the number you’ll message us from.</small>
              </div>
              <div className="form-field">
                <label htmlFor="customer-email">
                  Email <span className="muted">(optional)</span>
                </label>
                <input
                  id="customer-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  defaultValue={session?.user?.email || ""}
                  placeholder="you@example.com"
                />
              </div>
              <div className="form-field">
                <label htmlFor="customer-emirate">Delivery emirate</label>
                <input id="customer-emirate" value="Dubai" readOnly />
                <small>
                  Our first collection is available for delivery in Dubai.
                </small>
              </div>
              <div className="form-field">
                <label htmlFor="customer-note">
                  Anything we should know?{" "}
                  <span className="muted">(optional)</span>
                </label>
                <textarea
                  id="customer-note"
                  name="note"
                  maxLength={1000}
                  placeholder="A question about fit, timing, or your pieces…"
                />
              </div>
              <label className="checkbox-field">
                <input type="checkbox" name="acknowledgement" required />
                <span>
                  I understand that NOOL will confirm availability, delivery and
                  the final price before accepting my order.
                </span>
              </label>
              {error && (
                <>
                  <p className="notice error" role="alert">
                    {error}
                  </p>
                  <p className="summary-note">
                    If your connection dropped, your request may already be
                    saved. Check before starting a new request.
                  </p>
                  <button
                    type="button"
                    className="button button-secondary button-full"
                    disabled={recovering}
                    onClick={recover}
                  >
                    {recovering ? "Checking…" : "Check saved requests"}
                  </button>
                  {recoveryError && (
                    <p className="field-error" role="alert">
                      {recoveryError}
                    </p>
                  )}
                  {recovery && (
                    <div className="request-list" style={{ marginTop: 18 }}>
                      {recovery.length ? (
                        recovery.slice(0, 5).map((item) => (
                          <Link
                            key={item.id}
                            href={`/request/${encodeURIComponent(item.id)}`}
                          >
                            <div>
                              <h3>{item.reference}</h3>
                              <p>
                                {money(item.subtotalMinor)} ·{" "}
                                {item.items.length} selections
                              </p>
                            </div>
                            <Icon name="chevron" size={17} />
                          </Link>
                        ))
                      ) : (
                        <p className="summary-note">
                          No saved requests are available in this session. You
                          can retry with the same details.
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}
              {invalid && (
                <p className="notice error" role="alert">
                  Remove unavailable pieces before continuing.
                </p>
              )}
              <button
                className="button button-whatsapp button-full"
                disabled={busy || invalid}
              >
                <Icon name="whatsapp" size={20} />
                {busy ? "Saving your request…" : "Save request & continue"}
              </button>
              <p className="auth-small">
                Next, you’ll open WhatsApp to send your request.
                <br />
                <Link href="/privacy">Privacy</Link> ·{" "}
                <Link href="/terms">Shopping with NOOL</Link>
              </p>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
export function RequestContent({ id }: { id: string }) {
  const [request, setRequest] = useState<RequestRecord | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [revision, setRevision] = useState(0),
    { announce } = useShop();
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    api<RequestRecord>(`/api/requests/${encodeURIComponent(id)}`, {
      signal: controller.signal,
    })
      .then(setRequest)
      .catch((e) => {
        if (e?.name !== "AbortError")
          setError(
            e instanceof ApiFailure && [401, 403, 404].includes(e.status)
              ? "We couldn’t find a request available to this session. Sign in with the account used for the request, or contact the NOOL team."
              : friendlyError(e),
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id, revision]);
  async function copy() {
    if (!request) return;
    try {
      await navigator.clipboard.writeText(
        `NOOL request ${request.reference}\n${request.items.map((line) => `${line.productName} · ${line.size} · ${line.quantity}`).join("\n")}\nSubtotal: ${money(request.subtotalMinor)}. Availability, delivery and final total to be confirmed.`,
      );
      announce("Request summary copied.");
    } catch {
      announce(
        "Copy is unavailable. You can use the request reference shown here.",
      );
    }
  }
  if (loading)
    return (
      <div className="section loading-line" role="status">
        Finding your request…
      </div>
    );
  if (error || !request)
    return (
      <div className="section empty-state">
        <Icon name="shield" size={38} />
        <h1>Your request stays private.</h1>
        <p>{error || "This request isn’t available."}</p>
        <div className="inline-actions">
          <Link href="/login" className="button button-primary">
            Sign in
          </Link>
          <button
            className="button button-secondary"
            onClick={() => setRevision((v) => v + 1)}
          >
            Try again
          </button>
        </div>
      </div>
    );
  const canOpen = validWhatsApp(request.whatsappUrl),
    expired = isRequestExpired(request);
  return (
    <div className="section receipt-page">
      <div className="receipt-heading">
        <p className="eyebrow">{request.reference}</p>
        <h1>
          {expired ? (
            <>
              The request window <em>has closed.</em>
            </>
          ) : request.status === "requested" ? (
            <>
              Your request is <em>saved.</em>
            </>
          ) : (
            <>
              Your NOOL <em>request.</em>
            </>
          )}
        </h1>
        <p>
          {expired
            ? "This request can no longer be confirmed. Contact the NOOL team for an updated quote."
            : request.status === "requested"
              ? "Now send the message in WhatsApp so our team can confirm the details with you."
              : "Keep the conversation going with our team. Your latest request details are below."}
        </p>
        <span
          className={`status-badge ${expired ? "expired" : request.status}`}
        >
          {expired ? "expired" : request.status}
        </span>
      </div>
      <div className="receipt-grid">
        <div className="panel">
          <h2>Your pieces</h2>
          <ul className="receipt-lines">
            {request.items.map((line) => (
              <li key={line.variantId}>
                <div>
                  <h3>{line.productName}</h3>
                  <p>
                    {line.boutiqueName} · {line.size} / {line.color}
                  </p>
                  <p>
                    Quantity {line.quantity} ·{" "}
                    {line.fulfilmentMode === "made_to_order"
                      ? "Made to order"
                      : "Dubai stock"}
                  </p>
                </div>
                <span>{money(line.lineTotalMinor)}</span>
              </li>
            ))}
          </ul>
          <div className="summary-row" style={{ marginTop: 22 }}>
            <span>Subtotal</span>
            <span>{money(request.subtotalMinor)}</span>
          </div>
          <div className="summary-row muted">
            <span>Delivery</span>
            <span>
              {request.shippingMinor === null
                ? "To be confirmed"
                : money(request.shippingMinor)}
            </span>
          </div>
          <div className="summary-row total">
            <span>
              {request.totalMinor === null
                ? "Estimated subtotal"
                : "Quoted total"}
            </span>
            <span>{money(request.totalMinor ?? request.subtotalMinor)}</span>
          </div>
          {request.deliveryNote && (
            <p className="summary-note">{request.deliveryNote}</p>
          )}
          <p className="receipt-meta">
            No payment has been collected through this website.
          </p>
          {request.expiresAt &&
            ["requested", "quoted"].includes(request.status) && (
              <p className="receipt-meta">
                {expired ? "Request window closed" : "Confirm with our team by"}{" "}
                {dubaiDate(request.expiresAt)} (Dubai).
              </p>
            )}
        </div>
        <aside className="receipt-actions panel">
          <Icon name="whatsapp" size={32} />
          <h2>A conversation away.</h2>
          <p>
            Opening WhatsApp prepares the message. You’ll need to tap Send in
            WhatsApp. Our team confirms availability, delivery and the final
            total.
          </p>
          {canOpen ? (
            <a
              href={request.whatsappUrl!}
              target="_blank"
              rel="noopener noreferrer"
              className="button button-whatsapp"
              onClick={() => {
                // A funnel signal for the team; it never blocks opening WhatsApp.
                void api(`/api/requests/${encodeURIComponent(request.id)}/whatsapp-opened`, {
                  method: "POST",
                  body: {},
                }).catch(() => undefined);
              }}
            >
              <Icon name="whatsapp" size={20} />
              Open WhatsApp
            </a>
          ) : (
            <div className="notice warning">
              WhatsApp is temporarily unavailable. Your request is saved and
              available to our team.
            </div>
          )}
          <button className="button button-secondary" onClick={copy}>
            <Icon name="copy" size={18} />
            Copy request summary
          </button>
          <Link href="/shop" className="button button-secondary">
            Keep exploring
          </Link>
          <p className="receipt-meta">
            Keep your reference: <strong>{request.reference}</strong>
            <br />
            Saved{" "}
            {new Intl.DateTimeFormat("en-GB", {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: "Asia/Dubai",
            }).format(new Date(request.createdAt))}{" "}
            (Dubai)
          </p>
        </aside>
      </div>
    </div>
  );
}
