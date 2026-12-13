import "server-only";
import { randomUUID } from "node:crypto";
import type {
  ActivityEvent,
  AdminDashboard,
  AdminInsights,
  AdminInventory,
  CommerceSettings,
  StaffMember,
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
  demoSignIn,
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
    authEnabled: ready && !env.demo,
    staffAuthEnabled: ready,
    businessWhatsappConfigured: env.whatsappConfigured,
    currency: "AED",
    demo: env.demo,
    messages: env.demo
      ? [
          "Demo store with practice data. Nothing you send here is a real order.",
        ]
      : orderingEnabled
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
    const env = requireEnvironment();
    clean.images = input.images.map((raw) => {
      const image = object(raw);
      const value = text(image.url, "image URL", 1, 1500);
      if (env.demo) {
        // The demo has no media storage; it reuses the bundled catalogue photographs.
        if (!/^\/img\/[a-f0-9]{32}\.jpg$/.test(value))
          throw new AppError(
            400,
            "INVALID_IMAGE",
            "In the demo, choose one of the existing catalogue photographs.",
          );
        return { url: value, alt: text(image.alt, "image description", 1, 250) };
      }
      const allowedOrigin = new URL(env.url).origin;
      const url = new URL(value);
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
  if (method === "GET" && path.startsWith("admin/")) {
    const reads: Record<string, [StaffRole[], string]> = {
      "admin/inventory": [["owner", "catalogue", "operations"], "nool_admin_inventory"],
      "admin/staff": [["owner"], "nool_admin_staff"],
      "admin/settings": [["owner", "operations", "catalogue"], "nool_admin_settings"],
      "admin/insights": [["owner", "operations", "catalogue"], "nool_admin_insights"],
    };
    const read = reads[path];
    if (read) {
      const actor = await requireStaff(ctx, read[0]);
      return rpc<AdminInventory | StaffMember[] | CommerceSettings | AdminInsights>(
        read[1],
        {},
        { token: actor.token },
      );
    }
    const activity = path.match(/^admin\/activity(?:\/([^/]+))?$/);
    if (activity) {
      const actor = await requireStaff(ctx);
      return rpc<ActivityEvent[]>(
        "nool_admin_activity",
        { p_entity_id: activity[1] ? uuid(activity[1]) : null },
        { token: actor.token },
      );
    }
  }
  if (!["POST", "PATCH"].includes(method))
    throw new AppError(404, "NOT_FOUND", "This service is not available.");
  requireEnvironment();
  if (method === "POST" && path === "admin/media") {
    assertSameOrigin(request, "image/");
    return uploadMedia(ctx);
  }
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
      ctx.setCookie("nool-demo", "", 0);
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
  if (method === "POST" && path === "demo/sign-in") {
    const role = text(body.role, "role", 3, 20);
    if (!["owner", "operations", "catalogue"].includes(role))
      throw new AppError(400, "INVALID_INPUT", "Choose a demo role.");
    demoSignIn(ctx, role as StaffRole);
    return sessionView(ctx);
  }
  const openedRoute = path.match(/^requests\/([^/]+)\/whatsapp-opened$/);
  if (method === "POST" && openedRoute) {
    // A funnel signal only: it records a tap, not a sent message.
    const id = uuid(openedRoute[1]);
    const actor = await currentActor(ctx);
    if (actor)
      return {
        recorded: await rpc<boolean>(
          "nool_mark_whatsapp_opened",
          { p_id: id },
          { token: actor.token },
        ),
      };
    const hash = guestHash(ctx);
    if (!hash) return { recorded: false };
    return {
      recorded: await rpc<boolean>(
        "nool_mark_whatsapp_opened",
        { p_id: id, p_guest_hash: hash },
        { privileged: true },
      ),
    };
  }
  const boutiqueRoute = path.match(/^admin\/boutiques\/([^/]+)$/);
  if (method === "PATCH" && boutiqueRoute) {
    const actor = await requireStaff(ctx, ["owner", "catalogue"]);
    const input: Record<string, unknown> = {};
    for (const [key, min, max] of [
      ["name", 1, 150],
      ["town", 1, 100],
      ["description", 1, 1500],
      ["contactName", 0, 150],
    ] as const)
      if (body[key] !== undefined) input[key] = text(body[key], key, min, max);
    for (const key of ["active", "sellerAgreementConfirmed"] as const)
      if (body[key] !== undefined) {
        if (typeof body[key] !== "boolean")
          throw new AppError(400, "INVALID_INPUT", "Please check the boutique status.");
        input[key] = body[key];
      }
    return rpc(
      "nool_admin_update_boutique",
      { p_id: uuid(boutiqueRoute[1]), p_input: input },
      { token: actor.token },
    );
  }
  const saveVariant = path.match(/^admin\/products\/([^/]+)\/variants(?:\/([^/]+))?$/);
  if (method === "POST" && saveVariant) {
    const actor = await requireStaff(ctx, ["owner", "catalogue"]);
    const mode = body.fulfilmentMode;
    if (mode !== "dubai_stock" && mode !== "made_to_order")
      throw new AppError(400, "INVALID_INPUT", "Choose a fulfilment mode.");
    const creating = !saveVariant[2];
    const input: Record<string, unknown> = { fulfilmentMode: mode };
    if (creating || body.sku !== undefined) input.sku = text(body.sku, "SKU", 2, 80);
    if (creating || body.size !== undefined) input.size = text(body.size, "size", 1, 30);
    if (creating || body.color !== undefined) input.color = text(body.color, "colour", 1, 80);
    if (creating || body.priceMinor !== undefined)
      input.priceMinor = integer(body.priceMinor, "price", 1, 10000000);
    if (creating) input.quantity = integer(body.quantity ?? 0, "quantity", 0, 100000);
    if (mode === "made_to_order") {
      input.leadTimeMinDays = integer(body.leadTimeMinDays, "minimum lead time", 1, 365);
      input.leadTimeMaxDays = integer(
        body.leadTimeMaxDays,
        "maximum lead time",
        input.leadTimeMinDays as number,
        365,
      );
    }
    if (body.active !== undefined) {
      if (typeof body.active !== "boolean")
        throw new AppError(400, "INVALID_INPUT", "Please check the variant status.");
      input.active = body.active;
    }
    return rpc(
      "nool_admin_save_variant",
      {
        p_product_id: uuid(saveVariant[1]),
        p_variant_id: saveVariant[2] ? uuid(saveVariant[2]) : null,
        p_input: input,
        p_reason: text(body.reason ?? (creating ? "New variant" : "Variant edited"), "reason", 3, 500),
      },
      { token: actor.token },
    );
  }
  const costRoute = path.match(/^admin\/variants\/([^/]+)\/cost$/);
  if (method === "POST" && costRoute) {
    const actor = await requireStaff(ctx, ["owner"]);
    const currency = body.currency === "AED" ? "AED" : body.currency === "INR" ? "INR" : null;
    if (!currency) throw new AppError(400, "INVALID_INPUT", "Choose INR or AED.");
    return rpc(
      "nool_admin_set_variant_cost",
      {
        p_variant_id: uuid(costRoute[1]),
        p_wholesale_minor: integer(body.wholesaleMinor, "wholesale cost", 0, 100000000),
        p_currency: currency,
        p_landed_aed_minor:
          body.landedAedMinor === null || body.landedAedMinor === undefined
            ? null
            : integer(body.landedAedMinor, "landed cost", 0, 100000000),
      },
      { token: actor.token },
    );
  }
  if (method === "POST" && path === "admin/staff") {
    const actor = await requireStaff(ctx, ["owner"]);
    const role = text(body.role, "role", 3, 20);
    if (!["owner", "operations", "catalogue"].includes(role))
      throw new AppError(400, "INVALID_INPUT", "Choose a role.");
    return rpc<StaffMember[]>(
      "nool_admin_add_staff",
      { p_email: email(body.email), p_role: role },
      { token: actor.token },
    );
  }
  const staffRoute = path.match(/^admin\/staff\/([^/]+)$/);
  if (method === "PATCH" && staffRoute) {
    const actor = await requireStaff(ctx, ["owner"]);
    const role = text(body.role, "role", 3, 20);
    if (!["owner", "operations", "catalogue"].includes(role) || typeof body.active !== "boolean")
      throw new AppError(400, "INVALID_INPUT", "Choose a role and status.");
    return rpc<StaffMember[]>(
      "nool_admin_update_staff",
      { p_user_id: uuid(staffRoute[1]), p_role: role, p_active: body.active },
      { token: actor.token },
    );
  }
  if (method === "PATCH" && path === "admin/settings") {
    const actor = await requireStaff(ctx, ["owner"]);
    const input: Record<string, unknown> = {};
    if (body.orderingEnabled !== undefined) {
      if (typeof body.orderingEnabled !== "boolean")
        throw new AppError(400, "INVALID_INPUT", "Choose whether ordering is open.");
      input.orderingEnabled = body.orderingEnabled;
    }
    if (body.whatsappNumber !== undefined) {
      const number = body.whatsappNumber === null ? null : text(body.whatsappNumber, "WhatsApp number", 8, 16).replace(/^\+/, "");
      if (number !== null && !/^[1-9]\d{7,14}$/.test(number))
        throw new AppError(400, "INVALID_INPUT", "Enter the number with country code, digits only, like 9715XXXXXXXX.");
      input.whatsappNumber = number;
    }
    for (const key of ["defaultDeliveryMinor", "freeDeliveryThresholdMinor"] as const)
      if (body[key] !== undefined) input[key] = integer(body[key], key, 0, 10000000);
    if (body.supportEmail !== undefined)
      input.supportEmail = body.supportEmail === null || body.supportEmail === "" ? null : email(body.supportEmail);
    return rpc<CommerceSettings>(
      "nool_admin_update_settings",
      { p_input: input },
      { token: actor.token },
    );
  }
  throw new AppError(404, "NOT_FOUND", "This service is not available.");
}
const IMAGE_TYPES: Record<string, { ext: string; magic: (b: Buffer) => boolean }> = {
  "image/jpeg": { ext: "jpg", magic: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  "image/png": { ext: "png", magic: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  "image/webp": { ext: "webp", magic: (b) => b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP" },
};
/** Uploads one approved catalogue photograph to the public `catalogue` bucket. */
async function uploadMedia(ctx: RequestContext) {
  const env = requireEnvironment();
  await requireStaff(ctx, ["owner", "catalogue"]);
  if (env.demo)
    throw new AppError(
      409,
      "DEMO_MODE",
      "Photo upload needs the real storage service. In the demo, choose one of the existing photographs.",
    );
  const type = (ctx.request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  const kind = IMAGE_TYPES[type];
  const maxBytes = 4 * 1024 * 1024;
  if (!kind) throw new AppError(415, "INVALID_IMAGE", "Upload a JPEG, PNG or WebP photograph.");
  if (Number(ctx.request.headers.get("content-length") || 0) > maxBytes)
    throw new AppError(413, "PAYLOAD_TOO_LARGE", "Use a photograph under 4 MB.");
  const bytes = Buffer.from(await ctx.request.arrayBuffer());
  if (bytes.length > maxBytes || bytes.length < 100 || !kind.magic(bytes))
    throw new AppError(400, "INVALID_IMAGE", "This file is not a supported photograph under 4 MB.");
  const objectPath = `products/${randomUUID()}.${kind.ext}`;
  let response: Response;
  try {
    response = await fetch(`${env.url}/storage/v1/object/catalogue/${objectPath}`, {
      method: "POST",
      headers: {
        apikey: env.secretKey,
        ...(env.secretKey.startsWith("sb_secret_") ? {} : { Authorization: `Bearer ${env.secretKey}` }),
        "Content-Type": type,
        "Cache-Control": "31536000",
        "x-upsert": "false",
      },
      body: bytes,
      redirect: "error",
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new AppError(503, "BACKEND_UNAVAILABLE", "The photograph could not be uploaded. Please try again.");
  }
  if (!response.ok)
    throw new AppError(503, "BACKEND_UNAVAILABLE", "The photograph could not be stored. Check that the catalogue storage bucket exists.");
  return { url: `${new URL(env.url).origin}/storage/v1/object/public/catalogue/${objectPath}` };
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
