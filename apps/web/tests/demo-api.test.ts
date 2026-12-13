import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { handleApi } from "../src/lib/server/api";

// The demo runs the real API against an in-process database seeded with practice data.
const BASE = "https://demo.example.test";
const saved = { ...process.env };
let jar = new Map<string, string>();
before(() => {
  for (const key of ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SECRET_KEY", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "APP_ORIGIN"])
    delete process.env[key];
  process.env.NOOL_DEMO_MODE = "true";
});
after(() => {
  process.env = saved;
});
async function call<T = unknown>(path: string, method = "GET", body?: unknown, origin = BASE) {
  const headers: Record<string, string> = {
    cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "),
  };
  if (body !== undefined) {
    headers["content-type"] = "application/json";
    headers.origin = origin;
  }
  const response = await handleApi(
    new Request(`${BASE}/api/${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }),
  );
  for (const cookie of response.headers.getSetCookie()) {
    const [pair] = cookie.split(";");
    const index = pair.indexOf("=");
    const value = pair.slice(index + 1);
    if (value) jar.set(pair.slice(0, index), value);
    else jar.delete(pair.slice(0, index));
  }
  const json = (await response.json()) as { data: T; error: { code: string } | null };
  return { status: response.status, data: json.data, error: json.error };
}

test("demo store is labelled, open for practice orders and keeps customer email sign-in off", async () => {
  const config = await call<{ demo: boolean; orderingEnabled: boolean; authEnabled: boolean; staffAuthEnabled: boolean }>("config");
  assert.equal(config.data.demo, true);
  assert.equal(config.data.orderingEnabled, true);
  assert.equal(config.data.authEnabled, false);
  const otp = await call("auth/otp", "POST", { email: "someone@example.com" });
  assert.equal(otp.error?.code, "DEMO_MODE");
});

test("a guest practice request reaches the order desk with its WhatsApp tap recorded", async () => {
  jar = new Map();
  const catalogue = await call<{ products: { variants: { id: string; priceMinor: number; availableQuantity: number; fulfilmentMode: string }[] }[] }>("catalog");
  const variant = catalogue.data.products.flatMap((p) => p.variants).find((v) => v.fulfilmentMode === "dubai_stock" && v.availableQuantity > 0)!;
  await call("guest/session", "POST", {});
  const created = await call<{ id: string; reference: string; whatsappUrl: string }>("requests", "POST", {
    items: [{ variantId: variant.id, quantity: 1, expectedUnitPriceMinor: variant.priceMinor }],
    customer: { name: "Demo Shopper", phone: "+971500000000", emirate: "Dubai" },
    expectedSubtotalMinor: variant.priceMinor,
    idempotencyKey: crypto.randomUUID(),
  });
  assert.equal(created.status, 200, JSON.stringify(created.error));
  assert.match(created.data.whatsappUrl, /^https:\/\/wa\.me\/971000000000\?/);
  const opened = await call<{ recorded: boolean }>(`requests/${created.data.id}/whatsapp-opened`, "POST", {});
  assert.equal(opened.data.recorded, true);
  // Another browser cannot mark it.
  const guestJar = jar;
  jar = new Map();
  await call("guest/session", "POST", {});
  assert.equal((await call<{ recorded: boolean }>(`requests/${created.data.id}/whatsapp-opened`, "POST", {})).data.recorded, false);
  jar = new Map();
  await call("demo/sign-in", "POST", { role: "operations" });
  const desk = await call<{ requests: { reference: string; whatsappOpenedAt: string | null }[] }>("admin/dashboard");
  assert.ok(desk.data.requests.some((r) => r.reference === created.data.reference && r.whatsappOpenedAt));
  jar = guestJar;
});

test("demo staff roles see only their part of the workspace", async () => {
  jar = new Map();
  assert.equal((await call("admin/dashboard")).status, 401);
  await call("demo/sign-in", "POST", { role: "catalogue" });
  const desk = await call<{ role: string; requests: unknown[] }>("admin/dashboard");
  assert.equal(desk.data.role, "catalogue");
  assert.equal(desk.data.requests.length, 0);
  assert.equal((await call("admin/staff")).status, 403);
  const inventory = await call<{ variants: { wholesaleMinor?: number }[] }>("admin/inventory");
  assert.ok(inventory.data.variants.length > 0);
  assert.ok(inventory.data.variants.every((v) => v.wholesaleMinor === undefined));
  await call("auth/logout", "POST", {});
  await call("demo/sign-in", "POST", { role: "owner" });
  const staff = await call<{ email: string }[]>("admin/staff");
  assert.ok(staff.data.some((s) => s.email === "owner@demo.nool"));
  const insights = await call<{ funnel: { requests30d: number } }>("admin/insights");
  assert.ok(insights.data.funnel.requests30d >= 6);
});

test("demo writes still require same-origin JSON and demo media upload is refused politely", async () => {
  jar = new Map();
  const crossSite = await call("demo/sign-in", "POST", { role: "owner" }, "https://attacker.example.test");
  assert.equal(crossSite.error?.code, "ORIGIN_REJECTED");
  await call("demo/sign-in", "POST", { role: "owner" });
  const response = await handleApi(
    new Request(`${BASE}/api/admin/media`, {
      method: "POST",
      headers: { "content-type": "image/jpeg", origin: BASE, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") },
      body: new Uint8Array([0xff, 0xd8, 0xff, 0, 0]),
    }),
  );
  assert.equal(((await response.json()) as { error: { code: string } }).error.code, "DEMO_MODE");
});
