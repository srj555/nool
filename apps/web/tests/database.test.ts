import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";

// Executes the real SQL migration in local PostgreSQL/WASM. Identity-provider claims
// are deliberate test fixtures; this does not verify a hosted Supabase auth service.
const db = new PGlite();
const owner = "10000000-0000-4000-8000-000000000001";
const customer = "10000000-0000-4000-8000-000000000002";
const other = "10000000-0000-4000-8000-000000000003";
const session = "10000000-0000-4000-8000-000000000004";
const variant = "20000000-0000-4000-8000-000000000001";
const secondVariant = "20000000-0000-4000-8000-000000000002";
const product = "30000000-0000-4000-8000-000000000001";
const boutique = "40000000-0000-4000-8000-000000000001";
const guest = "a".repeat(64);
type Order = {
  id: string;
  reference: string;
  version: number;
  status: string;
  subtotalMinor: number;
  totalMinor: number | null;
  customer: Record<string, string>;
  items: { unitPriceMinor: number }[];
  expiresAt: string;
};

before(async () => {
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    create function auth.role() returns text language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claim.role',true),''),current_user) $$;
    create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
    grant usage on schema auth to anon,authenticated,service_role;`);
  for (const migration of [
    "202612040001_commerce_foundation.sql",
    "202612130001_admin_operations.sql",
  ])
    await db.exec(
      await readFile(
        new URL(`../../../supabase/migrations/${migration}`, import.meta.url),
        "utf8",
      ),
    );
});
after(async () => {
  await db.close();
});
beforeEach(async () => {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub','',false); select set_config('request.jwt.claim.role','',false); select set_config('request.jwt.claims','{}',false);
    delete from private.inventory_movements; delete from private.audit_log; delete from private.variant_costs; delete from private.rate_limits; delete from private.staff_login_sessions;
    delete from public.order_requests; delete from public.product_variants; delete from public.products; delete from public.boutiques; delete from public.staff_members;
    insert into auth.users(id) values('${owner}'),('${customer}'),('${other}') on conflict do nothing;
    insert into public.staff_members(user_id,role) values('${owner}','owner');
    insert into private.staff_login_sessions(session_id,user_id,expires_at) values('${session}','${owner}',now()+interval '8 hours');
    update private.commerce_settings set enabled=true,whatsapp_number='971500000000';
    insert into public.boutiques(id,slug,name,town,description,active,seller_agreement_confirmed) values('${boutique}','test-studio','Test Studio','Kochi','Synthetic test boutique',true,true);
    insert into public.products(id,boutique_id,slug,name,description,category,images,status,photography_permission_confirmed) values('${product}','${boutique}','test-dress','Test Dress','Synthetic test product','Dresses','[{"url":"https://test.supabase.co/storage/v1/object/public/catalogue/test.jpg","alt":"Test"}]','published',true);
    insert into public.product_variants(id,product_id,sku,size,color,price_minor,stock_on_hand,fulfilment_mode) values('${variant}','${product}','TEST-M','M','Black',15900,5,'dubai_stock'),('${secondVariant}','${product}','TEST-L','L','Black',18900,5,'dubai_stock');`);
});
async function asActor(
  user: string | null,
  aal = "aal1",
  role = "authenticated",
) {
  await db.exec("reset role");
  await db.query(
    `select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role',$2,false),set_config('request.jwt.claims',$3,false)`,
    [
      user || "",
      role,
      JSON.stringify({ aal, sub: user, session_id: session, role }),
    ],
  );
  await db.exec(`set role ${role}`);
}
async function call<T>(sql: string, parameters: unknown[] = []): Promise<T> {
  return (await db.query<{ result: T }>(sql, parameters)).rows[0].result;
}
async function create(
  options: {
    key?: string;
    hash?: string;
    guestHash?: string | null;
    lines?: unknown[];
    subtotal?: number;
    extraCustomer?: Record<string, unknown>;
  } = {},
) {
  return call<Order>(
    "select public.nool_create_request($1::jsonb,$2::jsonb,$3,$4,$5::uuid,$6,$7) as result",
    [
      JSON.stringify(
        options.lines || [
          { variantId: variant, quantity: 1, expectedUnitPriceMinor: 15900 },
        ],
      ),
      JSON.stringify({
        name: "Test Customer",
        phone: "+971500000001",
        emirate: "Dubai",
        ...options.extraCustomer,
      }),
      "",
      options.subtotal ?? 15900,
      options.key || randomUUID(),
      options.hash || "b".repeat(64),
      options.guestHash || null,
    ],
  );
}
async function quote(order: Order) {
  return call<Order>(
    "select public.nool_quote_request($1::uuid,$2,1500,$3) as result",
    [order.id, order.version, "Dubai delivery after customer confirmation"],
  );
}
async function confirm(order: Order) {
  return call<Order>(
    "select public.nool_confirm_request($1::uuid,$2,true) as result",
    [order.id, order.version],
  );
}
async function stock() {
  await db.exec("reset role");
  return (
    await db.query<{ stock_on_hand: number; reserved_quantity: number }>(
      "select stock_on_hand,reserved_quantity from public.product_variants where id=$1",
      [variant],
    )
  ).rows[0];
}

test("migration applies and public catalogue exposes published retail projections only", async () => {
  await db.exec(
    `insert into private.variant_costs(variant_id,wholesale_minor,wholesale_currency) values('${variant}',5000,'INR');`,
  );
  await asActor(null, "aal1", "anon");
  const catalog = await call<{ source: string; products: unknown[] }>(
    "select public.nool_catalogue() as result",
  );
  assert.equal(catalog.source, "database");
  assert.equal(catalog.products.length, 1);
  assert.equal(JSON.stringify(catalog).includes("wholesale"), false);
  assert.equal(JSON.stringify(catalog).includes("stockOnHand"), false);
  await assert.rejects(
    db.query("select * from private.variant_costs"),
    /permission denied/,
  );
  await assert.rejects(
    db.query("select * from public.order_requests"),
    /permission denied/,
  );
});
test("draft and unapproved/example products never enter public catalogue", async () => {
  await db.exec(`update public.products set status='draft';`);
  await asActor(null, "aal1", "anon");
  assert.equal(
    (
      await call<{ products: unknown[] }>(
        "select public.nool_catalogue() as result",
      )
    ).products.length,
    0,
  );
});
test("authoritative price snapshot ignores extra customer role/user fields and supports idempotent replay", async () => {
  await asActor(customer);
  const key = randomUUID();
  const first = await create({
    key,
    extraCustomer: { role: "owner", userId: other },
  });
  const replay = await create({ key });
  assert.equal(first.id, replay.id);
  assert.equal(first.subtotalMinor, 15900);
  assert.equal(first.totalMinor, null);
  assert.equal(first.customer.role, undefined);
  assert.equal(first.customer.userId, undefined);
  assert.ok(first.expiresAt);
  await assert.rejects(
    create({ key, hash: "c".repeat(64) }),
    /IDEMPOTENCY_CONFLICT/,
  );
});
test("per-line price checks reject offsetting changes even when the total is unchanged", async () => {
  await asActor(customer);
  await assert.rejects(
    create({
      subtotal: 34800,
      lines: [
        { variantId: variant, quantity: 1, expectedUnitPriceMinor: 16900 },
        {
          variantId: secondVariant,
          quantity: 1,
          expectedUnitPriceMinor: 17900,
        },
      ],
    }),
    /PRICE_CHANGED/,
  );
  await assert.rejects(
    create({ lines: [{ variantId: variant, quantity: 1 }] }),
    /INVALID_INPUT/,
  );
  await assert.rejects(create({ subtotal: 1 }), /PRICE_CHANGED/);
});
test("customer and guest request reads enforce owning identity without reference-based access", async () => {
  await asActor(customer);
  const own = await create();
  await asActor(other);
  assert.deepEqual(
    await call("select public.nool_my_requests($1::uuid) as result", [own.id]),
    [],
  );
  await assert.rejects(
    call("select public.nool_guest_requests($1,null) as result", [guest]),
    /permission denied/,
  );
  await asActor(null, "aal1", "service_role");
  const guestOrder = await create({ guestHash: guest });
  assert.equal(
    (
      await call<Order[]>(
        "select public.nool_guest_requests($1,$2::uuid) as result",
        [guest, guestOrder.id],
      )
    ).length,
    1,
  );
  assert.deepEqual(
    await call("select public.nool_guest_requests($1,$2::uuid) as result", [
      "d".repeat(64),
      guestOrder.id,
    ]),
    [],
  );
});
test("global idempotency prevents guest-to-account retry duplication and guest proof permits recovery", async () => {
  const key = randomUUID();
  await asActor(null, "aal1", "service_role");
  const initial = await create({ key, guestHash: guest });
  const recovered = await call<Order>(
    "select public.nool_recover_guest_request($1,$2::uuid,$3) as result",
    [guest, key, "b".repeat(64)],
  );
  assert.equal(recovered.id, initial.id);
  assert.equal(
    await call(
      "select public.nool_recover_guest_request($1,$2::uuid,$3) as result",
      ["d".repeat(64), key, "b".repeat(64)],
    ),
    null,
  );
  await asActor(customer);
  await assert.rejects(create({ key }), /duplicate key/);
});
test("database commerce gate blocks direct authenticated RPC when ordering is disabled", async () => {
  await db.exec("update private.commerce_settings set enabled=false");
  await asActor(customer);
  await assert.rejects(create(), /ORDERING_DISABLED/);
});
test("database per-actor abuse limit cannot be bypassed through direct RPC", async () => {
  await asActor(customer);
  for (let index = 0; index < 10; index++) await create();
  await assert.rejects(create(), /REQUEST_LIMIT_REACHED/);
});
test("admin RPC requires membership, MFA and a registered unexpired staff login", async () => {
  await asActor(customer, "aal2");
  await assert.rejects(
    call("select public.nool_admin_dashboard() as result"),
    /STAFF_REQUIRED/,
  );
  await asActor(owner, "aal1");
  await assert.rejects(
    call("select public.nool_admin_dashboard() as result"),
    /MFA_REQUIRED/,
  );
  await asActor(owner, "aal2");
  assert.ok(await call("select public.nool_admin_dashboard() as result"));
  await db.exec(
    "reset role; update private.staff_login_sessions set expires_at=now()-interval '1 second'",
  );
  await asActor(owner, "aal2");
  await assert.rejects(
    call("select public.nool_admin_dashboard() as result"),
    /STAFF_SESSION_EXPIRED/,
  );
  await assert.rejects(
    call(
      "select public.nool_register_staff_session($1::uuid,$2::uuid) as result",
      [owner, session],
    ),
    /permission denied/,
  );
});
test("two competing confirmations cannot reserve the final unit twice", async () => {
  await db.exec(
    `update public.product_variants set stock_on_hand=1 where id='${variant}'`,
  );
  await asActor(customer);
  const first = await create();
  const second = await create();
  await asActor(owner, "aal2");
  const quotedFirst = await quote(first);
  const quotedSecond = await quote(second);
  const results = await Promise.allSettled([
    confirm(quotedFirst),
    confirm(quotedSecond),
  ]);
  assert.equal(
    results.filter((result) => result.status === "fulfilled").length,
    1,
  );
  assert.deepEqual(await stock(), { stock_on_hand: 1, reserved_quantity: 1 });
  // PGlite serializes statements. A hosted multi-connection concurrency test is still a launch gate.
});
test("cancellation releases a reservation exactly once without inflating physical stock", async () => {
  await asActor(customer);
  const request = await create();
  await asActor(owner, "aal2");
  const accepted = await confirm(await quote(request));
  const cancelled = await call<Order>(
    "select public.nool_transition_request($1::uuid,$2,$3,$4) as result",
    [accepted.id, accepted.version, "cancelled", "Customer cancellation"],
  );
  await assert.rejects(
    call("select public.nool_transition_request($1::uuid,$2,$3,$4) as result", [
      cancelled.id,
      cancelled.version,
      "cancelled",
      "Repeated",
    ]),
    /INVALID_TRANSITION/,
  );
  assert.deepEqual(await stock(), { stock_on_hand: 5, reserved_quantity: 0 });
});
test("dispatch decrements physical and reserved units together; delivery does not decrement again", async () => {
  await asActor(customer);
  const request = await create();
  await asActor(owner, "aal2");
  const accepted = await confirm(await quote(request));
  const packed = await call<Order>(
    "select public.nool_transition_request($1::uuid,$2,$3,$4) as result",
    [accepted.id, accepted.version, "packed", "Packed"],
  );
  const dispatched = await call<Order>(
    "select public.nool_transition_request($1::uuid,$2,$3,$4) as result",
    [packed.id, packed.version, "dispatched", "Handed to courier"],
  );
  await call(
    "select public.nool_transition_request($1::uuid,$2,$3,$4) as result",
    [dispatched.id, dispatched.version, "delivered", "Delivered"],
  );
  assert.deepEqual(await stock(), { stock_on_hand: 4, reserved_quantity: 0 });
});
test("stale versions, missing customer acceptance and expired quotes fail without stock changes", async () => {
  await asActor(customer);
  const request = await create();
  await asActor(owner, "aal2");
  const quoted = await quote(request);
  await assert.rejects(
    call("select public.nool_confirm_request($1::uuid,$2,false) as result", [
      quoted.id,
      quoted.version,
    ]),
    /CUSTOMER_ACCEPTANCE_REQUIRED/,
  );
  await assert.rejects(
    call("select public.nool_confirm_request($1::uuid,1,true) as result", [
      quoted.id,
    ]),
    /VERSION_CONFLICT/,
  );
  await db.exec("reset role");
  await db.query(
    "update public.order_requests set expires_at=now()-interval '1 second' where id=$1",
    [quoted.id],
  );
  await asActor(owner, "aal2");
  await assert.rejects(confirm(quoted), /REQUEST_EXPIRED/);
  assert.deepEqual(await stock(), { stock_on_hand: 5, reserved_quantity: 0 });
});
test("stock adjustments cannot remove committed stock and require current physical count", async () => {
  await asActor(customer);
  const request = await create();
  await asActor(owner, "aal2");
  await confirm(await quote(request));
  await assert.rejects(
    call("select public.nool_adjust_variant($1::uuid,5,0,null,$2) as result", [
      variant,
      "Recount",
    ]),
    /INSUFFICIENT_STOCK/,
  );
  await assert.rejects(
    call("select public.nool_adjust_variant($1::uuid,4,6,null,$2) as result", [
      variant,
      "Recount",
    ]),
    /VERSION_CONFLICT/,
  );
  await call(
    "select public.nool_adjust_variant($1::uuid,5,6,null,$2) as result",
    [variant, "Physical stock recount"],
  );
  assert.deepEqual(await stock(), { stock_on_hand: 6, reserved_quantity: 1 });
});
test("publishing without photography approval rolls back and customer cannot create products", async () => {
  await db.exec(
    `update public.products set status='draft',photography_permission_confirmed=false`,
  );
  await asActor(owner, "aal2");
  await assert.rejects(
    call("select public.nool_update_product($1::uuid,$2::jsonb) as result", [
      product,
      JSON.stringify({ status: "published" }),
    ]),
    /PUBLISH_REQUIREMENTS/,
  );
  await asActor(customer, "aal2");
  await assert.rejects(
    call("select public.nool_create_product($1::jsonb) as result", ["{}"]),
    /STAFF_REQUIRED/,
  );
  await db.exec("reset role");
  assert.equal(
    (
      await db.query<{ status: string }>(
        "select status from public.products where id=$1",
        [product],
      )
    ).rows[0].status,
    "draft",
  );
});
test("catalogue-only staff receive no order/customer payload and cannot quote requests", async () => {
  await asActor(customer);
  const request = await create();
  await db.exec(
    `reset role; update public.staff_members set role='catalogue' where user_id='${owner}'`,
  );
  await asActor(owner, "aal2");
  const dashboard = await call<{ requests: Order[] }>(
    "select public.nool_admin_dashboard() as result",
  );
  assert.deepEqual(dashboard.requests, []);
  assert.equal(JSON.stringify(dashboard).includes("+971500000001"), false);
  await assert.rejects(quote(request), /STAFF_REQUIRED/);
});
test("multi-line confirmation rolls back earlier reservations when a later item is unavailable", async () => {
  await asActor(customer);
  const request = await create({
    subtotal: 34800,
    lines: [
      { variantId: variant, quantity: 1, expectedUnitPriceMinor: 15900 },
      { variantId: secondVariant, quantity: 1, expectedUnitPriceMinor: 18900 },
    ],
  });
  await asActor(owner, "aal2");
  const quoted = await quote(request);
  await db.exec(
    `reset role; update public.product_variants set stock_on_hand=0 where id='${secondVariant}'`,
  );
  await asActor(owner, "aal2");
  await assert.rejects(confirm(quoted), /INSUFFICIENT_STOCK/);
  assert.deepEqual(await stock(), { stock_on_hand: 5, reserved_quantity: 0 });
  const order = (
    await db.query<{ status: string }>(
      "select status from public.order_requests where id=$1",
      [request.id],
    )
  ).rows[0];
  assert.equal(order.status, "quoted");
});
