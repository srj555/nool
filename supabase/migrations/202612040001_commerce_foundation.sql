-- NOOL commerce foundation. Run as the Supabase migration owner, never from a browser.
-- No real stock, supplier costs, contacts, users or example catalogue are seeded.
begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.staff_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','operations','catalogue')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.boutiques (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(name) between 1 and 150),
  town text not null default '',
  description text not null default '',
  image text,
  active boolean not null default false,
  seller_agreement_confirmed boolean not null default false,
  is_example boolean not null default false,
  created_at timestamptz not null default now(),
  check (not active or seller_agreement_confirmed)
);
create table public.products (
  id uuid primary key default gen_random_uuid(),
  boutique_id uuid not null references public.boutiques(id),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(name) between 1 and 150),
  description text not null check (length(description) between 1 and 3000),
  category text not null check (length(category) between 1 and 80),
  material text not null default '',
  care text not null default '',
  images jsonb not null default '[]'::jsonb check (jsonb_typeof(images) = 'array' and jsonb_array_length(images) <= 8),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  photography_permission_confirmed boolean not null default false,
  is_example boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id),
  sku text not null check (length(sku) between 2 and 80),
  size text not null check (length(size) between 1 and 30),
  color text not null check (length(color) between 1 and 80),
  price_minor integer not null check (price_minor between 1 and 10000000),
  stock_on_hand integer not null default 0 check (stock_on_hand between 0 and 100000),
  reserved_quantity integer not null default 0 check (reserved_quantity between 0 and stock_on_hand),
  fulfilment_mode text not null check (fulfilment_mode in ('dubai_stock','made_to_order')),
  lead_time_min_days integer,
  lead_time_max_days integer,
  active boolean not null default true,
  check ((fulfilment_mode='dubai_stock' and lead_time_min_days is null and lead_time_max_days is null)
    or (fulfilment_mode='made_to_order' and lead_time_min_days between 1 and 365 and lead_time_max_days between lead_time_min_days and 365)),
  unique(product_id,size,color)
);
create unique index product_variants_sku_unique on public.product_variants(lower(sku));
create table public.order_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('NOOL-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,14))),
  user_id uuid references auth.users(id),
  guest_hash text,
  idempotency_key uuid not null,
  request_hash text not null check (request_hash ~ '^[a-f0-9]{64}$'),
  status text not null default 'requested' check (status in ('requested','quoted','confirmed','packed','dispatched','delivered','cancelled','expired')),
  version integer not null default 1 check (version > 0),
  customer jsonb not null,
  note text not null default '' check (length(note) <= 1000),
  items jsonb not null check (jsonb_typeof(items)='array' and jsonb_array_length(items) between 1 and 20),
  subtotal_minor integer not null check (subtotal_minor between 1 and 100000000),
  shipping_minor integer check (shipping_minor between 0 and 1000000),
  total_minor integer generated always as (subtotal_minor + shipping_minor) stored,
  delivery_note text,
  customer_accepted_at timestamptz,
  expires_at timestamptz not null default (now() + interval '24 hours'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((user_id is not null and guest_hash is null) or (user_id is null and guest_hash ~ '^[a-f0-9]{64}$'))
);
create unique index order_request_idempotency on public.order_requests(coalesce(user_id::text,guest_hash),idempotency_key);
-- A lost response followed by guest-to-account sign-in must not create a second record.
create unique index order_request_global_idempotency on public.order_requests(idempotency_key);
create index order_request_user on public.order_requests(user_id,created_at desc);
create index order_request_guest on public.order_requests(guest_hash,created_at desc);
create index order_request_status on public.order_requests(status,created_at);
create table private.variant_costs (
  variant_id uuid primary key references public.product_variants(id),
  wholesale_minor bigint not null check (wholesale_minor >= 0),
  wholesale_currency text not null check (wholesale_currency in ('AED','INR')),
  landed_aed_minor bigint check (landed_aed_minor >= 0),
  updated_at timestamptz not null default now()
);
create table private.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create table private.inventory_movements (
  id bigint generated always as identity primary key,
  variant_id uuid not null references public.product_variants(id),
  request_id uuid references public.order_requests(id),
  delta integer not null,
  reserved_delta integer not null default 0,
  reason text not null,
  actor_id uuid,
  created_at timestamptz not null default now()
);
create table private.rate_limits (
  key text primary key,
  count integer not null default 1,
  expires_at timestamptz not null
);
create index rate_limit_expiry on private.rate_limits(expires_at);
create table private.commerce_settings (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default false,
  whatsapp_number text check(whatsapp_number ~ '^[1-9][0-9]{7,14}$')
);
insert into private.commerce_settings(singleton,enabled) values(true,false);
create table private.staff_login_sessions (
  session_id uuid primary key,
  user_id uuid not null references auth.users(id),
  expires_at timestamptz not null
);

alter table public.staff_members enable row level security;
alter table public.boutiques enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.order_requests enable row level security;
alter table private.variant_costs enable row level security;
alter table private.audit_log enable row level security;
alter table private.inventory_movements enable row level security;
alter table private.rate_limits enable row level security;
alter table private.commerce_settings enable row level security;
alter table private.staff_login_sessions enable row level security;
revoke all on public.staff_members,public.boutiques,public.products,public.product_variants,public.order_requests from anon,authenticated;
revoke all on all tables in schema private from public,anon,authenticated;
-- No direct browser table access. Public DTOs and authorized mutations use bounded RPCs below.
create policy staff_own_membership on public.staff_members for select to authenticated using(user_id=auth.uid());
create policy request_own_rows on public.order_requests for select to authenticated using(user_id=auth.uid());

create function private.require_staff(p_roles text[] default array['owner','operations','catalogue']) returns text
language plpgsql stable security definer set search_path='' as $$
declare v_role text;
begin
  select role into v_role from public.staff_members where user_id=auth.uid() and active;
  if v_role is null or not (v_role=any(p_roles)) then raise exception 'STAFF_REQUIRED' using errcode='42501'; end if;
  if coalesce(auth.jwt()->>'aal','aal1')<>'aal2' then raise exception 'MFA_REQUIRED' using errcode='42501'; end if;
  if not exists(select 1 from private.staff_login_sessions s where s.session_id::text=auth.jwt()->>'session_id' and s.user_id=auth.uid() and s.expires_at>now()) then raise exception 'STAFF_SESSION_EXPIRED' using errcode='42501'; end if;
  return v_role;
end $$;

create function private.product_json(p public.products,p_admin boolean default false) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',p.id,'slug',p.slug,'name',p.name,'description',p.description,'boutiqueId',p.boutique_id,
    'boutiqueName',b.name,'category',p.category,'material',p.material,'care',p.care,'images',p.images,'status',p.status,'isExample',p.is_example,
    'priceMinor',coalesce((select min(v.price_minor) from public.product_variants v where v.product_id=p.id and v.active),0),
    'variants',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'sku',v.sku,'size',v.size,'color',v.color,'priceMinor',v.price_minor,
      'availableQuantity',v.stock_on_hand-v.reserved_quantity,'fulfilmentMode',v.fulfilment_mode,'leadTimeMinDays',v.lead_time_min_days,'leadTimeMaxDays',v.lead_time_max_days)
      || case when p_admin then jsonb_build_object('stockOnHand',v.stock_on_hand,'reservedQuantity',v.reserved_quantity) else '{}'::jsonb end order by v.size,v.id)
      from public.product_variants v where v.product_id=p.id and v.active),'[]'::jsonb)) from public.boutiques b where b.id=p.boutique_id
$$;
create function private.request_json(r public.order_requests) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',r.id,'reference',r.reference,'status',r.status,'version',r.version,'items',r.items,'customer',r.customer,
    'note',r.note,'subtotalMinor',r.subtotal_minor,'shippingMinor',r.shipping_minor,'totalMinor',r.total_minor,'deliveryNote',r.delivery_note,
    'createdAt',r.created_at,'updatedAt',r.updated_at,'expiresAt',r.expires_at,'whatsappUrl',null,'paymentStatus','not_collected')
$$;

create function public.nool_backend_ready() returns integer language sql stable security definer set search_path='' as $$ select 1 $$;
create function public.nool_ordering_ready(p_whatsapp text) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from private.commerce_settings where enabled and whatsapp_number is not null and whatsapp_number=p_whatsapp)
$$;
create function public.nool_register_staff_session(p_user_id uuid,p_session_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.role() is distinct from 'service_role' or p_session_id is null then raise exception 'INVALID_INPUT'; end if;
  if exists(select 1 from public.staff_members where user_id=p_user_id and active) then
    insert into private.staff_login_sessions(session_id,user_id,expires_at) values(p_session_id,p_user_id,now()+interval '8 hours') on conflict(session_id) do nothing;
  end if;
end $$;
create function public.nool_end_staff_session(p_session_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.role() is distinct from 'service_role' then raise exception 'INVALID_INPUT'; end if;
  delete from private.staff_login_sessions where session_id=p_session_id;
end $$;
create function public.nool_catalogue() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('source','database',
    'products',coalesce((select jsonb_agg(private.product_json(p) order by p.created_at desc) from public.products p join public.boutiques b on b.id=p.boutique_id
      where p.status='published' and not p.is_example and p.photography_permission_confirmed and b.active and not b.is_example and exists(select 1 from public.product_variants v where v.product_id=p.id and v.active)),'[]'::jsonb),
    'boutiques',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'slug',b.slug,'name',b.name,'town',b.town,'description',b.description,'image',b.image,'isExample',false) order by b.name)
      from public.boutiques b where b.active and not b.is_example),'[]'::jsonb))
$$;
create function public.nool_my_staff_membership() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('role',s.role,'active',s.active) from public.staff_members s where s.user_id=auth.uid() and s.active
$$;
create function public.nool_consume_rate_limit(p_key text,p_limit integer,p_seconds integer) returns boolean
language plpgsql security definer set search_path='' as $$
declare v_count integer; v_bucket text;
begin
  if auth.role() is distinct from 'service_role' or p_key is null or p_key !~ '^[a-f0-9]{64}$' or p_limit is null or p_limit not between 1 and 1000 or p_seconds is null or p_seconds not between 1 and 86400 then raise exception 'INVALID_INPUT'; end if;
  v_bucket:=p_key || ':' || floor(extract(epoch from now())/p_seconds)::text;
  insert into private.rate_limits(key,count,expires_at) values(v_bucket,1,now()+make_interval(secs=>p_seconds))
    on conflict(key) do update set count=least(private.rate_limits.count+1,1000000) returning count into v_count;
  delete from private.rate_limits where expires_at < now()-interval '1 day';
  return v_count<=p_limit;
end $$;

create function public.nool_create_request(p_lines jsonb,p_customer jsonb,p_note text,p_expected_subtotal integer,p_idempotency_key uuid,p_request_hash text,p_guest_hash text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid; v_guest text; v_existing public.order_requests; v_order public.order_requests; v_line jsonb; v_variant record; v_items jsonb:='[]'; v_qty integer; v_subtotal integer:=0; v_customer jsonb;
begin
  if auth.role()='service_role' then
    if p_guest_hash is null or p_guest_hash !~ '^[a-f0-9]{64}$' then raise exception 'INVALID_INPUT'; end if;
    v_guest:=p_guest_hash;
  else
    v_user:=auth.uid();
    if v_user is null or p_guest_hash is not null then raise exception 'INVALID_INPUT'; end if;
  end if;
  if not exists(select 1 from private.commerce_settings where enabled and whatsapp_number is not null) then raise exception 'ORDERING_DISABLED'; end if;
  if p_idempotency_key is null or p_request_hash is null or p_request_hash !~ '^[a-f0-9]{64}$' then raise exception 'INVALID_INPUT'; end if;
  -- Serialize same-actor retries so a replay cannot create a second request or evade hash comparison.
  perform pg_advisory_xact_lock(hashtextextended('request-actor:'||coalesce(v_user::text,v_guest),0));
  select * into v_existing from public.order_requests r where r.idempotency_key=p_idempotency_key and (r.user_id=v_user or r.guest_hash=v_guest);
  if found then
    if v_existing.request_hash<>p_request_hash then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
    return private.request_json(v_existing);
  end if;
  if (select count(*) from public.order_requests r where (r.user_id=v_user or r.guest_hash=v_guest) and r.created_at>now()-interval '1 hour')>=10 then raise exception 'REQUEST_LIMIT_REACHED'; end if;
  if p_lines is null or jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines) not between 1 and 20 or length(coalesce(p_note,''))>1000
     or p_expected_subtotal is null or p_expected_subtotal not between 1 and 100000000 or p_customer is null or jsonb_typeof(p_customer)<>'object'
     or length(coalesce(p_customer->>'name','')) not between 2 and 100 or coalesce(p_customer->>'emirate','')<>'Dubai'
     or (length(coalesce(p_customer->>'email',''))=0 and length(coalesce(p_customer->>'phone',''))=0)
     or length(coalesce(p_customer->>'email',''))>254 or length(coalesce(p_customer->>'phone',''))>25 then raise exception 'INVALID_INPUT'; end if;
  if (select count(distinct x->>'variantId') from jsonb_array_elements(p_lines) x)<>jsonb_array_length(p_lines) then raise exception 'INVALID_INPUT'; end if;
  for v_line in select value from jsonb_array_elements(p_lines) loop
    if coalesce(v_line->>'quantity','') !~ '^[1-9]$' or coalesce(v_line->>'expectedUnitPriceMinor','') !~ '^[0-9]+$' then raise exception 'INVALID_INPUT'; end if;
    v_qty:=(v_line->>'quantity')::integer;
    select v.*,p.name as product_name,b.name as boutique_name into v_variant from public.product_variants v join public.products p on p.id=v.product_id join public.boutiques b on b.id=p.boutique_id
      where v.id=(v_line->>'variantId')::uuid and v.active and p.status='published' and not p.is_example and p.photography_permission_confirmed and b.active and not b.is_example;
    if not found then raise exception 'VARIANT_UNAVAILABLE'; end if;
    if v_variant.price_minor<>(v_line->>'expectedUnitPriceMinor')::integer then raise exception 'PRICE_CHANGED'; end if;
    if v_variant.fulfilment_mode='dubai_stock' and v_variant.stock_on_hand-v_variant.reserved_quantity<v_qty then raise exception 'INSUFFICIENT_STOCK'; end if;
    v_subtotal:=v_subtotal+v_variant.price_minor*v_qty;
    v_items:=v_items||jsonb_build_array(jsonb_build_object('variantId',v_variant.id,'sku',v_variant.sku,'productName',v_variant.product_name,'boutiqueName',v_variant.boutique_name,
      'size',v_variant.size,'color',v_variant.color,'quantity',v_qty,'unitPriceMinor',v_variant.price_minor,'lineTotalMinor',v_variant.price_minor*v_qty,
      'fulfilmentMode',v_variant.fulfilment_mode,'leadTimeMinDays',v_variant.lead_time_min_days,'leadTimeMaxDays',v_variant.lead_time_max_days));
  end loop;
  if v_subtotal<>p_expected_subtotal then raise exception 'PRICE_CHANGED'; end if;
  v_customer:=jsonb_strip_nulls(jsonb_build_object('name',p_customer->>'name','email',nullif(p_customer->>'email',''),'phone',nullif(p_customer->>'phone',''),'emirate','Dubai'));
  insert into public.order_requests(user_id,guest_hash,idempotency_key,request_hash,customer,note,items,subtotal_minor)
    values(v_user,v_guest,p_idempotency_key,p_request_hash,v_customer,coalesce(p_note,''),v_items,v_subtotal) returning * into v_order;
  return private.request_json(v_order);
end $$;

create function public.nool_my_requests(p_id uuid default null) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(private.request_json(r) order by r.created_at desc),'[]'::jsonb) from
    (select * from public.order_requests where user_id=auth.uid() and (p_id is null or id=p_id) order by created_at desc limit 100) r
$$;
create function public.nool_guest_requests(p_guest_hash text,p_id uuid default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if auth.role() is distinct from 'service_role' or p_guest_hash is null or p_guest_hash !~ '^[a-f0-9]{64}$' then raise exception 'INVALID_INPUT'; end if;
  return (select coalesce(jsonb_agg(private.request_json(r) order by r.created_at desc),'[]'::jsonb) from
    (select * from public.order_requests where guest_hash=p_guest_hash and user_id is null and (p_id is null or id=p_id) order by created_at desc limit 100) r);
end $$;
create function public.nool_recover_guest_request(p_guest_hash text,p_idempotency_key uuid,p_request_hash text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r public.order_requests;
begin
  if auth.role() is distinct from 'service_role' or p_guest_hash is null or p_guest_hash !~ '^[a-f0-9]{64}$' then raise exception 'INVALID_INPUT'; end if;
  select * into r from public.order_requests where guest_hash=p_guest_hash and user_id is null and idempotency_key=p_idempotency_key;
  if not found then return null; end if;
  if p_request_hash is null or r.request_hash<>p_request_hash then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
  return private.request_json(r);
end $$;
create function public.nool_admin_dashboard() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_role text;
begin
  v_role:=private.require_staff();
  return jsonb_build_object('requests',case when v_role in ('owner','operations') then (select coalesce(jsonb_agg(private.request_json(r) order by r.created_at desc),'[]'::jsonb) from (select * from public.order_requests order by created_at desc limit 200) r) else '[]'::jsonb end,
    'products',(select coalesce(jsonb_agg(private.product_json(p,true) order by p.created_at desc),'[]'::jsonb) from public.products p),
    'boutiques',(select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'slug',b.slug,'name',b.name,'town',b.town,'description',b.description,'image',b.image,'isExample',b.is_example) order by b.name),'[]'::jsonb) from public.boutiques b),
    'metrics',jsonb_build_object('pendingRequests',(select count(*) from public.order_requests where status in ('requested','quoted')),
      'confirmedOrders',(select count(*) from public.order_requests where status in ('confirmed','packed','dispatched','delivered')),
      'lowStockVariants',(select count(*) from public.product_variants where active and fulfilment_mode='dubai_stock' and stock_on_hand-reserved_quantity<3),
      'publishedProducts',(select count(*) from public.products where status='published')));
end $$;
create function public.nool_quote_request(p_id uuid,p_version integer,p_shipping_minor integer,p_delivery_note text) returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.order_requests;
begin
  perform private.require_staff(array['owner','operations']);
  select * into r from public.order_requests where id=p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_version is null or r.version<>p_version then raise exception 'VERSION_CONFLICT'; end if;
  if r.status not in ('requested','quoted') then raise exception 'INVALID_TRANSITION'; end if;
  if r.expires_at<=now() then raise exception 'REQUEST_EXPIRED'; end if;
  if p_shipping_minor is null or p_shipping_minor not between 0 and 1000000 or p_delivery_note is null or length(p_delivery_note) not between 3 and 500 then raise exception 'INVALID_INPUT'; end if;
  update public.order_requests set status='quoted',shipping_minor=p_shipping_minor,delivery_note=p_delivery_note,version=version+1,updated_at=now() where id=p_id returning * into r;
  insert into private.audit_log(actor_id,action,entity_id,details) values(auth.uid(),'request.quoted',p_id,jsonb_build_object('version',r.version,'shippingMinor',p_shipping_minor));
  return private.request_json(r);
end $$;
create function public.nool_confirm_request(p_id uuid,p_version integer,p_customer_accepted boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.order_requests; item jsonb; v public.product_variants;
begin
  perform private.require_staff(array['owner','operations']);
  if p_customer_accepted is distinct from true then raise exception 'CUSTOMER_ACCEPTANCE_REQUIRED'; end if;
  select * into r from public.order_requests where id=p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_version is null or r.version<>p_version then raise exception 'VERSION_CONFLICT'; end if;
  if r.status<>'quoted' or r.shipping_minor is null or r.delivery_note is null then raise exception 'QUOTE_REQUIRED'; end if;
  if r.expires_at<=now() then raise exception 'REQUEST_EXPIRED'; end if;
  -- Stable variant lock order prevents deadlock between multi-item confirmations.
  for item in select value from jsonb_array_elements(r.items) order by value->>'variantId' loop
    select * into v from public.product_variants where id=(item->>'variantId')::uuid for update;
    if not found or not v.active or not exists(select 1 from public.products p join public.boutiques b on b.id=p.boutique_id where p.id=v.product_id and p.status='published' and not p.is_example and p.photography_permission_confirmed and b.active and not b.is_example) then raise exception 'VARIANT_UNAVAILABLE'; end if;
    if v.fulfilment_mode<>item->>'fulfilmentMode' then raise exception 'VARIANT_UNAVAILABLE'; end if;
    -- The customer accepts the immutable request item prices plus the quoted delivery charge.
    if v.fulfilment_mode='dubai_stock' then
      if v.stock_on_hand-v.reserved_quantity<(item->>'quantity')::integer then raise exception 'INSUFFICIENT_STOCK'; end if;
      update public.product_variants set reserved_quantity=reserved_quantity+(item->>'quantity')::integer where id=v.id;
      insert into private.inventory_movements(variant_id,request_id,delta,reserved_delta,reason,actor_id) values(v.id,r.id,0,(item->>'quantity')::integer,'order.confirmed',auth.uid());
    end if;
  end loop;
  update public.order_requests set status='confirmed',customer_accepted_at=now(),version=version+1,updated_at=now() where id=p_id returning * into r;
  insert into private.audit_log(actor_id,action,entity_id,details) values(auth.uid(),'request.confirmed',p_id,jsonb_build_object('version',r.version));
  return private.request_json(r);
end $$;
create function public.nool_transition_request(p_id uuid,p_version integer,p_status text,p_note text default '') returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.order_requests; item jsonb;
begin
  perform private.require_staff(array['owner','operations']);
  select * into r from public.order_requests where id=p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_version is null or r.version<>p_version then raise exception 'VERSION_CONFLICT'; end if;
  if not ((r.status in ('requested','quoted') and p_status in ('cancelled','expired')) or (r.status='confirmed' and p_status in ('packed','cancelled')) or (r.status='packed' and p_status in ('dispatched','cancelled')) or (r.status='dispatched' and p_status='delivered')) then raise exception 'INVALID_TRANSITION'; end if;
  if length(coalesce(p_note,''))>500 then raise exception 'INVALID_INPUT'; end if;
  if p_status='cancelled' and r.status in ('confirmed','packed') then
    for item in select value from jsonb_array_elements(r.items) order by value->>'variantId' loop
      if item->>'fulfilmentMode'='dubai_stock' then
        update public.product_variants set reserved_quantity=reserved_quantity-(item->>'quantity')::integer where id=(item->>'variantId')::uuid;
        insert into private.inventory_movements(variant_id,request_id,delta,reserved_delta,reason,actor_id) values((item->>'variantId')::uuid,r.id,0,-(item->>'quantity')::integer,'order.cancelled',auth.uid());
      end if;
    end loop;
  end if;
  if p_status='dispatched' and r.status='packed' then
    for item in select value from jsonb_array_elements(r.items) order by value->>'variantId' loop
      if item->>'fulfilmentMode'='dubai_stock' then
        update public.product_variants set stock_on_hand=stock_on_hand-(item->>'quantity')::integer,reserved_quantity=reserved_quantity-(item->>'quantity')::integer where id=(item->>'variantId')::uuid;
        insert into private.inventory_movements(variant_id,request_id,delta,reserved_delta,reason,actor_id) values((item->>'variantId')::uuid,r.id,-(item->>'quantity')::integer,-(item->>'quantity')::integer,'order.dispatched',auth.uid());
      end if;
    end loop;
  end if;
  update public.order_requests set status=p_status,version=version+1,updated_at=now() where id=p_id returning * into r;
  insert into private.audit_log(actor_id,action,entity_id,details) values(auth.uid(),'request.'||p_status,p_id,jsonb_build_object('version',r.version,'note',coalesce(p_note,'')));
  return private.request_json(r);
end $$;

create function public.nool_create_product(p_input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare p public.products; v jsonb;
begin
  perform private.require_staff(array['owner','catalogue']);
  if jsonb_typeof(p_input->'variants')<>'array' or jsonb_array_length(p_input->'variants') not between 1 and 50 then raise exception 'INVALID_INPUT'; end if;
  insert into public.products(boutique_id,slug,name,description,category,material,care,images,photography_permission_confirmed,created_by)
    values((p_input->>'boutiqueId')::uuid,p_input->>'slug',p_input->>'name',p_input->>'description',p_input->>'category',coalesce(p_input->>'material',''),coalesce(p_input->>'care',''),coalesce(p_input->'images','[]'::jsonb),coalesce((p_input->>'photographyPermissionConfirmed')::boolean,false),auth.uid()) returning * into p;
  for v in select value from jsonb_array_elements(p_input->'variants') loop
    insert into public.product_variants(product_id,sku,size,color,price_minor,stock_on_hand,fulfilment_mode,lead_time_min_days,lead_time_max_days)
      values(p.id,v->>'sku',v->>'size',v->>'color',(v->>'priceMinor')::integer,(v->>'quantity')::integer,v->>'fulfilmentMode',(v->>'leadTimeMinDays')::integer,(v->>'leadTimeMaxDays')::integer);
  end loop;
  insert into private.audit_log(actor_id,action,entity_id) values(auth.uid(),'product.created',p.id);
  return private.product_json(p,true);
end $$;
create function public.nool_update_product(p_id uuid,p_input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare p public.products;
begin
  perform private.require_staff(array['owner','catalogue']);
  select * into p from public.products where id=p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  update public.products set name=coalesce(p_input->>'name',name),slug=coalesce(p_input->>'slug',slug),description=coalesce(p_input->>'description',description),category=coalesce(p_input->>'category',category),
    material=coalesce(p_input->>'material',material),care=coalesce(p_input->>'care',care),images=coalesce(p_input->'images',images),status=coalesce(p_input->>'status',status),
    photography_permission_confirmed=coalesce((p_input->>'photographyPermissionConfirmed')::boolean,photography_permission_confirmed),updated_at=now() where id=p_id returning * into p;
  if p.status='published' and (p.is_example or not p.photography_permission_confirmed or jsonb_array_length(p.images)=0
    or not exists(select 1 from public.boutiques b where b.id=p.boutique_id and b.active and not b.is_example)
    or not exists(select 1 from public.product_variants v where v.product_id=p.id and v.active)) then raise exception 'PUBLISH_REQUIREMENTS'; end if;
  insert into private.audit_log(actor_id,action,entity_id,details) values(auth.uid(),'product.updated',p.id,jsonb_build_object('status',p.status));
  return private.product_json(p,true);
end $$;

create function public.nool_create_boutique(p_name text,p_slug text,p_town text,p_description text,p_agreement_confirmed boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_role text; b public.boutiques; v_confirmed boolean;
begin
  v_role:=private.require_staff(array['owner','catalogue']);
  if p_town is null or length(p_town) not between 1 and 100 or p_description is null or length(p_description) not between 1 and 1500 then raise exception 'INVALID_INPUT'; end if;
  v_confirmed:=v_role='owner' and coalesce(p_agreement_confirmed,false);
  insert into public.boutiques(name,slug,town,description,active,seller_agreement_confirmed) values(p_name,p_slug,p_town,p_description,v_confirmed,v_confirmed) returning * into b;
  insert into private.audit_log(actor_id,action,entity_id,details) values(auth.uid(),'boutique.created',b.id,jsonb_build_object('agreementConfirmed',v_confirmed));
  return jsonb_build_object('id',b.id,'slug',b.slug,'name',b.name,'town',b.town,'description',b.description,'image',b.image,'isExample',b.is_example,'active',b.active);
end $$;
create function public.nool_adjust_variant(p_id uuid,p_expected_stock integer,p_stock integer,p_price integer,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v public.product_variants; v_old_stock integer; v_old_price integer;
begin
  perform private.require_staff(array['owner','catalogue']);
  if p_expected_stock is null or p_stock is null or p_stock not between 0 and 100000 or (p_price is not null and p_price not between 1 and 10000000)
    or p_reason is null or length(p_reason) not between 3 and 500 then raise exception 'INVALID_INPUT'; end if;
  select * into v from public.product_variants where id=p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v.stock_on_hand<>p_expected_stock then raise exception 'VERSION_CONFLICT'; end if;
  if p_stock<v.reserved_quantity then raise exception 'INSUFFICIENT_STOCK'; end if;
  v_old_stock:=v.stock_on_hand; v_old_price:=v.price_minor;
  update public.product_variants set stock_on_hand=p_stock,price_minor=coalesce(p_price,price_minor) where id=p_id returning * into v;
  if p_stock<>v_old_stock then insert into private.inventory_movements(variant_id,delta,reason,actor_id) values(v.id,p_stock-v_old_stock,'staff.adjustment',auth.uid()); end if;
  insert into private.audit_log(actor_id,action,entity_id,details) values(auth.uid(),'variant.adjusted',p_id,jsonb_build_object('oldStock',v_old_stock,'stock',v.stock_on_hand,'oldPrice',v_old_price,'price',v.price_minor,'reason',p_reason));
  return jsonb_build_object('variantId',v.id,'stockOnHand',v.stock_on_hand,'priceMinor',v.price_minor);
end $$;

-- Functions are EXECUTE-public by default in PostgreSQL; explicitly close every boundary.
revoke all on all functions in schema private from public,anon,authenticated;
revoke all on function public.nool_backend_ready(),public.nool_catalogue(),public.nool_my_staff_membership(),public.nool_consume_rate_limit(text,integer,integer),
  public.nool_create_request(jsonb,jsonb,text,integer,uuid,text,text),public.nool_my_requests(uuid),public.nool_guest_requests(text,uuid),public.nool_admin_dashboard(),
  public.nool_quote_request(uuid,integer,integer,text),public.nool_confirm_request(uuid,integer,boolean),public.nool_transition_request(uuid,integer,text,text),
  public.nool_create_product(jsonb),public.nool_update_product(uuid,jsonb),public.nool_create_boutique(text,text,text,text,boolean),public.nool_adjust_variant(uuid,integer,integer,integer,text),
  public.nool_ordering_ready(text),public.nool_register_staff_session(uuid,uuid),public.nool_end_staff_session(uuid),public.nool_recover_guest_request(text,uuid,text) from public,anon,authenticated;
grant execute on function public.nool_catalogue() to anon,authenticated,service_role;
grant execute on function public.nool_backend_ready(),public.nool_consume_rate_limit(text,integer,integer),public.nool_guest_requests(text,uuid),public.nool_ordering_ready(text),public.nool_register_staff_session(uuid,uuid),public.nool_end_staff_session(uuid),public.nool_recover_guest_request(text,uuid,text) to service_role;
grant execute on function public.nool_create_request(jsonb,jsonb,text,integer,uuid,text,text) to authenticated,service_role;
grant execute on function public.nool_my_staff_membership(),public.nool_my_requests(uuid),public.nool_admin_dashboard(),public.nool_quote_request(uuid,integer,integer,text),
  public.nool_confirm_request(uuid,integer,boolean),public.nool_transition_request(uuid,integer,text,text),public.nool_create_product(jsonb),public.nool_update_product(uuid,jsonb),
  public.nool_create_boutique(text,text,text,text,boolean),public.nool_adjust_variant(uuid,integer,integer,integer,text) to authenticated;

commit;
