-- 스위츠 v1 초기 스키마
-- 사장님(auth.users) 1명 = 가게(stores) 1개. 모든 데이터는 store_id로 묶이고,
-- RLS는 "내 가게 데이터만" 보이게 한다. 웹훅 저장은 서버(secret key)에서만 한다.

create table public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null default '내 가게',
  ig_user_id text unique,
  ig_username text,
  pickup_hours text,
  created_at timestamptz not null default now()
);

-- 인스타 토큰은 브라우저에서 절대 못 읽게 별도 테이블 + 정책 없음(서버 전용)
create table public.store_secrets (
  store_id uuid primary key references public.stores(id) on delete cascade,
  ig_access_token text,
  ig_token_expires_at timestamptz,
  updated_at timestamptz not null default now()
);

create table public.menus (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null,
  price integer,
  daily_limit integer,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index menus_store_id_idx on public.menus(store_id);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  ig_user_id text,
  ig_handle text,
  name text,
  phone text,
  order_count integer not null default 0,
  created_at timestamptz not null default now(),
  unique (store_id, ig_user_id)
);
create index customers_store_id_idx on public.customers(store_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  channel text not null check (channel in ('instagram', 'kakao', 'naver')),
  direction text not null default 'in' check (direction in ('in', 'out')),
  external_id text,
  thread_id text,               -- 인스타: 손님의 IGSID
  sender_handle text,
  body text,
  received_at timestamptz not null default now(),
  seen_at timestamptz,
  status text not null default 'new' check (status in ('new', 'drafted', 'done', 'ignored')),
  draft jsonb,                  -- AI가 뽑은 예약 카드 초안
  unique (store_id, external_id)
);
create index messages_store_received_idx on public.messages(store_id, received_at desc);
create index messages_thread_idx on public.messages(store_id, thread_id);

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  message_id uuid references public.messages(id) on delete set null,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text,
  customer_contact text,
  channel text,
  pickup_at timestamptz,
  status text not null default 'confirmed'
    check (status in ('inquiry', 'confirmed', 'paid', 'picked_up', 'no_show', 'canceled')),
  memo text,
  created_at timestamptz not null default now()
);
create index reservations_store_pickup_idx on public.reservations(store_id, pickup_at);
create index reservations_message_idx on public.reservations(message_id);
create index reservations_customer_idx on public.reservations(customer_id);

create table public.reservation_items (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  menu_id uuid references public.menus(id) on delete set null,
  menu_name_raw text not null,
  quantity integer not null check (quantity > 0)
);
create index reservation_items_reservation_idx on public.reservation_items(reservation_id);
create index reservation_items_menu_idx on public.reservation_items(menu_id);

-- RLS
alter table public.stores enable row level security;
alter table public.store_secrets enable row level security;
alter table public.menus enable row level security;
alter table public.customers enable row level security;
alter table public.messages enable row level security;
alter table public.reservations enable row level security;
alter table public.reservation_items enable row level security;

-- 내 가게 id 집합 (RLS 안에서 select로 감싸 캐싱되게 사용)
create policy "own store select" on public.stores for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "own store insert" on public.stores for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "own store update" on public.stores for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

-- store_secrets: 정책 없음 = authenticated/anon 접근 불가, 서버 secret key만 사용

create policy "own menus" on public.menus for all to authenticated
  using (store_id in (select id from public.stores where owner_id = (select auth.uid())))
  with check (store_id in (select id from public.stores where owner_id = (select auth.uid())));

create policy "own customers" on public.customers for all to authenticated
  using (store_id in (select id from public.stores where owner_id = (select auth.uid())))
  with check (store_id in (select id from public.stores where owner_id = (select auth.uid())));

create policy "own messages" on public.messages for all to authenticated
  using (store_id in (select id from public.stores where owner_id = (select auth.uid())))
  with check (store_id in (select id from public.stores where owner_id = (select auth.uid())));

create policy "own reservations" on public.reservations for all to authenticated
  using (store_id in (select id from public.stores where owner_id = (select auth.uid())))
  with check (store_id in (select id from public.stores where owner_id = (select auth.uid())));

create policy "own reservation items" on public.reservation_items for all to authenticated
  using (reservation_id in (
    select r.id from public.reservations r
    join public.stores s on s.id = r.store_id
    where s.owner_id = (select auth.uid())))
  with check (reservation_id in (
    select r.id from public.reservations r
    join public.stores s on s.id = r.store_id
    where s.owner_id = (select auth.uid())));

grant select, insert, update on public.stores to authenticated;
grant select, insert, update, delete on public.menus, public.customers, public.messages,
  public.reservations, public.reservation_items to authenticated;
revoke all on public.store_secrets from anon, authenticated;
