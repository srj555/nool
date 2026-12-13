import "server-only";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { migrations } from "./migrations.generated";
import { sampleCatalogue } from "./sample-catalogue";

/**
 * Self-contained demo backend. It runs the real SQL migrations in an in-process
 * PostgreSQL (PGlite) so the storefront and the staff workspace can be exercised
 * end to end without a provisioned Supabase project. Data lives in memory only and
 * resets when the server process restarts. Never used once Supabase is configured.
 */
export const DEMO_USERS = {
  owner: {
    id: "10000000-0000-4000-8000-0000000000a1",
    email: "owner@demo.nool",
    session: "10000000-0000-4000-8000-0000000000b1",
  },
  operations: {
    id: "10000000-0000-4000-8000-0000000000a2",
    email: "orders@demo.nool",
    session: "10000000-0000-4000-8000-0000000000b2",
  },
  catalogue: {
    id: "10000000-0000-4000-8000-0000000000a3",
    email: "catalogue@demo.nool",
    session: "10000000-0000-4000-8000-0000000000b3",
  },
} as const;
export const DEMO_WHATSAPP = "971000000000";
export type DemoRole = keyof typeof DEMO_USERS;
type Claims = { role: "anon" | "authenticated" | "service_role"; user?: string };

let database: Promise<PGlite> | null = null;
let queue: Promise<unknown> = Promise.resolve();

const AUTH_STUB = `create role anon; create role authenticated; create role service_role; create schema auth;
create table auth.users(id uuid primary key, email text unique);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function auth.role() returns text language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claim.role',true),''),current_user) $$;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
grant usage on schema auth to anon,authenticated,service_role;`;

export async function createLocalDatabase(seed = true): Promise<PGlite> {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite();
  await db.exec(AUTH_STUB);
  for (const migration of migrations) await db.exec(migration.sql);
  if (seed) await seedDemo(db);
  return db;
}
function localDatabase() {
  if (!database)
    database = createLocalDatabase().catch((error) => {
      database = null;
      throw error;
    });
  return database;
}
async function setClaims(db: PGlite, claims: Claims) {
  const user = claims.user || "";
  const session = Object.values(DEMO_USERS).find((u) => u.id === user)?.session;
  await db.exec("reset role");
  if (session)
    // Demo staff stay signed in; the 8-hour staff window is renewed per call.
    await db.query(
      `insert into private.staff_login_sessions(session_id,user_id,expires_at) values($1,$2,now()+interval '8 hours')
       on conflict(session_id) do update set expires_at=excluded.expires_at`,
      [session, user],
    );
  await db.query(
    `select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role',$2,false),set_config('request.jwt.claims',$3,false)`,
    [
      user,
      claims.role,
      JSON.stringify({
        sub: user || undefined,
        role: claims.role,
        aal: session ? "aal2" : "aal1",
        session_id: session,
      }),
    ],
  );
  await db.exec(`set role ${claims.role}`);
}
function argument(value: unknown) {
  if (value === undefined) return null;
  if (value !== null && typeof value === "object") return JSON.stringify(value);
  return value;
}
/** Calls a public RPC with the same role/claim model PostgREST applies. */
export async function callLocal<T>(
  db: PGlite,
  name: string,
  body: Record<string, unknown>,
  claims: Claims,
): Promise<T> {
  if (!/^nool_[a-z_]+$/.test(name)) throw new Error("INVALID_INPUT");
  const keys = Object.keys(body);
  for (const key of keys)
    if (!/^p_[a-z_]+$/.test(key)) throw new Error("INVALID_INPUT");
  await setClaims(db, claims);
  try {
    const result = await db.query<{ result: T }>(
      `select public.${name}(${keys.map((key, index) => `${key} => $${index + 1}`).join(",")}) as result`,
      keys.map((key) => argument(body[key])),
    );
    return result.rows[0]?.result as T;
  } finally {
    await db.exec("reset role");
  }
}
export function localRpc<T>(
  name: string,
  body: Record<string, unknown>,
  claims: Claims,
): Promise<T> {
  // PGlite is one connection: serialize so role/claims never interleave.
  const run = queue.then(async () => callLocal<T>(await localDatabase(), name, body, claims));
  queue = run.catch(() => undefined);
  return run;
}

async function seedDemo(db: PGlite) {
  await db.exec("reset role");
  for (const user of Object.values(DEMO_USERS))
    await db.query("insert into auth.users(id,email) values($1,$2)", [user.id, user.email]);
  await db.query("insert into auth.users(id,email) values($1,$2)", [randomUUID(), "aisha@demo.nool"]);
  for (const [role, user] of Object.entries(DEMO_USERS))
    await db.query("insert into public.staff_members(user_id,role) values($1,$2)", [user.id, role]);
  await db.query(
    "update private.commerce_settings set enabled=true,whatsapp_number=$1,support_email='hello@demo.nool'",
    [DEMO_WHATSAPP],
  );
  const contacts = ["Maya Varghese", "Ila Menon", "Arun Nair"];
  for (const [index, b] of sampleCatalogue.boutiques.entries())
    await db.query(
      `insert into public.boutiques(id,slug,name,town,description,image,active,seller_agreement_confirmed,contact_name)
       values($1,$2,$3,$4,$5,$6,true,true,$7)`,
      [
        b.id,
        b.slug,
        b.name,
        b.town,
        `${b.name} works from ${b.town}, Kerala: small-batch linen and cotton pieces cut and finished by hand.`,
        b.image,
        contacts[index] || "",
      ],
    );
  await db.query(
    `insert into public.boutiques(slug,name,town,description,active,seller_agreement_confirmed,contact_name)
     values('kasavu-house','Kasavu House','Balaramapuram','Handloom kasavu weavers. Agreement still being reviewed.',false,false,'Suresh K')`,
  );
  // Varied stock so the inventory screen shows healthy, low, sold-out and made-to-order rows.
  const stockPlans = [
    [3, 4, 2, 1, 0],
    [2, 2, 3, 1, 1],
    [1, 2, 2, 2, 0],
    [4, 3, 0, 2, 1],
    [2, 2, 2, 1, 1],
    [-1, -1, -1, -1, -1],
  ];
  for (const [index, product] of sampleCatalogue.products.entries()) {
    await db.query(
      `insert into public.products(id,boutique_id,slug,name,description,category,material,care,images,status,photography_permission_confirmed)
       values($1,$2,$3,$4,$5,$6,$7,$8,$9,'published',true)`,
      [
        product.id,
        product.boutiqueId,
        product.slug,
        product.name,
        product.description.replace(/ Example product only;.*$/, ""),
        product.category,
        "Linen-cotton blend",
        "Gentle cold wash, dry in shade, warm iron.",
        JSON.stringify(product.images.map((image) => ({ ...image, alt: image.alt.replace(" — example garment", "") }))),
      ],
    );
    for (const [variantIndex, variant] of product.variants.entries()) {
      const planned = stockPlans[index % stockPlans.length][variantIndex] ?? 1;
      const madeToOrder = planned < 0;
      await db.query(
        `insert into public.product_variants(id,product_id,sku,size,color,price_minor,stock_on_hand,fulfilment_mode,lead_time_min_days,lead_time_max_days)
         values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          variant.id,
          product.id,
          `${product.slug.split("-").map((w) => w[0]).join("").toUpperCase()}-${variant.size}`,
          variant.size,
          "As pictured",
          variant.priceMinor,
          madeToOrder ? 0 : planned,
          madeToOrder ? "made_to_order" : "dubai_stock",
          madeToOrder ? 10 : null,
          madeToOrder ? 14 : null,
        ],
      );
      if (!madeToOrder && planned > 0)
        await db.query(
          "insert into private.inventory_movements(variant_id,delta,reason,actor_id) values($1,$2,'staff.initial_count',$3)",
          [variant.id, planned, DEMO_USERS.catalogue.id],
        );
      await db.query(
        "insert into private.variant_costs(variant_id,wholesale_minor,wholesale_currency,landed_aed_minor) values($1,$2,'INR',$3)",
        [variant.id, Math.round(variant.priceMinor * 9.5), Math.round(variant.priceMinor * 0.48)],
      );
    }
  }
  await db.exec(
    `insert into public.products(boutique_id,slug,name,description,category,material,care,images,status,photography_permission_confirmed)
     select id,'kasavu-set-mundu','Kasavu set mundu','Handwoven off-white set mundu with a gold zari border.','Sarees & mundu','Cotton with zari','Dry clean','[]','draft',false
     from public.boutiques where slug='kasavu-house'`,
  );
  await db.exec(
    `insert into public.product_variants(product_id,sku,size,color,price_minor,stock_on_hand,fulfilment_mode,lead_time_min_days,lead_time_max_days)
     select id,'KH-SETMUNDU-FREE','Free size','Off-white and gold',34900,0,'made_to_order',14,21 from public.products where slug='kasavu-set-mundu'`,
  );
  // A realistic order desk: requests at each stage, created through the real RPCs.
  const owner = { role: "authenticated" as const, user: DEMO_USERS.owner.id };
  const guest = (n: number) => n.toString(16).padStart(64, "e");
  const orders: { customer: { name: string; phone: string }; lines: [number, number, number][]; steps: string[]; whatsapp: boolean }[] = [
    { customer: { name: "Aisha Rahman", phone: "+971501112233" }, lines: [[1, 2, 1]], steps: [], whatsapp: true },
    { customer: { name: "Neha Pillai", phone: "+971552223344" }, lines: [[0, 1, 1], [3, 1, 1]], steps: ["quote"], whatsapp: true },
    { customer: { name: "Fatima Al Suwaidi", phone: "+971563334455" }, lines: [[4, 3, 1]], steps: ["quote", "confirm"], whatsapp: true },
    { customer: { name: "Divya Krishnan", phone: "+971504445566" }, lines: [[2, 1, 2]], steps: ["quote", "confirm", "packed"], whatsapp: true },
    { customer: { name: "Sara Thomas", phone: "+971585556677" }, lines: [[1, 0, 1]], steps: ["quote", "confirm", "packed", "dispatched", "delivered"], whatsapp: true },
    { customer: { name: "Mariam Haddad", phone: "+971526667788" }, lines: [[5, 2, 1]], steps: [], whatsapp: false },
  ];
  for (const [index, order] of orders.entries()) {
    const lines = order.lines.map(([p, v, quantity]) => {
      const variant = sampleCatalogue.products[p].variants[v];
      return { variantId: variant.id, quantity, expectedUnitPriceMinor: variant.priceMinor };
    });
    let record = await callLocal<{ id: string; version: number }>(
      db,
      "nool_create_request",
      {
        p_lines: lines,
        p_customer: { ...order.customer, emirate: "Dubai" },
        p_note: index === 1 ? "Is the olive set available in a longer length?" : "",
        p_expected_subtotal: lines.reduce((sum, line) => sum + line.quantity * line.expectedUnitPriceMinor, 0),
        p_idempotency_key: randomUUID(),
        p_request_hash: (index + 1).toString(16).padStart(64, "a"),
        p_guest_hash: guest(index + 1),
      },
      { role: "service_role" },
    );
    if (order.whatsapp)
      await callLocal(db, "nool_mark_whatsapp_opened", { p_id: record.id, p_guest_hash: guest(index + 1) }, { role: "service_role" });
    for (const step of order.steps) {
      if (step === "quote")
        record = await callLocal(db, "nool_quote_request", {
          p_id: record.id,
          p_version: record.version,
          p_shipping_minor: 1500,
          p_delivery_note: "Dubai delivery within 2 working days after confirmation.",
        }, owner);
      else if (step === "confirm")
        record = await callLocal(db, "nool_confirm_request", { p_id: record.id, p_version: record.version, p_customer_accepted: true }, owner);
      else
        record = await callLocal(db, "nool_transition_request", { p_id: record.id, p_version: record.version, p_status: step, p_note: "" }, owner);
    }
  }
  await db.exec("reset role");
}
