import "server-only";
import type {
  AdminDashboard,
  Catalogue,
  Product,
  PublicConfig,
  RequestRecord,
  StaffRole,
} from "../contracts";
import { AppError, unavailable } from "./errors";
import { environment, requireEnvironment } from "./env";
import { digest } from "./crypto";
import {
  email,
  integer,
  object,
  parseRequest,
  text,
  uuid,
  whatsappLink,
} from "./domain";
import { RequestContext, assertSameOrigin, readJson } from "./http";
import {
  authIntent,
  currentActor,
  guestHash,
  requireStaff,
  sessionView,
  storeTokens,
} from "./session";
import { limit, requestIp } from "./rate-limit";
import { rpc, supabase } from "./supabase";
import { sampleCatalogue } from "./sample-catalogue";

export async function publicConfig(): Promise<PublicConfig> {
  const env = environment();
  let ready = false;
  if (env.configured) {
    try {
      ready =
        (await rpc<number>("nool_backend_ready", {}, { privileged: true })) ===
        1;
    } catch {
      /* no secrets or provider errors are public */
    }
  }
  let databaseOrderingReady = false;
  if (ready) {
    try {
      databaseOrderingReady = await rpc<boolean>(
        "nool_ordering_ready",
        { p_whatsapp: env.whatsapp },
        { privileged: true },
      );
    } catch {
      /* fail closed */
    }
  }
  const orderingEnabled =
    ready &&
    databaseOrderingReady &&
    env.commerceEnabled &&
    env.whatsappConfigured;
  return {
    mode: orderingEnabled ? "live" : "preview",
    catalogueSource: env.configured ? "database" : "sample",
    orderingEnabled,
    authEnabled: ready,
    staffAuthEnabled: ready,
    businessWhatsappConfigured: env.whatsappConfigured,
    currency: "AED",
    messages: orderingEnabled
      ? []
      : [
          "We are preparing the first collection. Ordering is not open yet.",
          ...(!env.configured
            ? [
                "The collection shown is an example; prices and availability are illustrative.",
              ]
            : []),
        ],
  };
}
export async function catalogue(): Promise<Catalogue> {
  if (!environment().configured) return sampleCatalogue;
  return rpc<Catalogue>("nool_catalogue", {});
}
async function verifiedWhatsappNumber(): Promise<string> {
  const env = environment();
  if (!env.configured || !env.whatsappConfigured) return "";
  try {
    const verified = await rpc<boolean>(
      "nool_ordering_ready",
      { p_whatsapp: env.whatsapp },
      { privileged: true },
    );
    return verified ? env.whatsapp : "";
  } catch {
    return "";
  }
}
function enrichRequest(
  record: RequestRecord,
  verifiedNumber: string,
): RequestRecord {
  return {
    ...record,
    whatsappUrl: whatsappLink(
      verifiedNumber,
      record.reference,
      record.items,
      record.subtotalMinor,
    ),
    paymentStatus: "not_collected",
  };
}
async function requestsFor(
  ctx: RequestContext,
  id: string | null = null,
): Promise<RequestRecord[]> {
  requireEnvironment();
  const actor = await currentActor(ctx);
  let records: RequestRecord[] = [];
  if (actor)
    records = await rpc<RequestRecord[]>(
      "nool_my_requests",
      { p_id: id },
      { token: actor.token },
    );
  const hash = guestHash(ctx);
  if (hash)
    records.push(
      ...(await rpc<RequestRecord[]>(
        "nool_guest_requests",
        { p_guest_hash: hash, p_id: id },
        { privileged: true },
      )),
    );
  if (!actor && !hash)
    throw new AppError(
      401,
      "AUTH_REQUIRED",
      "Use the browser where you created the request, or sign in to view your account requests.",
    );
  const verifiedNumber = await verifiedWhatsappNumber();
  return records.map((record) => enrichRequest(record, verifiedNumber));
}
function validateProduct(input: Record<string, unknown>, partial = false) {
  const clean: Record<string, unknown> = {};
  for (const [key, max] of [
    ["name", 150],
    ["slug", 100],
    ["description", 3000],
    ["category", 80],
    ["material", 200],
    ["care", 1000],
  ] as const) {
    if (input[key] !== undefined)
      clean[key] = text(
        input[key],
        key,
        key === "care" || key === "material" ? 0 : 1,
        max,
      );
    else if (!partial && !["care", "material"].includes(key))
      throw new AppError(400, "INVALID_INPUT", `Please provide ${key}.`);
  }
  if (clean.slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(clean.slug as string))
    throw new AppError(
      400,
      "INVALID_INPUT",
      "Use lowercase words separated by hyphens for the product URL.",
    );
  if (input.boutiqueId !== undefined || !partial)
    clean.boutiqueId = uuid(input.boutiqueId, "boutiqueId");
  if (input.photographyPermissionConfirmed !== undefined) {
    if (typeof input.photographyPermissionConfirmed !== "boolean")
      throw new AppError(
        400,
        "INVALID_INPUT",
        "Confirm the photography permission.",
      );
    clean.photographyPermissionConfirmed = input.photographyPermissionConfirmed;
  }
  if (input.status !== undefined) {
    if (
      !partial ||
      !["draft", "published", "archived"].includes(String(input.status))
    )
      throw new AppError(
        400,
        "INVALID_INPUT",
        "Choose a valid product status.",
      );
    clean.status = input.status;
  }
  if (input.images !== undefined) {
    if (!Array.isArray(input.images) || input.images.length > 8)
      throw new AppError(
        400,
        "INVALID_INPUT",
        "Use at most eight product images.",
      );
    const allowedOrigin = new URL(requireEnvironment().url).origin;
    clean.images = input.images.map((raw) => {
      const image = object(raw);
      const url = new URL(text(image.url, "image URL", 1, 1500));
      if (
        url.origin !== allowedOrigin ||
        !url.pathname.startsWith("/storage/v1/object/public/catalogue/")
      )
        throw new AppError(
          400,
          "INVALID_IMAGE",
          "Use an approved catalogue image uploaded to NOOL storage.",
        );
      return {
        url: url.toString(),
        alt: text(image.alt, "image description", 1, 250),
      };
    });
  }
  if (!partial) {
    if (
      !Array.isArray(input.variants) ||
      !input.variants.length ||
      input.variants.length > 50
    )
      throw new AppError(
        400,
        "INVALID_INPUT",
        "Add between 1 and 50 variants.",
      );
    clean.variants = input.variants.map((raw) => {
      const variant = object(raw);
      const mode = variant.fulfilmentMode;
      if (mode !== "dubai_stock" && mode !== "made_to_order")
        throw new AppError(400, "INVALID_INPUT", "Choose a fulfilment mode.");
      const min =
        mode === "made_to_order"
          ? integer(variant.leadTimeMinDays, "minimum lead time", 1, 365)
          : null;
      const max =
        mode === "made_to_order"
          ? integer(variant.leadTimeMaxDays, "maximum lead time", min!, 365)
          : null;
      return {
        sku: text(variant.sku, "SKU", 2, 80),
        size: text(variant.size, "size", 1, 30),
        color: text(variant.color, "colour", 1, 80),
        priceMinor: integer(variant.priceMinor, "price", 1, 10000000),
        quantity: integer(variant.quantity, "quantity", 0, 100000),
        fulfilmentMode: mode,
        leadTimeMinDays: min,
        leadTimeMaxDays: max,
      };
    });
  }
  return clean;
}
async function dispatch(ctx: RequestContext): Promise<unknown> {
  const { request } = ctx;
  const path = new URL(request.url).pathname
    .replace(/^\/api\//, "")
    .replace(/\/$/, "");
  const method = request.method;
  if (method === "GET" && path === "config") return publicConfig();
  if (method === "GET" && path === "catalog") return catalogue();
  if (method === "GET" && path === "auth/session") return sessionView(ctx);
  if (method === "GET" && (path === "requests" || path === "account/requests"))
    return { requests: await requestsFor(ctx) };
  const requestRoute = path.match(/^requests\/([^/]+)$/);
  if (method === "GET" && requestRoute) {
    const records = await requestsFor(ctx, uuid(requestRoute[1]));
    if (!records.length)
      throw new AppError(404, "NOT_FOUND", "This request is not available.");
    return records[0];
  }
  if (method === "GET" && path === "admin/dashboard") {
    const actor = await requireStaff(ctx);
    const dashboard = await rpc<AdminDashboard>(
      "nool_admin_dashboard",
      {},
      { token: actor.token },
    );
    const verifiedNumber = await verifiedWhatsappNumber();
    return {
      ...dashboard,
      requests: dashboard.requests.map((record) =>
        enrichRequest(record, verifiedNumber),
      ),
    };
  }
  if (!["POST", "PATCH"].includes(method))
    throw new AppError(404, "NOT_FOUND", "This service is not available.");
  requireEnvironment();
  assertSameOrigin(request);
  const body = object(await readJson(request));
  if (method === "POST" && path === "auth/otp") {
    const address = email(body.email);
    await limit("otp-ip", requestIp(request), 10, 600);
    await limit("otp-email", address, 3, 600);
    await supabase("/auth/v1/otp", {
      method: "POST",
      body: { email: address, create_user: true },
    });
    authIntent(ctx, address);
    return { emailSent: true };
  }
  if (method === "POST" && path === "auth/verify") {
    const address = email(body.email);
    const token = text(body.token, "code", 6, 8);
    if (!/^\d{6,8}$/.test(token) || authIntent(ctx) !== address)
      throw new AppError(
        400,
        "AUTH_FAILED",
        "Request a new code in this browser, then enter the code from your email.",
      );
    await limit("otp-verify", `${address}:${requestIp(request)}`, 8, 600);
    const tokens = await supabase<{
      access_token: string;
      refresh_token: string;
      expires_in: number;
    }>("/auth/v1/verify", {
      method: "POST",
      body: { type: "email", email: address, token },
    });
    storeTokens(ctx, tokens);
    ctx.setCookie("nool-signin", "", 0);
    // Read the newly issued cookie through the same server validation path.
    const sessionCookie = ctx.outgoingCookies.find((row) =>
      row.startsWith(ctx.cookieName("nool-session") + "="),
    );
    if (sessionCookie)
      ctx.cookies.set(
        ctx.cookieName("nool-session"),
        sessionCookie.split(";")[0].split("=").slice(1).join("="),
      );
    const verifiedActor = await currentActor(ctx);
    if (verifiedActor?.sessionId)
      await rpc(
        "nool_register_staff_session",
        {
          p_user_id: verifiedActor.user.id,
          p_session_id: verifiedActor.sessionId,
        },
        { privileged: true },
      );
    return sessionView(ctx);
  }
  if (method === "POST" && path === "auth/logout") {
    let remoteRevoked = false;
    try {
      const actor = await currentActor(ctx);
      if (actor) {
        if (actor.sessionId)
          await rpc(
            "nool_end_staff_session",
            { p_session_id: actor.sessionId },
            { privileged: true },
          );
        await supabase("/auth/v1/logout?scope=local", {
          method: "POST",
          token: actor.token,
        });
        remoteRevoked = true;
      }
    } catch {
      /* Local sign-out remains available during provider failure. */
    } finally {
      ctx.setCookie("nool-session", "", 0);
      ctx.setCookie("nool-signin", "", 0);
    }
    return { signedOut: true, remoteRevoked };
  }
  if (method === "POST" && path === "auth/mfa/enroll") {
    const actor = await requireStaff(
      ctx,
      ["owner", "operations", "catalogue"],
      false,
    );
    await limit("mfa-enroll", actor.user.id, 3, 3600);
    if (
      actor.user.factors?.some(
        (factor) =>
          factor.factor_type === "totp" && factor.status === "verified",
      )
    )
      throw new AppError(
        409,
        "MFA_ALREADY_ENROLLED",
        "Use your existing authenticator. Recovery requires the owner.",
      );
    const factor = await supabase<{
      id: string;
      totp: { qr_code: string; secret: string; uri: string };
    }>("/auth/v1/factors", {
      method: "POST",
      token: actor.token,
      body: { factor_type: "totp", friendly_name: `NOOL staff ${Date.now()}` },
    });
    return {
      factorId: factor.id,
      qrCode: factor.totp.qr_code,
      secret: factor.totp.secret,
      uri: factor.totp.uri,
    };
  }
  if (method === "POST" && path === "auth/mfa/verify") {
    const actor = await requireStaff(
      ctx,
      ["owner", "operations", "catalogue"],
      false,
    );
    const factorId = uuid(body.factorId, "factorId");
    const code = text(body.code, "authenticator code", 6, 6);
    if (
      !/^\d{6}$/.test(code) ||
      !actor.user.factors?.some(
        (factor) => factor.id === factorId && factor.factor_type === "totp",
      )
    )
      throw new AppError(
        400,
        "AUTH_FAILED",
        "Choose your authenticator and enter its current code.",
      );
    await limit("mfa-verify", actor.user.id, 8, 600);
    const challenge = await supabase<{ id: string }>(
      `/auth/v1/factors/${factorId}/challenge`,
      { method: "POST", token: actor.token, body: {} },
    );
    const tokens = await supabase<{
      access_token: string;
      refresh_token: string;
      expires_in: number;
    }>(`/auth/v1/factors/${factorId}/verify`, {
      method: "POST",
      token: actor.token,
      body: { challenge_id: challenge.id, code },
    });
    storeTokens(ctx, tokens, actor.session.loggedAt);
    const cookie = ctx.outgoingCookies
      .filter((row) => row.startsWith(ctx.cookieName("nool-session") + "="))
      .at(-1);
    if (cookie)
      ctx.cookies.set(
        ctx.cookieName("nool-session"),
        cookie.split(";")[0].split("=").slice(1).join("="),
      );
    return sessionView(ctx);
  }
  if (method === "POST" && path === "guest/session") {
    // This acknowledgement must reach the browser before an order write begins.
    guestHash(ctx, true);
    return { ready: true };
  }
  if (method === "POST" && path === "requests") {
    const env = requireEnvironment();
    if (!env.commerceEnabled || !env.whatsappConfigured)
      unavailable(
        "Ordering is not open yet. Your bag is saved in this browser; no request has been submitted.",
      );
    const verifiedNumber = await verifiedWhatsappNumber();
    if (!verifiedNumber)
      unavailable(
        "Ordering is not open yet. The business contact must be verified before a request can be submitted.",
      );
    const input = parseRequest(body);
    const actor = await currentActor(ctx);
    const browserGuest = guestHash(ctx);
    const hash = actor ? null : browserGuest;
    if (!actor && !hash)
      throw new AppError(
        409,
        "SESSION_REQUIRED",
        "Refresh your secure guest session before sending this request.",
      );
    const requestHash = digest(
      JSON.stringify({ ...input, idempotencyKey: undefined }),
    );
    if (browserGuest) {
      const recovered = await rpc<RequestRecord | null>(
        "nool_recover_guest_request",
        {
          p_guest_hash: browserGuest,
          p_idempotency_key: input.idempotencyKey,
          p_request_hash: requestHash,
        },
        { privileged: true },
      );
      if (recovered) return enrichRequest(recovered, verifiedNumber);
    }
    await limit("requests-ip", requestIp(request), 20, 3600);
    await limit("requests-actor", actor?.user.id || hash!, 10, 3600);
    const record = await rpc<RequestRecord>(
      "nool_create_request",
      {
        p_lines: input.items,
        p_customer: input.customer,
        p_note: input.note || "",
        p_expected_subtotal: input.expectedSubtotalMinor,
        p_idempotency_key: input.idempotencyKey,
        p_request_hash: requestHash,
        p_guest_hash: hash,
      },
      actor ? { token: actor.token } : { privileged: true },
    );
    return enrichRequest(record, verifiedNumber);
  }
  const actionRoute = path.match(
    /^admin\/requests\/([^/]+)\/(quote|confirm|status)$/,
  );
  if (method === "POST" && actionRoute) {
    const actor = await requireStaff(ctx, ["owner", "operations"]);
    const id = uuid(actionRoute[1]);
    const version = integer(body.expectedVersion, "version", 1, 1000000);
    let record: RequestRecord;
    if (actionRoute[2] === "quote")
      record = await rpc<RequestRecord>(
        "nool_quote_request",
        {
          p_id: id,
          p_version: version,
          p_shipping_minor: integer(
            body.shippingMinor,
            "delivery charge",
            0,
            1000000,
          ),
          p_delivery_note: text(body.deliveryNote, "delivery details", 3, 500),
        },
        { token: actor.token },
      );
    else if (actionRoute[2] === "confirm") {
      if (body.customerAccepted !== true)
        throw new AppError(
          400,
          "CUSTOMER_ACCEPTANCE_REQUIRED",
          "Confirm that the customer accepted the quoted total and delivery details.",
        );
      record = await rpc<RequestRecord>(
        "nool_confirm_request",
        { p_id: id, p_version: version, p_customer_accepted: true },
        { token: actor.token },
      );
    } else
      record = await rpc<RequestRecord>(
        "nool_transition_request",
        {
          p_id: id,
          p_version: version,
          p_status: text(body.status, "status", 3, 30),
          p_note: body.note ? text(body.note, "note", 0, 500) : "",
        },
        { token: actor.token },
      );
    return enrichRequest(record, await verifiedWhatsappNumber());
  }
  if (method === "POST" && path === "admin/products") {
    const actor = await requireStaff(ctx, ["owner", "catalogue"]);
    return rpc<Product>(
      "nool_create_product",
      { p_input: validateProduct(body) },
      { token: actor.token },
    );
  }
  if (method === "POST" && path === "admin/boutiques") {
    const actor = await requireStaff(ctx, ["owner", "catalogue"]);
    const slug = text(body.slug, "boutique URL", 1, 100);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
      throw new AppError(
        400,
        "INVALID_INPUT",
        "Use lowercase words separated by hyphens for the boutique URL.",
      );
    return rpc(
      "nool_create_boutique",
      {
        p_name: text(body.name, "boutique name", 1, 150),
        p_slug: slug,
        p_town: text(body.town, "town", 1, 100),
        p_description: text(body.description, "description", 1, 1500),
        p_agreement_confirmed:
          actor.staff.role === "owner" && body.agreementConfirmed === true,
      },
      { token: actor.token },
    );
  }
  const variantRoute = path.match(/^admin\/variants\/([^/]+)$/);
  if (method === "PATCH" && variantRoute) {
    const actor = await requireStaff(ctx, ["owner", "catalogue"]);
    return rpc(
      "nool_adjust_variant",
      {
        p_id: uuid(variantRoute[1]),
        p_expected_stock: integer(
          body.expectedStockOnHand,
          "previous stock",
          0,
          100000,
        ),
        p_stock: integer(body.stockOnHand, "stock", 0, 100000),
        p_price:
          body.priceMinor === undefined
            ? null
            : integer(body.priceMinor, "price", 1, 10000000),
        p_reason: text(body.reason, "adjustment reason", 3, 500),
      },
      { token: actor.token },
    );
  }
  const productRoute = path.match(/^admin\/products\/([^/]+)$/);
  if (method === "PATCH" && productRoute) {
    const actor = await requireStaff(ctx, ["owner", "catalogue"]);
    return rpc<Product>(
      "nool_update_product",
      { p_id: uuid(productRoute[1]), p_input: validateProduct(body, true) },
      { token: actor.token },
    );
  }
  throw new AppError(404, "NOT_FOUND", "This service is not available.");
}
export async function handleApi(request: Request): Promise<Response> {
  const ctx = new RequestContext(request);
  try {
    return ctx.json({ data: await dispatch(ctx), error: null });
  } catch (error) {
    if (error instanceof AppError)
      return ctx.json({ data: null, error: error.toJSON() }, error.status);
    // Keep payloads, credentials, PII, database messages and stack traces out of responses/logs.
    console.error("NOOL_API_FAILURE", {
      method: request.method,
      errorType: error instanceof Error ? error.name : "Unknown",
    });
    return ctx.json(
      {
        data: null,
        error: {
          code: "INTERNAL_ERROR",
          message: "We could not complete this action. Please try again.",
        },
      },
      500,
    );
  }
}
