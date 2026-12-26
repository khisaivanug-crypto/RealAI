-- XiAV secure merchant-owned Pesapal payments.
-- All payment secrets and attempts are accessible only to the server service role.
-- Public customers use high-entropy, expiring bearer links; no payment table is public.

create table if not exists public.payment_connections (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  provider text not null check (provider in ('pesapal')),
  environment text not null check (environment in ('sandbox', 'live')),
  credentials_encrypted text not null,
  consumer_key_hint text not null check (char_length(consumer_key_hint) between 4 and 12),
  ipn_id text not null,
  status text not null default 'active' check (status in ('active', 'disabled')),
  enabled boolean not null default true,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, provider, environment)
);

create table if not exists public.payment_attempts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  order_id uuid not null,
  provider text not null check (provider in ('pesapal')),
  environment text not null check (environment in ('sandbox', 'live')),
  merchant_reference text not null unique
    check (merchant_reference ~ '^[A-Za-z0-9_.:-]{1,50}$'),
  provider_tracking_id text,
  public_token_hash text not null unique check (public_token_hash ~ '^[a-f0-9]{64}$'),
  amount numeric(14,2) not null check (amount > 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'created'
    check (status in ('created', 'pending', 'completed', 'failed', 'reversed', 'expired', 'under_review')),
  redirect_url text,
  customer_name text not null check (char_length(customer_name) between 2 and 120),
  customer_phone text check (customer_phone is null or char_length(customer_phone) <= 40),
  customer_email text check (customer_email is null or char_length(customer_email) <= 254),
  confirmation_code text,
  payment_method text,
  provider_status_code integer check (provider_status_code is null or provider_status_code between 0 and 3),
  provider_status_description text check (
    provider_status_description is null or char_length(provider_status_description) <= 240
  ),
  expires_at timestamptz not null,
  checkout_started_at timestamptz,
  verified_at timestamptz,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payment_attempt_order_same_workspace
    foreign key (organization_id, order_id)
    references public.orders (organization_id, id)
    on delete restrict
);

create index if not exists payment_attempts_org_created_idx
  on public.payment_attempts (organization_id, created_at desc);
create index if not exists payment_attempts_order_status_idx
  on public.payment_attempts (order_id, status, created_at desc);
create index if not exists payment_attempts_provider_tracking_idx
  on public.payment_attempts (provider, provider_tracking_id)
  where provider_tracking_id is not null;

-- A single live checkout attempt per order prevents duplicate customer charges.
create unique index if not exists payment_attempts_one_active_per_order_uidx
  on public.payment_attempts (order_id)
  where status in ('created', 'pending');

create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  payment_attempt_id uuid not null references public.payment_attempts (id) on delete restrict,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  event_type text not null check (char_length(event_type) between 1 and 80),
  status_code integer check (status_code is null or status_code between 0 and 3),
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now()
);

create index if not exists payment_events_attempt_created_idx
  on public.payment_events (payment_attempt_id, created_at desc);

alter table public.payment_connections enable row level security;
alter table public.payment_attempts enable row level security;
alter table public.payment_events enable row level security;

revoke all on public.payment_connections from public, anon, authenticated;
revoke all on public.payment_attempts from public, anon, authenticated;
revoke all on public.payment_events from public, anon, authenticated;
grant select, insert, update, delete on public.payment_connections to service_role;
grant select, insert, update, delete on public.payment_attempts to service_role;
grant select, insert, update, delete on public.payment_events to service_role;

create or replace function public.apply_verified_pesapal_payment(
  p_attempt_id uuid,
  p_merchant_reference text,
  p_tracking_id text,
  p_status_code integer,
  p_amount numeric,
  p_currency text,
  p_confirmation_code text,
  p_payment_method text,
  p_status_description text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_attempt public.payment_attempts%rowtype;
  v_order public.orders%rowtype;
  v_next_status text;
  v_event_type text;
  v_previous_status text;
begin
  if p_attempt_id is null
     or p_status_code is null
     or p_status_code not in (0, 1, 2, 3)
     or p_merchant_reference is null
     or p_tracking_id is null
     or p_amount is null
     or p_currency is null then
    raise exception 'Verified payment fields are incomplete.' using errcode = '22023';
  end if;

  select * into v_attempt
  from public.payment_attempts
  where id = p_attempt_id
  for update;

  if not found
     or v_attempt.provider <> 'pesapal'
     or v_attempt.merchant_reference <> p_merchant_reference
     or v_attempt.provider_tracking_id <> p_tracking_id
     or round(v_attempt.amount, 2) <> round(p_amount, 2)
     or v_attempt.currency <> upper(p_currency) then
    raise exception 'Verified provider details do not match the stored payment attempt.'
      using errcode = '22023';
  end if;

  select * into v_order
  from public.orders
  where id = v_attempt.order_id
    and organization_id = v_attempt.organization_id
  for update;

  if not found then
    raise exception 'The order for this payment could not be found.' using errcode = 'P0002';
  end if;

  v_previous_status := v_attempt.status;

  if v_attempt.status = 'reversed' or p_status_code = 3 then
    v_next_status := 'reversed';
  elsif p_status_code = 1 and (
    v_order.status = 'cancelled'
    or round(v_order.total_amount, 2) <> round(v_attempt.amount, 2)
    or v_order.currency <> v_attempt.currency
    or (v_order.payment_status = 'paid' and v_attempt.status <> 'completed')
  ) then
    -- A successful payment that no longer matches the order needs manual review.
    v_next_status := 'under_review';
  elsif p_status_code = 1 then
    v_next_status := 'completed';
  elsif p_status_code = 2 then
    v_next_status := case when v_attempt.status = 'completed' then 'completed' else 'failed' end;
  else
    v_next_status := case
      when v_attempt.status in ('completed', 'failed', 'reversed', 'expired', 'under_review') then v_attempt.status
      else 'pending'
    end;
  end if;

  update public.payment_attempts
    set status = v_next_status,
        provider_status_code = p_status_code,
        confirmation_code = coalesce(p_confirmation_code, confirmation_code),
        payment_method = coalesce(p_payment_method, payment_method),
        provider_status_description = left(coalesce(p_status_description, ''), 240),
        verified_at = now(),
        updated_at = now()
  where id = v_attempt.id;

  if v_next_status = 'completed' then
    update public.orders
      set payment_status = 'paid',
          updated_at = now()
    where id = v_order.id
      and organization_id = v_order.organization_id
      and status <> 'cancelled';
    v_event_type := 'payment.completed';
  elsif v_next_status = 'reversed' or v_next_status = 'under_review' then
    update public.orders
      set payment_status = 'under_review',
          updated_at = now()
    where id = v_order.id
      and organization_id = v_order.organization_id;
    v_event_type := 'payment.requires_review';
  elsif v_next_status = 'failed' then
    v_event_type := 'payment.failed';
  else
    v_event_type := 'payment.pending';
  end if;

  if v_next_status is distinct from v_previous_status then
    insert into public.payment_events (
      payment_attempt_id, organization_id, event_type, status_code, details
    )
    values (
      v_attempt.id,
      v_attempt.organization_id,
      v_event_type,
      p_status_code,
      jsonb_build_object(
        'merchant_reference', p_merchant_reference,
        'payment_method', left(coalesce(p_payment_method, ''), 60),
        'status_description', left(coalesce(p_status_description, ''), 180),
        'confirmation_code', left(coalesce(p_confirmation_code, ''), 80)
      )
    );
  end if;

  if v_next_status is distinct from v_previous_status
     and v_event_type in ('payment.completed', 'payment.requires_review') then
    insert into public.audit_events (
      organization_id, actor_id, event_type, resource_type, resource_id, details
    )
    values (
      v_attempt.organization_id,
      null,
      v_event_type,
      'order',
      v_order.id,
      jsonb_build_object(
        'order_number', v_order.order_number,
        'provider', 'pesapal',
        'merchant_reference', p_merchant_reference,
        'status', v_next_status
      )
    );
  end if;

  return jsonb_build_object(
    'payment_attempt_id', v_attempt.id,
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'status', v_next_status,
    'payment_status', case
      when v_next_status = 'completed' then 'paid'
      when v_next_status in ('reversed', 'under_review') then 'under_review'
      else v_order.payment_status
    end
  );
end;
$function$;

revoke all on function public.apply_verified_pesapal_payment(
  uuid, text, text, integer, numeric, text, text, text, text
) from public, anon, authenticated;
grant execute on function public.apply_verified_pesapal_payment(
  uuid, text, text, integer, numeric, text, text, text, text
) to service_role;
