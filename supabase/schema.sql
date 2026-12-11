-- Store Counter: database schema.
-- Run this once in Supabase → SQL Editor → New query → Run. Safe to run again.
-- Ids are created by the app (so entries made offline keep their links), hence no defaults on id.

create table if not exists medicines (
  id          uuid primary key,
  name        text not null,
  unit        text not null default 'strip',
  mrp         numeric(10,2) check (mrp >= 0),        -- selling price for one unit
  buy_price   numeric(10,2) check (buy_price >= 0),  -- latest wholesaler rate for one unit
  is_chronic  boolean not null default false,        -- bought every month (diabetes, BP, thyroid…)
  created_at  timestamptz not null default now()
);
create index if not exists medicines_name_idx on medicines (lower(name));

create table if not exists wholesalers (
  id          uuid primary key,
  name        text not null,
  phone       text,
  created_at  timestamptz not null default now()
);

create table if not exists sales (
  id           uuid primary key,
  medicine_id  uuid not null references medicines(id),
  qty          integer not null check (qty > 0),
  amount       numeric(10,2) not null check (amount >= 0),
  sold_at      timestamptz not null default now()
);
create index if not exists sales_sold_at_idx on sales (sold_at);

-- Customers who asked for a medicine the store did not have.
create table if not exists requests (
  id              uuid primary key,
  medicine_id     uuid not null references medicines(id),
  qty             integer not null check (qty > 0),
  customer_name   text,
  customer_phone  text,                -- cleared when the order is closed
  will_return     boolean not null default false,
  status          text not null check (status in
                    ('waiting','ordered','arrived','called','collected','lost','noted','stocked')),
  wholesaler_id   uuid references wholesalers(id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists requests_created_at_idx on requests (created_at);
create index if not exists requests_status_idx on requests (status);
-- noted = customer did not wait; stocked = that medicine is now on the shelf (entry closed).
-- Kept here so running this file again also updates a database made with an older version.
alter table requests drop constraint if exists requests_status_check;
alter table requests add constraint requests_status_check check (status in
  ('waiting','ordered','arrived','called','collected','lost','noted','stocked'));

create table if not exists visits (
  id             uuid primary key,
  wholesaler_id  uuid not null references wholesalers(id),
  visited_at     timestamptz not null default now()
);
create index if not exists visits_visited_at_idx on visits (visited_at);

create table if not exists purchases (
  id             uuid primary key,
  visit_id       uuid references visits(id),
  wholesaler_id  uuid not null references wholesalers(id),
  medicine_id    uuid not null references medicines(id),
  qty            integer not null check (qty > 0),
  rate           numeric(10,2) not null check (rate >= 0),
  purchased_at   timestamptz not null default now()
);
create index if not exists purchases_purchased_at_idx on purchases (purchased_at);

-- What wholesalers said during a visit.
create table if not exists visit_notes (
  id             uuid primary key,
  visit_id       uuid not null references visits(id),
  wholesaler_id  uuid not null references wholesalers(id),
  kind           text not null check (kind in ('hot','rising','short','category','new','price')),
  medicine_id    uuid references medicines(id),
  category       text,
  text           text,
  created_at     timestamptz not null default now()
);
create index if not exists visit_notes_created_at_idx on visit_notes (created_at);

-- Only signed-in users (your dad's account) can read or write anything.
grant usage on schema public to authenticated;
do $$
declare t text;
begin
  foreach t in array array['medicines','wholesalers','sales','requests','visits','purchases','visit_notes']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "signed in users" on %I', t);
    execute format('create policy "signed in users" on %I for all to authenticated using (true) with check (true)', t);
    -- Table access for signed-in users only; the public (anon) key alone can do nothing.
    execute format('grant select, insert, update, delete on %I to authenticated', t);
    execute format('revoke all on %I from anon', t);
  end loop;
end $$;
