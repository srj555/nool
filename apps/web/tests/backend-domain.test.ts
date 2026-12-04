import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { seal, unseal } from "../src/lib/server/crypto";
import {
  allowedTransition,
  parseRequest,
  whatsappLink,
} from "../src/lib/server/domain";
import { handleApi } from "../src/lib/server/api";
import { environment } from "../src/lib/server/env";
import { assertSameOrigin } from "../src/lib/server/http";
import type { RequestLine } from "../src/lib/contracts";

const variantId = "00000000-0000-4000-8000-000000000001";
const input = {
  items: [{ variantId, quantity: 2, expectedUnitPriceMinor: 15900 }],
  customer: {
    name: "Test Customer",
    email: "tester@example.test",
    emirate: "Dubai",
  },
  expectedSubtotalMinor: 31800,
  idempotencyKey: "00000000-0000-4000-8000-000000000002",
};

test("request contract rejects negative quantities, duplicate lines and unsupported delivery areas", () => {
  assert.throws(() =>
    parseRequest({ ...input, items: [{ ...input.items[0], quantity: -1 }] }),
  );
  assert.throws(() =>
    parseRequest({ ...input, items: [input.items[0], input.items[0]] }),
  );
  assert.throws(
    () =>
      parseRequest({
        ...input,
        customer: { ...input.customer, emirate: "Sharjah" },
      }),
    /first release serves Dubai/,
  );
});
test("request contract requires per-line displayed price and removes injected permissions or totals", () => {
  assert.throws(() =>
    parseRequest({ ...input, items: [{ variantId, quantity: 2 }] }),
  );
  const parsed = parseRequest({
    ...input,
    role: "owner",
    totalMinor: 1,
    items: [{ ...input.items[0], priceMinor: 1 }],
    customer: { ...input.customer, userId: "victim" },
  });
  assert.equal("role" in parsed, false);
  assert.equal("priceMinor" in parsed.items[0], false);
  assert.equal("userId" in parsed.customer, false);
});
test("fulfilment transitions do not permit arbitrary confirmation, delivery or repeated cancellation", () => {
  assert.equal(allowedTransition("requested", "confirmed"), false);
  assert.equal(allowedTransition("confirmed", "delivered"), false);
  assert.equal(allowedTransition("cancelled", "cancelled"), false);
  assert.equal(allowedTransition("confirmed", "packed"), true);
  assert.equal(allowedTransition("packed", "dispatched"), true);
});
test("session envelope rejects tampering and the wrong secret without exposing tokens", () => {
  const secret = randomBytes(32).toString("hex");
  const envelope = seal(
    { accessToken: "private-access-token", expiresAt: 123 },
    secret,
  );
  assert.equal(envelope.includes("private-access-token"), false);
  assert.deepEqual(unseal(envelope, secret), {
    accessToken: "private-access-token",
    expiresAt: 123,
  });
  assert.equal(unseal(envelope, randomBytes(32).toString("hex")), null);
  const changed =
    envelope.slice(0, 20) +
    (envelope[20] === "A" ? "B" : "A") +
    envelope.slice(21);
  assert.equal(unseal(changed, secret), null);
  assert.equal(unseal("bad.payload", secret), null);
});
test("WhatsApp handoff is recipient-specific and does not imply confirmation or include customer secrets", () => {
  const line = {
    variantId,
    sku: "TEST-M",
    productName: "Test Dress",
    boutiqueName: "Test Studio",
    size: "M",
    color: "Black",
    quantity: 1,
    unitPriceMinor: 15900,
    lineTotalMinor: 15900,
    fulfilmentMode: "dubai_stock",
    leadTimeMinDays: null,
    leadTimeMaxDays: null,
  } satisfies RequestLine;
  assert.equal(whatsappLink("", "NOOL-TEST", [line], 15900), null);
  const url = new URL(
    whatsappLink("971500000000", "NOOL-TEST", [line], 15900)!,
  );
  assert.equal(url.hostname, "wa.me");
  assert.equal(url.pathname, "/971500000000");
  assert.match(url.searchParams.get("text")!, /not a confirmed order/);
  assert.match(url.searchParams.get("text")!, /AED 159\.00/);
});
test("unconfigured deployment serves only labelled sample catalogue and rejects every write", async () => {
  const keys = [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SECRET_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "SESSION_SECRET",
    "APP_ORIGIN",
    "NOOL_COMMERCE_ENABLED",
    "NOOL_WHATSAPP_NUMBER",
  ];
  const saved = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  try {
    for (const key of keys) delete process.env[key];
    const config = await handleApi(
      new Request("https://preview.example.test/api/config"),
    );
    const configBody = await config.json();
    assert.equal(configBody.data.orderingEnabled, false);
    assert.equal(configBody.data.authEnabled, false);
    assert.match(config.headers.get("cache-control")!, /no-store/);
    const catalogue = await (
      await handleApi(new Request("https://preview.example.test/api/catalog"))
    ).json();
    assert.equal(catalogue.data.source, "sample");
    assert.ok(
      catalogue.data.products.every(
        (product: { isExample: boolean }) => product.isExample,
      ),
    );
    for (const path of [
      "requests",
      "auth/otp",
      "auth/verify",
      "guest/session",
      "admin/products",
      "admin/boutiques",
      "auth/mfa/enroll",
    ]) {
      const response = await handleApi(
        new Request(`https://preview.example.test/api/${path}`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://preview.example.test",
          },
          body: JSON.stringify(input),
        }),
      );
      assert.equal(response.status, 503, path);
      const body = await response.json();
      assert.equal(body.data, null, path);
      assert.equal(body.error.code, "SERVICE_NOT_CONFIGURED", path);
    }
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://attacker.example.test";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "p".repeat(40);
    process.env.SUPABASE_SECRET_KEY = "s".repeat(40);
    process.env.SESSION_SECRET = "x".repeat(64);
    process.env.APP_ORIGIN = "https://nool.example.test";
    assert.equal(environment().configured, false);
    assert.throws(
      () =>
        assertSameOrigin(
          new Request("https://nool.example.test/api/requests", {
            method: "POST",
            headers: {
              origin: "https://attacker.example.test",
              "content-type": "application/json",
            },
            body: "{}",
          }),
        ),
      /Open NOOL directly/,
    );
  } finally {
    for (const key of keys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  }
});

test("a database/environment WhatsApp mismatch blocks writes and suppresses unsafe handoff links", async () => {
  const values: Record<string, string> = {
    NEXT_PUBLIC_SUPABASE_URL: "https://nool-test.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_" + "p".repeat(40),
    SUPABASE_SECRET_KEY: "sb_secret_" + "s".repeat(40),
    SESSION_SECRET: "x".repeat(64),
    APP_ORIGIN: "https://nool.example.test",
    NOOL_COMMERCE_ENABLED: "true",
    NOOL_WHATSAPP_NUMBER: "971500000000",
  };
  const saved = Object.fromEntries(
    Object.keys(values).map((key) => [key, process.env[key]]),
  );
  const originalFetch = globalThis.fetch;
  const calls: string[] = [];
  try {
    Object.assign(process.env, values);
    globalThis.fetch = async (url) => {
      const path = new URL(String(url)).pathname;
      calls.push(path);
      if (path.endsWith("/nool_ordering_ready")) return Response.json(false);
      if (path.endsWith("/nool_guest_requests")) {
        return Response.json([
          {
            id: variantId,
            reference: "NOOL-TEST",
            status: "requested",
            version: 1,
            items: [],
            customer: input.customer,
            note: "",
            subtotalMinor: 31800,
            shippingMinor: null,
            totalMinor: null,
            deliveryNote: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + 86400000).toISOString(),
            whatsappUrl: null,
            paymentStatus: "not_collected",
          },
        ]);
      }
      throw new Error(`Unexpected provider call: ${path}`);
    };
    const response = await handleApi(
      new Request("https://nool.example.test/api/requests", {
        method: "POST",
        headers: {
          origin: values.APP_ORIGIN,
          "content-type": "application/json",
        },
        body: JSON.stringify(input),
      }),
    );
    assert.equal(response.status, 503);
    assert.deepEqual(calls, ["/rest/v1/rpc/nool_ordering_ready"]);
    const cookie = seal(
      { token: "g".repeat(43), expiresAt: Date.now() + 60000 },
      values.SESSION_SECRET,
    );
    const listed = await handleApi(
      new Request("https://nool.example.test/api/requests", {
        headers: { cookie: `__Host-nool-guest=${cookie}` },
      }),
    );
    assert.equal(listed.status, 200);
    assert.equal((await listed.json()).data.requests[0].whatsappUrl, null);
    assert.equal(
      calls.some((path) => path.endsWith("/nool_create_request")),
      false,
    );
  } finally {
    globalThis.fetch = originalFetch;
    for (const key of Object.keys(values)) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  }
});
