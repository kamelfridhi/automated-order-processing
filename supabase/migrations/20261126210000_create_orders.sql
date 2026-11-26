create type public.order_status as enum (
	'new',
	'needs_review',
	'transferred',
	'irrelevant',
	'duplicate'
);

create table public.orders (
	id uuid primary key default gen_random_uuid(),
	status public.order_status not null default 'new',

	email_from text not null,
	email_subject text not null,
	email_body text not null,
	email_hash text not null,
	email_received_at timestamptz not null default now(),

	-- Nullable: extraction can fail or return incomplete data.
	customer_name text,
	article_number text,
	quantity integer,
	delivery_date date,
	delivery_address text,

	extracted_data jsonb,
	review_reason text check (
		review_reason in ('extraction_failed', 'validation_failed', 'erp_rejected', 'erp_unavailable')
	),
	issues jsonb not null default '[]'::jsonb,
	extraction_error boolean,

	erp_order_id text,
	erp_attempts integer not null default 0,
	duplicate_of uuid references public.orders (id),

	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create index orders_status_idx on public.orders (status);
create index orders_created_at_idx on public.orders (created_at desc);
create index orders_duplicate_lookup_idx on public.orders (email_from, email_hash);

create table public.order_events (
	id uuid primary key default gen_random_uuid(),
	order_id uuid not null references public.orders (id) on delete cascade,
	event_type text not null,
	from_status public.order_status,
	to_status public.order_status,
	details jsonb not null default '{}'::jsonb,
	actor text not null default 'system',
	created_at timestamptz not null default now()
);

create index order_events_order_id_idx on public.order_events (order_id, created_at);

create function public.set_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	new.updated_at = now();
	return new;
end;
$$;

create trigger orders_set_updated_at
	before update on public.orders
	for each row execute function public.set_updated_at();

alter table public.orders enable row level security;
alter table public.order_events enable row level security;

revoke all on public.orders, public.order_events from anon;
grant select, update on public.orders to authenticated;
grant select, insert on public.order_events to authenticated;
grant all on public.orders, public.order_events to service_role;

create policy "Authenticated users can read orders"
	on public.orders for select to authenticated using (true);

create policy "Authenticated users can update orders"
	on public.orders for update to authenticated using (true) with check (true);

create policy "Authenticated users can read order events"
	on public.order_events for select to authenticated using (true);

create policy "Authenticated users can add order events"
	on public.order_events for insert to authenticated with check (true);
