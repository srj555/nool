-- NOOL admin operations: boutique editing, variant management, inventory ledger,
-- staff administration, business settings, request timeline and funnel insights.
-- Additive (expand-only) on top of 202612040001_commerce_foundation.sql.
begin;

alter table private.commerce_settings
  add column if not exists default_delivery_minor integer not null default 1500 check (default_delivery_minor between 0 and 1000000),
  add column if not exists free_delivery_threshold_minor integer not null default 30000 check (free_delivery_threshold_minor between 0 and 100000000),
  add column if not exists support_email text check (support_email is null or (length(support_email) between 3 and 254 and support_email like '%@%')),
  add column if not exists updated_at timestamptz not null default now();
alter table public.order_requests add column if not exists whatsapp_opened_at timestamptz;
alter table public.boutiques add column if not exists contact_name text not null default '' check (length(contact_name) <= 150);

-- Staff-only email lookup. auth.users is managed by the identity provider.
create function private.user_email(p_user uuid) returns text language sql stable security definer set search_path='' as $$
  select (to_jsonb(u)->>'email') from auth.users u where u.id=p_user
$$;
create function private.boutique_json(b public.boutiques) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',b.id,'slug',b.slug,'name',b.name,'town',b.town,'description',b.description,'image',b.image,'isExample',b.is_example,
    'active',b.active,'sellerAgreementConfirmed',b.seller_agreement_confirmed,'contactName',b.contact_name,
    'productCount',(select count(*) from public.products p where p.boutique_id=b.id),
    'publishedCount',(select count(*) from public.products p where p.boutique_id=b.id and p.status='published'))
$$;

create function public.nool_admin_update_boutique(p_id uuid,p_input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_role text; b public.boutiques; v_active boolean; v_agreement boolean;
begin
  v_role:=private.require_staff(array['owner','catalogue']);
  if p_input is null or jsonb_typeof(p_input)<>'object' then raise exception 'INVALID_INPUT'; end if;
  select * into b from public.boutiques where id=p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if b.is_example then raise exception 'INVALID_INPUT'; end if;
  v_agreement:=b.seller_agreement_confirmed; v_active:=b.active;
  -- Only the owner can record the seller agreement or open/close a boutique.
  if p_input ? 'sellerAgreementConfirmed' or p_input ? 'active' then
    if v_role<>'owner' then raise exception 'STAFF_REQUIRED' using errcode='42501'; end if;
    v_agreement:=coalesce((p_input->>'sellerAgreementConfirmed')::boolean,v_agreement);
    v_active:=coalesce((p_input->>'active')::boolean,v_active);
    if v_active and not v_agreement then raise exception 'AGREEMENT_REQUIRED'; end if;
  end if;
  if (p_input ? 'name' and length(coalesce(p_input->>'name','')) not between 1 and 150)
    or (p_input ? 'town' and length(coalesce(p_input->>'town','')) not between 1 and 100)
    or (p_input ? 'description' and length(coalesce(p_input->>'description','')) not between 1 and 1500)
    or (p_input ? 'contactName' and length(coalesce(p_input->>'contactName','')) > 150)
    or (p_input ? 'image' and p_input->>'image' is not null and length(p_input->>'image') > 1500) then raise exception 'INVALID_INPUT'; end if;
  update public.boutiques set name=coalesce(p_input->>'name',name),town=coalesce(p_input->>'town',town),description=coalesce(p_input->>'description',description),
    contact_name=coalesce(p_input->>'contactName',contact_name),image=case when p_input ? 'image' then p_input->>'image' else image end,
    seller_agreement_confirmed=v_agreement,active=v_active where id=p_id returning * into b;
  -- Closing a boutique takes its pieces out of the live catalogue (public catalogue already requires b.active).
  insert into private.audit_log(actor_id,action,entity_id,details) values(auth.uid(),'boutique.updated',b.id,jsonb_build_object('active',b.active,'agreement',b.seller_agreement_confirmed));
  return private.boutique_json(b);
end $$;

create function public.nool_admin_save_variant(p_product_id uuid,p_variant_id uuid,p_input jsonb,p_reason text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.product_variants; v_mode text; v_min integer; v_max integer; v_qty integer;
begin
  perform private.require_staff(array['owner','catalogue']);
  if p_input is null or jsonb_typeof(p_input)<>'object' or p_reason is null or length(p_reason) not between 3 and 500 then raise exception 'INVALID_INPUT'; end if;
  if not exists(select 1 from public.products where id=p_product_id) then raise exception 'NOT_FOUND'; end if;
  v_mode:=p_input->>'fulfilmentMode';
  if v_mode not in ('dubai_stock','made_to_order') then raise exception 'INVALID_INPUT'; end if;
  v_min:=case when v_mode='made_to_order' then (p_input->>'leadTimeMinDays')::integer end;
  v_max:=case when v_mode='made_to_order' then (p_input->>'leadTimeMaxDays')::integer end;
  if p_variant_id is null then
    v_qty:=coalesce((p_input->>'quantity')::integer,0);
    insert into public.product_variants(product_id,sku,size,color,price_minor,stock_on_hand,fulfilment_mode,lead_time_min_days,lead_time_max_days,active)
      values(p_product_id,p_input->>'sku',p_input->>'size',p_input->>'color',(p_input->>'priceMinor')::integer,v_qty,v_mode,v_min,v_max,coalesce((p_input->>'active')::boolean,true)) returning * into v;
    if v_qty>0 then insert into private.inventory_movements(variant_id,delta,reason,actor_id) values(v.id,v_qty,'staff.initial_count',auth.uid()); end if;
    insert into private.audit_log(actor_id,action,entity_id,details) values(auth.uid(),'variant.created',v.id,jsonb_build_object('productId',p_product_id,'reason',p_reason));
  else
    select * into v from public.product_variants where id=p_variant_id and product_id=p_product_id for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    -- A variant holding confirmed reservations cannot change how it is fulfilled or be retired.
    if v.reserved_quantity>0 and (v_mode<>v.fulfilment_mode or coalesce((p_input->>'active')::boolean,true)=false) then raise exception 'VARIANT_RESERVED'; end if;
    update public.product_variants set sku=coalesce(p_input->>'sku',sku),size=coalesce(p_input->>'size',size),color=coalesce(p_input->>'color',color),
      price_minor=coalesce((p_input->>'priceMinor')::integer,price_minor),fulfilment_mode=v_mode,lead_time_min_days=v_min,lead_time_max_days=v_max,
      active=coalesce((p_input->>'active')::boolean,active) where id=v.id returning * into v;
    insert into private.audit_log(actor_id,action,entity_id,details) values(auth.uid(),'variant.updated',v.id,jsonb_build_object('productId',p_product_id,'active',v.active,'priceMinor',v.price_minor,'reason',p_reason));
  end if;
  return jsonb_build_object('id',v.id,'sku',v.sku,'size',v.size,'color',v.color,'priceMinor',v.price_minor,'stockOnHand',v.stock_on_hand,'reservedQuantity',v.reserved_quantity,
    'availableQuantity',v.stock_on_hand-v.reserved_quantity,'fulfilmentMode',v.fulfilment_mode,'leadTimeMinDays',v.lead_time_min_days,'leadTimeMaxDays',v.lead_time_max_days,'active',v.active);
end $$;

create function public.nool_admin_inventory() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_role text;
begin
  v_role:=private.require_staff();
  return jsonb_build_object(
    'variants',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'productId',p.id,'productName',p.name,'productStatus',p.status,'boutiqueName',b.name,
      'sku',v.sku,'size',v.size,'color',v.color,'priceMinor',v.price_minor,'stockOnHand',v.stock_on_hand,'reservedQuantity',v.reserved_quantity,
      'availableQuantity',v.stock_on_hand-v.reserved_quantity,'fulfilmentMode',v.fulfilment_mode,'leadTimeMinDays',v.lead_time_min_days,'leadTimeMaxDays',v.lead_time_max_days,'active',v.active)
      -- Wholesale cost is owner-only.
      || case when v_role='owner' then jsonb_build_object('wholesaleMinor',c.wholesale_minor,'wholesaleCurrency',c.wholesale_currency,'landedAedMinor',c.landed_aed_minor) else '{}'::jsonb end
      order by b.name,p.name,v.size,v.id)
      from public.product_variants v join public.products p on p.id=v.product_id join public.boutiques b on b.id=p.boutique_id left join private.variant_costs c on c.variant_id=v.id),'[]'::jsonb),
    'movements',coalesce((select jsonb_agg(m order by (m->>'createdAt') desc) from (select jsonb_build_object('id',m.id,'variantId',m.variant_id,'sku',v.sku,'requestId',m.request_id,
      'delta',m.delta,'reservedDelta',m.reserved_delta,'reason',m.reason,'actorEmail',private.user_email(m.actor_id),'createdAt',m.created_at) m
      from private.inventory_movements m join public.product_variants v on v.id=m.variant_id order by m.created_at desc,m.id desc limit 150) x(m)),'[]'::jsonb));
end $$;

create function public.nool_admin_set_variant_cost(p_variant_id uuid,p_wholesale_minor bigint,p_currency text,p_landed_aed_minor bigint) returns jsonb language plpgsql security definer set search_path='' as $$
begin
  perform private.require_staff(array['owner']);
  if p_wholesale_minor is null or p_wholesale_minor not between 0 and 100000000 or p_currency not in ('AED','INR')
    or (p_landed_aed_minor is not null and p_landed_aed_minor not between 0 and 100000000) then raise exception 'INVALID_INPUT'; end if;
  if not exists(select 1 from public.product_variants where id=p_variant_id) then raise exception 'NOT_FOUND'; end if;
  insert into private.variant_costs(variant_id,wholesale_minor,wholesale_currency,landed_aed_minor,updated_at) values(p_variant_id,p_wholesale_minor,p_currency,p_landed_aed_minor,now())
    on conflict(variant_id) do update set wholesale_minor=excluded.wholesale_minor,wholesale_currency=excluded.wholesale_currency,landed_aed_minor=excluded.landed_aed_minor,updated_at=now();
  insert into private.audit_log(actor_id,action,entity_id,details) values(auth.uid(),'variant.cost_updated',p_variant_id,'{}'::jsonb);
  return jsonb_build_object('variantId',p_variant_id,'wholesaleMinor',p_wholesale_minor,'wholesaleCurrency',p_currency,'landedAedMinor',p_landed_aed_minor);
end $$;

create function public.nool_admin_staff() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  perform private.require_staff(array['owner']);
  return coalesce((select jsonb_agg(jsonb_build_object('userId',s.user_id,'email',private.user_email(s.user_id),'role',s.role,'active',s.active,'createdAt',s.created_at,'isYou',s.user_id=auth.uid()) order by s.active desc,s.created_at)
    from public.staff_members s),'[]'::jsonb);
end $$;

create function public.nool_admin_add_staff(p_email text,p_role text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid;
begin
  perform private.require_staff(array['owner']);
  if p_role not in ('owner','operations','catalogue') or p_email is null or length(p_email) not between 3 and 254 then raise exception 'INVALID_INPUT'; end if;
  -- The person must have verified their email with NOOL once; there is no unverified invitation by address.
  select u.id into v_user from auth.users u where lower(to_jsonb(u)->>'email')=lower(trim(p_email)) limit 1;
  if v_user is null then raise exception 'STAFF_USER_NOT_FOUND'; end if;
  insert into public.staff_members(user_id,role,active) values(v_user,p_role,true) on conflict(user_id) do update set role=excluded.role,active=true;
  insert into private.audit_log(actor_id,action,entity_id,details) values(auth.uid(),'staff.added',v_user,jsonb_build_object('role',p_role));
  return public.nool_admin_staff();
end $$;

create function public.nool_admin_update_staff(p_user_id uuid,p_role text,p_active boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.staff_members;
begin
  perform private.require_staff(array['owner']);
  if p_role not in ('owner','operations','catalogue') or p_active is null then raise exception 'INVALID_INPUT'; end if;
  select * into s from public.staff_members where user_id=p_user_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_user_id=auth.uid() and (p_role<>'owner' or not p_active) then raise exception 'CANNOT_CHANGE_SELF'; end if;
  if s.role='owner' and s.active and (p_role<>'owner' or not p_active)
     and (select count(*) from public.staff_members where role='owner' and active)<=1 then raise exception 'LAST_OWNER'; end if;
  update public.staff_members set role=p_role,active=p_active where user_id=p_user_id;
  -- Removing access ends every registered staff session immediately.
  if not p_active then delete from private.staff_login_sessions where user_id=p_user_id; end if;
  insert into private.audit_log(actor_id,action,entity_id,details) values(auth.uid(),'staff.updated',p_user_id,jsonb_build_object('role',p_role,'active',p_active));
  return public.nool_admin_staff();
end $$;

create function public.nool_admin_settings() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  perform private.require_staff();
  return (select jsonb_build_object('orderingEnabled',c.enabled,'whatsappNumber',c.whatsapp_number,'defaultDeliveryMinor',c.default_delivery_minor,
    'freeDeliveryThresholdMinor',c.free_delivery_threshold_minor,'supportEmail',c.support_email,'updatedAt',c.updated_at) from private.commerce_settings c);
end $$;

create function public.nool_admin_update_settings(p_input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare c private.commerce_settings;
begin
  perform private.require_staff(array['owner']);
  if p_input is null or jsonb_typeof(p_input)<>'object' then raise exception 'INVALID_INPUT'; end if;
  select * into c from private.commerce_settings for update;
  if p_input ? 'whatsappNumber' and p_input->>'whatsappNumber' is not null and p_input->>'whatsappNumber' !~ '^[1-9][0-9]{7,14}$' then raise exception 'INVALID_INPUT'; end if;
  update private.commerce_settings set
    whatsapp_number=case when p_input ? 'whatsappNumber' then p_input->>'whatsappNumber' else whatsapp_number end,
    default_delivery_minor=coalesce((p_input->>'defaultDeliveryMinor')::integer,default_delivery_minor),
    free_delivery_threshold_minor=coalesce((p_input->>'freeDeliveryThresholdMinor')::integer,free_delivery_threshold_minor),
    support_email=case when p_input ? 'supportEmail' then nullif(trim(p_input->>'supportEmail'),'') else support_email end,
    enabled=coalesce((p_input->>'orderingEnabled')::boolean,enabled),updated_at=now()
    returning * into c;
  if c.enabled and c.whatsapp_number is null then raise exception 'WHATSAPP_REQUIRED'; end if;
  insert into private.audit_log(actor_id,action,entity_id,details) values(auth.uid(),'settings.updated',null,jsonb_build_object('orderingEnabled',c.enabled,'whatsappSet',c.whatsapp_number is not null));
  return public.nool_admin_settings();
end $$;

create function public.nool_admin_activity(p_entity_id uuid default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_role text;
begin
  v_role:=private.require_staff();
  -- Catalogue staff do not see order activity; operations staff do not see staff/settings activity.
  return coalesce((select jsonb_agg(x order by (x->>'createdAt') desc) from (select jsonb_build_object('id',a.id,'action',a.action,'entityId',a.entity_id,'details',a.details,
      'actorEmail',private.user_email(a.actor_id),'createdAt',a.created_at) x
    from private.audit_log a
    where (p_entity_id is null or a.entity_id=p_entity_id)
      and (v_role='owner' or (v_role='operations' and a.action like 'request.%') or (v_role='catalogue' and (a.action like 'product.%' or a.action like 'variant.%' or a.action like 'boutique.%')))
      and not (v_role<>'owner' and a.action='variant.cost_updated')
    order by a.created_at desc,a.id desc limit 200) t),'[]'::jsonb);
end $$;

create function public.nool_admin_insights() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_role text;
begin
  v_role:=private.require_staff();
  return jsonb_build_object(
    'funnel',case when v_role in ('owner','operations') then jsonb_build_object(
      'requests30d',(select count(*) from public.order_requests where created_at>now()-interval '30 days'),
      'whatsappOpened30d',(select count(*) from public.order_requests where created_at>now()-interval '30 days' and whatsapp_opened_at is not null),
      'quoted30d',(select count(*) from public.order_requests where created_at>now()-interval '30 days' and status<>'requested'),
      'confirmed30d',(select count(*) from public.order_requests where created_at>now()-interval '30 days' and status in ('confirmed','packed','dispatched','delivered')),
      'delivered30d',(select count(*) from public.order_requests where created_at>now()-interval '30 days' and status='delivered'),
      'confirmedValue30dMinor',(select coalesce(sum(total_minor),0) from public.order_requests where created_at>now()-interval '30 days' and status in ('confirmed','packed','dispatched','delivered'))) else null end,
    'stock',jsonb_build_object(
      'physicalUnits',(select coalesce(sum(v.stock_on_hand),0) from public.product_variants v where v.active and v.fulfilment_mode='dubai_stock'),
      'reservedUnits',(select coalesce(sum(v.reserved_quantity),0) from public.product_variants v where v.active and v.fulfilment_mode='dubai_stock'),
      'sellableUnits',(select coalesce(sum(v.stock_on_hand-v.reserved_quantity),0) from public.product_variants v join public.products p on p.id=v.product_id join public.boutiques b on b.id=p.boutique_id
        where v.active and v.fulfilment_mode='dubai_stock' and p.status='published' and not p.is_example and b.active),
      'madeToOrderVariants',(select count(*) from public.product_variants v where v.active and v.fulfilment_mode='made_to_order'),
      'activeBoutiques',(select count(*) from public.boutiques where active and not is_example)),
    'byStatus',case when v_role in ('owner','operations') then (select coalesce(jsonb_object_agg(status,n),'{}'::jsonb) from (select status,count(*) n from public.order_requests group by status) s) else '{}'::jsonb end);
end $$;

-- Customer tapped "Continue in WhatsApp". A tap is not proof of a sent message; it is only a funnel signal.
create function public.nool_mark_whatsapp_opened(p_id uuid,p_guest_hash text default null) returns boolean language plpgsql security definer set search_path='' as $$
begin
  if auth.role()='service_role' then
    if p_guest_hash is null or p_guest_hash !~ '^[a-f0-9]{64}$' then raise exception 'INVALID_INPUT'; end if;
    update public.order_requests set whatsapp_opened_at=coalesce(whatsapp_opened_at,now()) where id=p_id and guest_hash=p_guest_hash and user_id is null;
  else
    if auth.uid() is null or p_guest_hash is not null then raise exception 'INVALID_INPUT'; end if;
    update public.order_requests set whatsapp_opened_at=coalesce(whatsapp_opened_at,now()) where id=p_id and user_id=auth.uid();
  end if;
  return found;
end $$;

-- Request JSON now reports the WhatsApp handoff signal.
create or replace function private.request_json(r public.order_requests) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',r.id,'reference',r.reference,'status',r.status,'version',r.version,'items',r.items,'customer',r.customer,
    'note',r.note,'subtotalMinor',r.subtotal_minor,'shippingMinor',r.shipping_minor,'totalMinor',r.total_minor,'deliveryNote',r.delivery_note,
    'createdAt',r.created_at,'updatedAt',r.updated_at,'expiresAt',r.expires_at,'whatsappUrl',null,'paymentStatus','not_collected','whatsappOpenedAt',r.whatsapp_opened_at)
$$;
-- Admin dashboard boutiques now include their operational state.
create or replace function public.nool_admin_dashboard() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_role text;
begin
  v_role:=private.require_staff();
  return jsonb_build_object('role',v_role,'requests',case when v_role in ('owner','operations') then (select coalesce(jsonb_agg(private.request_json(r) order by r.created_at desc),'[]'::jsonb) from (select * from public.order_requests order by created_at desc limit 200) r) else '[]'::jsonb end,
    'products',(select coalesce(jsonb_agg(private.product_json(p,true) order by p.created_at desc),'[]'::jsonb) from public.products p),
    'boutiques',(select coalesce(jsonb_agg(private.boutique_json(b) order by b.name),'[]'::jsonb) from public.boutiques b),
    'metrics',jsonb_build_object('pendingRequests',case when v_role in ('owner','operations') then (select count(*) from public.order_requests where status in ('requested','quoted') and expires_at>now()) else 0 end,
      'confirmedOrders',case when v_role in ('owner','operations') then (select count(*) from public.order_requests where status in ('confirmed','packed','dispatched','delivered')) else 0 end,
      'lowStockVariants',(select count(*) from public.product_variants where active and fulfilment_mode='dubai_stock' and stock_on_hand-reserved_quantity<3),
      'publishedProducts',(select count(*) from public.products where status='published')));
end $$;
-- Admin product projection includes retired variants so staff can restore them.
create or replace function private.product_json(p public.products,p_admin boolean default false) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',p.id,'slug',p.slug,'name',p.name,'description',p.description,'boutiqueId',p.boutique_id,
    'boutiqueName',b.name,'category',p.category,'material',p.material,'care',p.care,'images',p.images,'status',p.status,'isExample',p.is_example,
    'photographyPermissionConfirmed',case when p_admin then p.photography_permission_confirmed end,
    'priceMinor',coalesce((select min(v.price_minor) from public.product_variants v where v.product_id=p.id and v.active),0),
    'variants',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'sku',v.sku,'size',v.size,'color',v.color,'priceMinor',v.price_minor,
      'availableQuantity',v.stock_on_hand-v.reserved_quantity,'fulfilmentMode',v.fulfilment_mode,'leadTimeMinDays',v.lead_time_min_days,'leadTimeMaxDays',v.lead_time_max_days)
      || case when p_admin then jsonb_build_object('stockOnHand',v.stock_on_hand,'reservedQuantity',v.reserved_quantity,'active',v.active) else '{}'::jsonb end order by v.size,v.id)
      from public.product_variants v where v.product_id=p.id and (v.active or p_admin)),'[]'::jsonb)) from public.boutiques b where b.id=p.boutique_id
$$;

revoke all on all functions in schema private from public,anon,authenticated;
revoke all on function public.nool_admin_update_boutique(uuid,jsonb),public.nool_admin_save_variant(uuid,uuid,jsonb,text),public.nool_admin_inventory(),
  public.nool_admin_set_variant_cost(uuid,bigint,text,bigint),public.nool_admin_staff(),public.nool_admin_add_staff(text,text),public.nool_admin_update_staff(uuid,text,boolean),
  public.nool_admin_settings(),public.nool_admin_update_settings(jsonb),public.nool_admin_activity(uuid),public.nool_admin_insights(),public.nool_mark_whatsapp_opened(uuid,text),
  public.nool_admin_dashboard() from public,anon,authenticated;
grant execute on function public.nool_admin_update_boutique(uuid,jsonb),public.nool_admin_save_variant(uuid,uuid,jsonb,text),public.nool_admin_inventory(),
  public.nool_admin_set_variant_cost(uuid,bigint,text,bigint),public.nool_admin_staff(),public.nool_admin_add_staff(text,text),public.nool_admin_update_staff(uuid,text,boolean),
  public.nool_admin_settings(),public.nool_admin_update_settings(jsonb),public.nool_admin_activity(uuid),public.nool_admin_insights(),public.nool_admin_dashboard() to authenticated;
grant execute on function public.nool_mark_whatsapp_opened(uuid,text) to authenticated,service_role;

commit;
