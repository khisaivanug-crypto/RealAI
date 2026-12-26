-- Supporting indexes for the new XiAV payment foreign keys.
-- All indexes are additive and safe to apply to existing payment data.

create index if not exists payment_attempts_org_order_idx
  on public.payment_attempts (organization_id, order_id);

create index if not exists payment_attempts_created_by_idx
  on public.payment_attempts (created_by);

create index if not exists payment_connections_created_by_idx
  on public.payment_connections (created_by);

create index if not exists payment_events_org_created_idx
  on public.payment_events (organization_id, created_at desc);
