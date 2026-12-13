import { before, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import {
  DEMO_USERS,
  callLocal,
  createLocalDatabase,
} from "../src/lib/server/local-db";

// Runs both real migrations plus the demo seed in local PostgreSQL/WASM.
let db: PGlite;
const owner = { role: "authenticated" as const, user: DEMO_USERS.owner.id };
const ops = { role: "authenticated" as const, user: DEMO_USERS.operations.id };
const cat = { role: "authenticated" as const, user: DEMO_USERS.catalogue.id };
const anon = { role: "anon" as const };
type Inventory = {
  variants: {
    id: string;
    productId: string;
    stockOnHand: number;
    reservedQuantity: number;
    wholesaleMinor?: number;
    fulfilmentMode: string;
  }[];
  movements: unknown[];
};
before(async () => {
  db = await createLocalDatabase(true);
});

test("demo seed produces a live catalogue and an order desk at every stage", async () => {
  const catalogue = await callLocal<{ products: unknown[]; boutiques: unknown[] }>(db, "nool_catalogue", {}, anon);
  assert.equal(catalogue.products.length, 6);
  assert.equal(catalogue.boutiques.length, 3);
  const dashboard = await callLocal<{ requests: { status: string }[] }>(db, "nool_admin_dashboard", {}, owner);
  assert.deepEqual(
    [...new Set(dashboard.requests.map((r) => r.status))].sort(),
    ["confirmed", "delivered", "packed", "quoted", "requested"],
  );
  const insights = await callLocal<{ funnel: { requests30d: number; whatsappOpened30d: number }; stock: { physicalUnits: number } }>(db, "nool_admin_insights", {}, owner);
  assert.equal(insights.funnel.requests30d, 6);
  assert.equal(insights.funnel.whatsappOpened30d, 5);
  assert.ok(insights.stock.physicalUnits > 0);
});

test("wholesale cost is visible to the owner only and never in the public catalogue", async () => {
  const asOwner = await callLocal<Inventory>(db, "nool_admin_inventory", {}, owner);
  const asCatalogue = await callLocal<Inventory>(db, "nool_admin_inventory", {}, cat);
  assert.ok(asOwner.variants.some((v) => typeof v.wholesaleMinor === "number"));
  assert.ok(asCatalogue.variants.every((v) => v.wholesaleMinor === undefined));
  const catalogue = await callLocal(db, "nool_catalogue", {}, anon);
  assert.equal(JSON.stringify(catalogue).includes("wholesale"), false);
  await assert.rejects(
    callLocal(db, "nool_admin_set_variant_cost", { p_variant_id: asOwner.variants[0].id, p_wholesale_minor: 1, p_currency: "INR", p_landed_aed_minor: null }, cat),
    /STAFF_REQUIRED/,
  );
});

test("variants can be added and edited, but reserved variants cannot be retired", async () => {
  const inventory = await callLocal<Inventory>(db, "nool_admin_inventory", {}, owner);
  const reserved = inventory.variants.find((v) => v.reservedQuantity > 0)!;
  await assert.rejects(
    callLocal(db, "nool_admin_save_variant", {
      p_product_id: reserved.productId,
      p_variant_id: reserved.id,
      p_input: { fulfilmentMode: "dubai_stock", active: false },
      p_reason: "Retire size",
    }, cat),
    /VARIANT_RESERVED/,
  );
  const added = await callLocal<{ id: string; stockOnHand: number }>(db, "nool_admin_save_variant", {
    p_product_id: reserved.productId,
    p_variant_id: null,
    p_input: { sku: "NEW-XXL", size: "XXL", color: "As pictured", priceMinor: 19900, quantity: 2, fulfilmentMode: "dubai_stock" },
    p_reason: "New size received",
  }, cat);
  assert.equal(added.stockOnHand, 2);
  const after = await callLocal<Inventory>(db, "nool_admin_inventory", {}, owner);
  assert.ok(after.movements.length > inventory.movements.length);
  await assert.rejects(
    callLocal(db, "nool_admin_save_variant", { p_product_id: reserved.productId, p_variant_id: null, p_input: { fulfilmentMode: "dubai_stock" }, p_reason: "x" }, ops),
    /STAFF_REQUIRED|INVALID_INPUT/,
  );
});

test("only the owner opens boutiques, and only after the seller agreement", async () => {
  const dashboard = await callLocal<{ boutiques: { id: string; active: boolean; sellerAgreementConfirmed: boolean }[] }>(db, "nool_admin_dashboard", {}, owner);
  const pending = dashboard.boutiques.find((b) => !b.active)!;
  await assert.rejects(callLocal(db, "nool_admin_update_boutique", { p_id: pending.id, p_input: { active: true } }, cat), /STAFF_REQUIRED/);
  await assert.rejects(callLocal(db, "nool_admin_update_boutique", { p_id: pending.id, p_input: { active: true } }, owner), /AGREEMENT_REQUIRED/);
  const opened = await callLocal<{ active: boolean }>(db, "nool_admin_update_boutique", { p_id: pending.id, p_input: { active: true, sellerAgreementConfirmed: true } }, owner);
  assert.equal(opened.active, true);
  const edited = await callLocal<{ town: string }>(db, "nool_admin_update_boutique", { p_id: pending.id, p_input: { town: "Thiruvananthapuram" } }, cat);
  assert.equal(edited.town, "Thiruvananthapuram");
});

test("staff administration protects the last owner and revokes sessions on removal", async () => {
  await assert.rejects(callLocal(db, "nool_admin_staff", {}, ops), /STAFF_REQUIRED/);
  await assert.rejects(
    callLocal(db, "nool_admin_update_staff", { p_user_id: DEMO_USERS.owner.id, p_role: "operations", p_active: true }, owner),
    /CANNOT_CHANGE_SELF/,
  );
  await assert.rejects(callLocal(db, "nool_admin_add_staff", { p_email: "nobody@demo.nool", p_role: "catalogue" }, owner), /STAFF_USER_NOT_FOUND/);
  const added = await callLocal<{ email: string; role: string }[]>(db, "nool_admin_add_staff", { p_email: "aisha@demo.nool", p_role: "catalogue" }, owner);
  assert.ok(added.some((s) => s.email === "aisha@demo.nool" && s.role === "catalogue"));
  await callLocal(db, "nool_admin_update_staff", { p_user_id: DEMO_USERS.operations.id, p_role: "operations", p_active: false }, owner);
  await assert.rejects(callLocal(db, "nool_admin_dashboard", {}, ops), /STAFF_REQUIRED/);
  await callLocal(db, "nool_admin_update_staff", { p_user_id: DEMO_USERS.operations.id, p_role: "operations", p_active: true }, owner);
});

test("settings are owner-only and ordering cannot open without a business number", async () => {
  await assert.rejects(callLocal(db, "nool_admin_update_settings", { p_input: { orderingEnabled: false } }, ops), /STAFF_REQUIRED/);
  await assert.rejects(
    callLocal(db, "nool_admin_update_settings", { p_input: { whatsappNumber: null, orderingEnabled: true } }, owner),
    /WHATSAPP_REQUIRED/,
  );
  const saved = await callLocal<{ defaultDeliveryMinor: number }>(db, "nool_admin_update_settings", { p_input: { defaultDeliveryMinor: 2000 } }, owner);
  assert.equal(saved.defaultDeliveryMinor, 2000);
});

test("activity is role-scoped: catalogue staff never see order events", async () => {
  const asCatalogue = await callLocal<{ action: string }[]>(db, "nool_admin_activity", { p_entity_id: null }, cat);
  assert.ok(asCatalogue.every((event) => !event.action.startsWith("request.") && !event.action.startsWith("staff.")));
  const asOwner = await callLocal<{ action: string }[]>(db, "nool_admin_activity", { p_entity_id: null }, owner);
  assert.ok(asOwner.some((event) => event.action.startsWith("request.")));
});

test("WhatsApp handoff signal only marks the caller's own request", async () => {
  const dashboard = await callLocal<{ requests: { id: string; whatsappOpenedAt: string | null }[] }>(db, "nool_admin_dashboard", {}, owner);
  const unopened = dashboard.requests.find((r) => !r.whatsappOpenedAt)!;
  assert.equal(
    await callLocal(db, "nool_mark_whatsapp_opened", { p_id: unopened.id, p_guest_hash: "f".repeat(64) }, { role: "service_role" }),
    false,
  );
});
