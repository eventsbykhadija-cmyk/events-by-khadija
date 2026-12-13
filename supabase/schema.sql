-- ============================================================================
-- Events by Khadija — Admin ERP Database Schema (Supabase / PostgreSQL)
-- Run this once in Supabase SQL Editor. It is idempotent (IF NOT EXISTS).
-- Frontend .env: VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY (anon key only —
-- never put the service_role key in frontend code; RLS below enforces RBAC).
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- Helpers
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text default '',
  email text default '',
  phone text default '',
  role text not null default 'staff_member'
    check (role in ('super_admin','admin','event_manager','accountant','staff_member')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.user_role()
returns text language sql stable security definer set search_path = public as $$
  select coalesce(
    (select role from public.profiles where id = auth.uid()),
    (auth.jwt() -> 'user_metadata' ->> 'role'),
    'staff_member'
  );
$$;

create or replace function public.has_role(anyarray)
returns boolean language sql stable security definer set search_path = public as $$
  select public.user_role() = any($1);
$$;

-- ----------------------------------------------------------------------------
-- Profiles & RBAC config (profiles table is created above, before user_role())
-- ----------------------------------------------------------------------------
create table if not exists public.role_permissions (
  role text primary key
    check (role in ('super_admin','admin','event_manager','accountant','staff_member')),
  permissions jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.role_permissions (role, permissions) values
  ('super_admin', '{}'::jsonb),
  ('admin', '{"events":true,"expenses":true,"payments":true,"clients":true,"vendors":true,"staff":true,"inventory":true,"tasks":true,"reports":true,"approve_expenses":true}'::jsonb),
  ('event_manager', '{"events":true,"expenses":true,"tasks":true,"clients":true,"vendors":true,"inventory":true}'::jsonb),
  ('accountant', '{"expenses":true,"payments":true,"reports":true,"clients":true,"vendors":true}'::jsonb),
  ('staff_member', '{"tasks":true}'::jsonb)
on conflict (role) do nothing;

-- auto-create profile row on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'role', 'staff_member')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- Clients (CRM)
-- ----------------------------------------------------------------------------
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  client_code text unique,
  full_name text not null default '',
  phone text default '',
  email text default '',
  address text default '',
  company_name text default '',
  client_type text default 'Individual' check (client_type in ('Individual','Corporate','Other')),
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- legacy public/admin code reads a `customers` table
create or replace view public.customers as
  select *, full_name as customer_name from public.clients;

-- ----------------------------------------------------------------------------
-- Staff (must exist before events references it; also drives public Team page)
-- ----------------------------------------------------------------------------
create table if not exists public.staff (
  id uuid primary key default gen_random_uuid(),
  staff_id text unique,
  full_name text not null default '',
  role text default '',
  email text default '',
  phone text default '',
  salary numeric(14,2) not null default 0,
  salary_paid numeric(14,2) not null default 0,
  -- attendance summary: { present, absent, late } counts or plain note text
  attendance jsonb not null default '{}'::jsonb,
  performance_notes text default '',
  image_url text default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Events
-- ----------------------------------------------------------------------------
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  event_code text unique,
  event_id text unique,               -- legacy human code (EVT-0001)
  name text not null default '',
  client_id uuid references public.clients(id) on delete set null,
  -- legacy columns kept for the existing public/admin pages
  customer_name text default '',
  client_name text default '',
  client_phone text default '',
  client_email text default '',
  category text default 'Other'
    check (category in ('Wedding','Birthday','Corporate Event','Conference','Concert','Private Party','Exhibition','Other')),
  event_date date,
  start_time text default '',
  end_time text default '',
  venue_name text default '',
  venue_address text default '',
  event_location text default '',     -- legacy mirror of venue
  expected_guests int not null default 0,
  description text default '',
  notes text default '',
  budget numeric(14,2) not null default 0,
  total_budget numeric(14,2) not null default 0,   -- legacy mirror of budget
  agreed_price numeric(14,2) not null default 0,
  actual_cost numeric(14,2) not null default 0,    -- legacy mirror of approved expenses
  status text not null default 'Inquiry'
    check (status in ('Inquiry','Quotation Sent','Confirmed','In Progress','Completed','Cancelled','planning','confirmed','completed')),
  archived boolean not null default false,
  documents jsonb not null default '[]'::jsonb,    -- [{name,url}]
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.event_staff (
  event_id uuid not null references public.events(id) on delete cascade,
  staff_id uuid not null references public.staff(id) on delete cascade,
  role_in_event text default '',
  primary key (event_id, staff_id)
);

-- ----------------------------------------------------------------------------
-- Vendors & payments
-- ----------------------------------------------------------------------------
create table if not exists public.vendors (
  id uuid primary key default gen_random_uuid(),
  vendor_id text unique,
  vendor_name text not null default '',
  company_name text default '',
  contact_person text default '',
  service_type text default '',       -- legacy: service category
  category text default '',
  phone text default '',
  email text default '',
  address text default '',
  bank_details text default '',
  rating int not null default 0 check (rating between 0 and 5),
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.vendor_payments (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid references public.vendors(id) on delete set null,
  expense_id uuid,                    -- set FK after expenses table exists
  event_id uuid references public.events(id) on delete set null,
  amount numeric(14,2) not null default 0 check (amount >= 0),
  payment_date date default current_date,
  method text default 'Cash',
  reference text default '',
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.client_payments (
  id uuid primary key default gen_random_uuid(),
  payment_code text unique,
  event_id uuid references public.events(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  client_name text default '',
  amount numeric(14,2) not null default 0,
  payment_date date default current_date,
  method text default 'Cash' check (method in ('Cash','Bank Transfer','Credit/Debit Card','Online Payment','Other')),
  type text not null default 'installment' check (type in ('advance','installment','final','refund')),
  status text not null default 'completed' check (status in ('completed','pending','failed','refunded')),
  reference text default '',
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Expense categories & expenses
-- ----------------------------------------------------------------------------
create table if not exists public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  subcategories jsonb not null default '[]'::jsonb,  -- ["Catering", ...]
  is_predefined boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.expense_categories (name, subcategories, is_predefined) values
  ('Venue Booking', '["Hall rent","Advance","Damage deposit"]', true),
  ('Catering & Food', '["Food","Drinks","Dessert","Service staff"]', true),
  ('Decoration', '["Stage decor","Table decor","Backdrop","Lighting decor"]', true),
  ('Flowers', '["Bouquets","Stage flowers","Table flowers"]', true),
  ('Photography', '["Photographer","Photo booth","Album"]', true),
  ('Videography', '["Videographer","Drone","Highlight film"]', true),
  ('Sound System', '["Speakers","Microphones","DJ"]', true),
  ('Lighting', '["Stage lights","Ambient lighting","LED walls"]', true),
  ('Stage Setup', '["Stage","Ramp","Backdrop structure"]', true),
  ('Furniture & Equipment', '["Tables","Chairs","Tents","Generator"]', true),
  ('Transportation', '["Vehicle hire","Fuel","Logistics"]', true),
  ('Accommodation', '["Hotel rooms","Guest house"]', true),
  ('Staff Salaries', '["Event staff","Casual labor","Overtime"]', true),
  ('Security', '["Guards","Crowd control"]', true),
  ('Printing & Stationery', '["Invitations","Banners","Signage"]', true),
  ('Marketing & Advertising', '["Social media","Print ads"]', true),
  ('Entertainment', '["Live band","DJ","Performers"]', true),
  ('Gifts', '["Client gifts","Guest favors"]', true),
  ('Electricity & Generator', '["Generator hire","Fuel","Electrician"]', true),
  ('Miscellaneous', '["Other"]', true)
on conflict (name) do nothing;

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  expense_code text unique,
  expense_id text unique,             -- legacy human code (EXP-0001)
  event_id uuid references public.events(id) on delete set null,
  event_name text default '',         -- legacy mirror
  expense_date date default current_date,
  category text not null default 'Miscellaneous',
  subcategory text default '',
  description text default '',
  vendor_name text default '',
  vendor_contact text default '',
  vendor_id uuid references public.vendors(id) on delete set null,
  quantity numeric(12,2) not null default 1 check (quantity >= 0),
  unit text default 'unit',
  unit_price numeric(14,2) not null default 0 check (unit_price >= 0),
  total_amount numeric(14,2) not null default 0,    -- qty * unit_price (app-computed)
  discount numeric(14,2) not null default 0 check (discount >= 0),
  tax numeric(14,2) not null default 0 check (tax >= 0),
  final_amount numeric(14,2) not null default 0,    -- total - discount + tax (app-computed)
  amount numeric(14,2) not null default 0,          -- legacy mirror of final_amount
  payment_method text default 'Cash' check (payment_method in ('Cash','Bank Transfer','Credit/Debit Card','Online Payment','Other')),
  payment_status text not null default 'Unpaid' check (payment_status in ('Paid','Partial','Unpaid')),
  amount_paid numeric(14,2) not null default 0 check (amount_paid >= 0),
  receipt_url text default '',
  notes text default '',
  added_by text default '',
  approval_status text not null default 'approved' check (approval_status in ('pending','approved','rejected')),
  approved_by text default '',
  approval_date timestamptz,
  rejection_reason text default '',
  approval_notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint expenses_paid_le_final check (amount_paid <= final_amount or final_amount = 0)
);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'vendor_payments_expense_fk') then
    alter table public.vendor_payments
      add constraint vendor_payments_expense_fk
      foreign key (expense_id) references public.expenses(id) on delete set null;
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- Inventory, tasks, notifications, audit
-- ----------------------------------------------------------------------------
create table if not exists public.inventory (
  id uuid primary key default gen_random_uuid(),
  item_id text unique,
  item_name text not null default '',
  name text default '',               -- mirror kept in sync by app
  category text default '',
  total_quantity int not null default 0 check (total_quantity >= 0),
  quantity_available int not null default 0,
  quantity_used int not null default 0,
  available_quantity int not null default 0,  -- legacy mirror
  purchase_cost numeric(14,2) not null default 0,
  rental_cost numeric(14,2) not null default 0,
  condition text default 'Good' check (condition in ('New','Good','Fair','Damaged')),
  assigned_event_id uuid references public.events(id) on delete set null,
  return_date date,
  low_stock_threshold int not null default 5,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null default '',
  description text default '',
  due_date date,
  priority text not null default 'Medium' check (priority in ('Low','Medium','High','Urgent')),
  status text not null default 'Pending' check (status in ('Pending','In Progress','Completed')),
  event_id uuid references public.events(id) on delete set null,
  staff_id uuid references public.staff(id) on delete set null,
  created_by text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  type text default 'info',
  title text not null default '',
  message text default '',
  link text default '',
  is_read boolean not null default false,
  user_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor uuid references auth.users(id) on delete set null,
  entity text not null,
  entity_id text default '',
  action text not null,
  old_values jsonb,
  new_values jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.audit_financial_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_logs (actor, entity, entity_id, action, old_values, new_values)
  values (
    auth.uid(),
    TG_TABLE_NAME,
    coalesce(new.id::text, old.id::text, ''),
    TG_OP,
    case when TG_OP = 'DELETE' then to_jsonb(old) else to_jsonb(old) end,
    case when TG_OP = 'DELETE' then null else to_jsonb(new) end
  );
  if TG_OP = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists audit_expenses on public.expenses;
create trigger audit_expenses
  after insert or update or delete on public.expenses
  for each row execute function public.audit_financial_change();

drop trigger if exists audit_client_payments on public.client_payments;
create trigger audit_client_payments
  after insert or update or delete on public.client_payments
  for each row execute function public.audit_financial_change();

-- ----------------------------------------------------------------------------
-- Legacy public-website tables (columns inferred from existing frontend code)
-- ----------------------------------------------------------------------------
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null default '',
  slug text unique default '',
  description text default '',
  short_description text default '',
  category text default '',
  price_starting numeric(14,2) default 0,
  image_url text default '',
  features jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  inquiry_id text unique,
  customer_name text default '',
  phone_number text default '',
  whatsapp_number text default '',
  email_address text default '',
  event_type text default '',
  required_services jsonb not null default '[]'::jsonb,
  event_date date,
  event_location text default '',
  guest_count int default 0,
  estimated_budget numeric(14,2) default 0,
  additional_requirements text default '',
  status text not null default 'new',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.quotations (
  id uuid primary key default gen_random_uuid(),
  quotation_id text unique,
  inquiry_id text default '',
  customer_name text default '',
  event_type text default '',
  total_amount numeric(14,2) not null default 0,
  status text not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.gallery (
  id uuid primary key default gen_random_uuid(),
  title text default '',
  media_type text default 'photo' check (media_type in ('photo','video')),
  media_url text default '',
  event_type text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.portfolio (
  id uuid primary key default gen_random_uuid(),
  title text default '',
  description text default '',
  image_url text default '',
  category text default '',
  event_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  customer_name text default '',
  event_type text default '',
  testimonial_text text default '',
  rating int default 5,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text default '',
  email text default '',
  phone text default '',
  subject text default '',
  message text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- updated_at triggers
-- ----------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','role_permissions','clients','staff','events','vendors','vendor_payments',
    'client_payments','expense_categories','expenses','inventory','tasks','services',
    'inquiries','quotations','gallery','portfolio','testimonials','contact_messages'
  ] loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- Row Level Security
-- ----------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','role_permissions','clients','staff','events','event_staff','vendors',
    'vendor_payments','client_payments','expense_categories','expenses','inventory',
    'tasks','notifications','audit_logs','services','inquiries','quotations','gallery',
    'portfolio','testimonials','contact_messages'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- profiles: own row + admins read all
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_role(array['super_admin','admin']));
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists "profiles_role_admin" on public.profiles;
create policy "profiles_role_admin" on public.profiles for update to authenticated
  using (public.has_role(array['super_admin'])) with check (public.has_role(array['super_admin']));

-- role permissions config: super admin writes, authenticated reads
drop policy if exists "role_permissions_select" on public.role_permissions;
create policy "role_permissions_select" on public.role_permissions for select to authenticated using (true);
drop policy if exists "role_permissions_write" on public.role_permissions;
create policy "role_permissions_write" on public.role_permissions for all to authenticated
  using (public.has_role(array['super_admin'])) with check (public.has_role(array['super_admin']));

-- helper policy fragments (expanded per table)
-- clients / vendors: super+admin write; accountant+event_manager read/write basic; staff read
drop policy if exists "clients_select" on public.clients;
create policy "clients_select" on public.clients for select to authenticated using (true);
drop policy if exists "clients_write" on public.clients;
create policy "clients_write" on public.clients for all to authenticated
  using (public.has_role(array['super_admin','admin','event_manager','accountant']))
  with check (public.has_role(array['super_admin','admin','event_manager','accountant']));

drop policy if exists "vendors_select" on public.vendors;
create policy "vendors_select" on public.vendors for select to authenticated using (true);
drop policy if exists "vendors_write" on public.vendors;
create policy "vendors_write" on public.vendors for all to authenticated
  using (public.has_role(array['super_admin','admin','event_manager','accountant']))
  with check (public.has_role(array['super_admin','admin','event_manager','accountant']));

-- staff & inventory
drop policy if exists "staff_select" on public.staff;
create policy "staff_select" on public.staff for select to authenticated using (true);
drop policy if exists "staff_write" on public.staff;
create policy "staff_write" on public.staff for all to authenticated
  using (public.has_role(array['super_admin','admin'])) with check (public.has_role(array['super_admin','admin']));

drop policy if exists "inventory_select" on public.inventory;
create policy "inventory_select" on public.inventory for select to authenticated using (true);
drop policy if exists "inventory_write" on public.inventory;
create policy "inventory_write" on public.inventory for all to authenticated
  using (public.has_role(array['super_admin','admin','event_manager']))
  with check (public.has_role(array['super_admin','admin','event_manager']));

-- events: financial viewers read; managers write; staff read
drop policy if exists "events_select" on public.events;
create policy "events_select" on public.events for select to authenticated using (true);
drop policy if exists "events_write" on public.events;
create policy "events_write" on public.events for all to authenticated
  using (public.has_role(array['super_admin','admin','event_manager']))
  with check (public.has_role(array['super_admin','admin','event_manager']));
drop policy if exists "event_staff_all" on public.event_staff;
create policy "event_staff_all" on public.event_staff for all to authenticated
  using (public.has_role(array['super_admin','admin','event_manager']))
  with check (public.has_role(array['super_admin','admin','event_manager']));

-- FINANCIAL tables: accountant included; only super/admin may delete
drop policy if exists "expenses_select" on public.expenses;
create policy "expenses_select" on public.expenses for select to authenticated using (true);
drop policy if exists "expenses_write" on public.expenses;
create policy "expenses_write" on public.expenses for insert to authenticated
  with check (public.has_role(array['super_admin','admin','accountant','event_manager']));
drop policy if exists "expenses_update" on public.expenses;
create policy "expenses_update" on public.expenses for update to authenticated
  using (public.has_role(array['super_admin','admin','accountant','event_manager']))
  with check (public.has_role(array['super_admin','admin','accountant','event_manager']));
drop policy if exists "expenses_delete" on public.expenses;
create policy "expenses_delete" on public.expenses for delete to authenticated
  using (public.has_role(array['super_admin','admin']));

drop policy if exists "expense_categories_select" on public.expense_categories;
create policy "expense_categories_select" on public.expense_categories for select to authenticated using (true);
drop policy if exists "expense_categories_write" on public.expense_categories;
create policy "expense_categories_write" on public.expense_categories for all to authenticated
  using (public.has_role(array['super_admin','admin','accountant']))
  with check (public.has_role(array['super_admin','admin','accountant']));

drop policy if exists "client_payments_select" on public.client_payments;
create policy "client_payments_select" on public.client_payments for select to authenticated using (true);
drop policy if exists "client_payments_write" on public.client_payments;
create policy "client_payments_write" on public.client_payments for all to authenticated
  using (public.has_role(array['super_admin','admin','accountant']))
  with check (public.has_role(array['super_admin','admin','accountant']));

drop policy if exists "vendor_payments_select" on public.vendor_payments;
create policy "vendor_payments_select" on public.vendor_payments for select to authenticated using (true);
drop policy if exists "vendor_payments_write" on public.vendor_payments;
create policy "vendor_payments_write" on public.vendor_payments for all to authenticated
  using (public.has_role(array['super_admin','admin','accountant']))
  with check (public.has_role(array['super_admin','admin','accountant']));

-- tasks: staff can update their assigned tasks
drop policy if exists "tasks_select" on public.tasks;
create policy "tasks_select" on public.tasks for select to authenticated using (true);
drop policy if exists "tasks_write" on public.tasks;
create policy "tasks_write" on public.tasks for all to authenticated
  using (public.has_role(array['super_admin','admin','event_manager']))
  with check (public.has_role(array['super_admin','admin','event_manager']));
drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own" on public.tasks for update to authenticated
  using (staff_id is not null and exists (
    select 1 from public.staff s where s.id = tasks.staff_id and s.email = (auth.jwt() ->> 'email')
  )) with check (true);

-- notifications & audit
drop policy if exists "notifications_all" on public.notifications;
create policy "notifications_all" on public.notifications for all to authenticated
  using (user_id is null or user_id = auth.uid() or public.has_role(array['super_admin','admin']))
  with check (user_id is null or user_id = auth.uid() or public.has_role(array['super_admin','admin']));
drop policy if exists "audit_insert" on public.audit_logs;
create policy "audit_insert" on public.audit_logs for insert to authenticated with check (true);
drop policy if exists "audit_select" on public.audit_logs;
create policy "audit_select" on public.audit_logs for select to authenticated
  using (public.has_role(array['super_admin','admin','accountant']));

-- legacy public content: anyone reads, admins write; inquiries/contact accept public inserts
drop policy if exists "services_public_read" on public.services;
create policy "services_public_read" on public.services for select to anon, authenticated using (is_active);
drop policy if exists "services_select_auth" on public.services;
create policy "services_select_auth" on public.services for select to authenticated using (true);
drop policy if exists "services_write" on public.services;
create policy "services_write" on public.services for all to authenticated
  using (public.has_role(array['super_admin','admin'])) with check (public.has_role(array['super_admin','admin']));

drop policy if exists "gallery_public_read" on public.gallery;
create policy "gallery_public_read" on public.gallery for select to anon, authenticated using (true);
drop policy if exists "gallery_write" on public.gallery;
create policy "gallery_write" on public.gallery for all to authenticated
  using (public.has_role(array['super_admin','admin'])) with check (public.has_role(array['super_admin','admin']));

drop policy if exists "portfolio_public_read" on public.portfolio;
create policy "portfolio_public_read" on public.portfolio for select to anon, authenticated using (true);
drop policy if exists "portfolio_write" on public.portfolio;
create policy "portfolio_write" on public.portfolio for all to authenticated
  using (public.has_role(array['super_admin','admin'])) with check (public.has_role(array['super_admin','admin']));

drop policy if exists "testimonials_public_read" on public.testimonials;
create policy "testimonials_public_read" on public.testimonials for select to anon, authenticated using (true);
drop policy if exists "testimonials_write" on public.testimonials;
create policy "testimonials_write" on public.testimonials for all to authenticated
  using (public.has_role(array['super_admin','admin'])) with check (public.has_role(array['super_admin','admin']));

drop policy if exists "inquiries_public_insert" on public.inquiries;
create policy "inquiries_public_insert" on public.inquiries for insert to anon, authenticated with check (true);
drop policy if exists "inquiries_admin_select" on public.inquiries;
create policy "inquiries_admin_select" on public.inquiries for select to authenticated
  using (public.has_role(array['super_admin','admin','event_manager','accountant']));
drop policy if exists "inquiries_admin_update" on public.inquiries;
create policy "inquiries_admin_update" on public.inquiries for update to authenticated
  using (public.has_role(array['super_admin','admin','event_manager','accountant']))
  with check (public.has_role(array['super_admin','admin','event_manager','accountant']));
drop policy if exists "inquiries_admin_delete" on public.inquiries;
create policy "inquiries_admin_delete" on public.inquiries for delete to authenticated
  using (public.has_role(array['super_admin','admin','event_manager','accountant']));

drop policy if exists "quotations_admin" on public.quotations;
create policy "quotations_admin" on public.quotations for all to authenticated
  using (public.has_role(array['super_admin','admin','event_manager','accountant']))
  with check (public.has_role(array['super_admin','admin','event_manager','accountant']));

drop policy if exists "contact_public_insert" on public.contact_messages;
create policy "contact_public_insert" on public.contact_messages for insert to anon, authenticated with check (true);
drop policy if exists "contact_admin_read" on public.contact_messages;
create policy "contact_admin_read" on public.contact_messages for select to authenticated
  using (public.has_role(array['super_admin','admin','event_manager']));

-- ----------------------------------------------------------------------------
-- Storage: private bucket for receipts / event documents
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('event-documents', 'event-documents', false)
on conflict (id) do nothing;

drop policy if exists "event_docs_read" on storage.objects;
create policy "event_docs_read" on storage.objects for select to authenticated
  using (bucket_id = 'event-documents');
drop policy if exists "event_docs_write" on storage.objects;
create policy "event_docs_write" on storage.objects for insert to authenticated
  with check (bucket_id = 'event-documents' and public.has_role(array['super_admin','admin','event_manager','accountant']));
drop policy if exists "event_docs_update" on storage.objects;
create policy "event_docs_update" on storage.objects for update to authenticated
  using (bucket_id = 'event-documents' and public.has_role(array['super_admin','admin','event_manager','accountant']));
drop policy if exists "event_docs_delete" on storage.objects;
create policy "event_docs_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'event-documents' and public.has_role(array['super_admin','admin']));

-- indexes for common filters
create index if not exists idx_events_date on public.events(event_date);
create index if not exists idx_events_status on public.events(status);
create index if not exists idx_expenses_event on public.expenses(event_id);
create index if not exists idx_expenses_date on public.expenses(expense_date);
create index if not exists idx_expenses_category on public.expenses(category);
create index if not exists idx_expenses_approval on public.expenses(approval_status);
create index if not exists idx_client_payments_event on public.client_payments(event_id);
create index if not exists idx_tasks_due on public.tasks(due_date);
create index if not exists idx_notifications_created on public.notifications(created_at desc);

-- ============================================================================
-- Website CMS (draft -> publish workflow)
-- Singleton content (settings/navigation/themes/seo) keeps draft + published
-- JSONB so the preview layer never exposes unpublished changes. Pages carry
-- ordered `sections` inside draft_data/published_data (see also the
-- relational website_sections table). Public role may read ONLY published
-- rows; writes require super_admin/admin (publishing is additionally gated
-- in the app by the publish_website permission, super_admin by default).
-- ============================================================================

create table if not exists public.website_settings (
  id uuid primary key default gen_random_uuid(),
  item_key text not null unique default 'site',
  draft_data jsonb not null default '{}'::jsonb,
  published_data jsonb not null default '{}'::jsonb,
  updated_by text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.website_navigation (
  id uuid primary key default gen_random_uuid(),
  item_key text not null unique default 'main',
  draft_data jsonb not null default '{}'::jsonb,
  published_data jsonb not null default '{}'::jsonb,
  updated_by text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.website_themes (
  id uuid primary key default gen_random_uuid(),
  item_key text not null unique default 'main',
  draft_data jsonb not null default '{}'::jsonb,
  published_data jsonb not null default '{}'::jsonb,
  updated_by text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.website_seo (
  id uuid primary key default gen_random_uuid(),
  item_key text not null unique default 'site',
  draft_data jsonb not null default '{}'::jsonb,
  published_data jsonb not null default '{}'::jsonb,
  updated_by text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.website_pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null default '',
  status text not null default 'draft' check (status in ('draft','published','archived')),
  sort_order int not null default 99,
  draft_data jsonb not null default '{}'::jsonb,
  published_data jsonb not null default '{}'::jsonb,
  updated_by text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.website_sections (
  id uuid primary key default gen_random_uuid(),
  page_id uuid references public.website_pages(id) on delete cascade,
  section_key text default '',
  sort_order int not null default 99,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.website_media (
  id uuid primary key default gen_random_uuid(),
  name text default '',
  url text default '',
  media_type text default 'photo' check (media_type in ('photo','video')),
  created_by text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.website_revisions (
  id uuid primary key default gen_random_uuid(),
  entity_type text default '',
  entity_key text default '',
  entity_label text default '',
  snapshot jsonb not null default '{}'::jsonb,
  action text default 'publish',
  created_by text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.service_packages (
  id uuid primary key default gen_random_uuid(),
  name text not null default '',
  description text default '',
  price numeric(14,2) not null default 0,
  discount_percent numeric(5,2) not null default 0,
  image_url text default '',
  features jsonb not null default '[]'::jsonb,
  included_services jsonb not null default '[]'::jsonb,
  featured boolean not null default false,
  is_active boolean not null default true,
  status text not null default 'published' check (status in ('draft','published','archived')),
  sort_order int not null default 99,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.gallery_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text unique default '',
  sort_order int not null default 99,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  title text default '',
  description text default '',
  media_type text default 'photo' check (media_type in ('photo','video')),
  media_url text default '',
  category_id uuid references public.gallery_categories(id) on delete set null,
  category_name text default '',
  featured boolean not null default false,
  is_published boolean not null default true,
  status text not null default 'published' check (status in ('draft','published','archived')),
  sort_order int not null default 99,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- extend legacy services/testimonials with CMS fields (prices stay numeric PKR)
alter table public.services add column if not exists sort_order int not null default 99;
alter table public.services add column if not exists status text not null default 'published';
alter table public.testimonials add column if not exists is_approved boolean not null default true;
alter table public.testimonials add column if not exists is_published boolean not null default true;
alter table public.testimonials add column if not exists sort_order int not null default 99;
alter table public.testimonials add column if not exists image_url text default '';

do $$
declare t text;
begin
  foreach t in array array[
    'website_settings','website_navigation','website_themes','website_seo','website_pages',
    'website_sections','website_media','website_revisions','service_packages',
    'gallery_categories','gallery_items'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- CMS triggers for updated_at
do $$
declare t text;
begin
  foreach t in array array[
    'website_settings','website_navigation','website_themes','website_seo','website_pages',
    'website_sections','website_media','service_packages','gallery_categories','gallery_items'
  ] loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- public reads published content only
drop policy if exists "cms_settings_public" on public.website_settings;
create policy "cms_settings_public" on public.website_settings for select to anon, authenticated
  using (published_data <> '{}'::jsonb);
drop policy if exists "cms_settings_admin_read" on public.website_settings;
create policy "cms_settings_admin_read" on public.website_settings for select to authenticated
  using (public.has_role(array['super_admin','admin']));
drop policy if exists "cms_settings_write" on public.website_settings;
create policy "cms_settings_write" on public.website_settings for all to authenticated
  using (public.has_role(array['super_admin','admin']))
  with check (public.has_role(array['super_admin','admin']));

drop policy if exists "cms_navigation_public" on public.website_navigation;
create policy "cms_navigation_public" on public.website_navigation for select to anon, authenticated
  using (published_data <> '{}'::jsonb);
drop policy if exists "cms_navigation_admin_read" on public.website_navigation;
create policy "cms_navigation_admin_read" on public.website_navigation for select to authenticated
  using (public.has_role(array['super_admin','admin']));
drop policy if exists "cms_navigation_write" on public.website_navigation;
create policy "cms_navigation_write" on public.website_navigation for all to authenticated
  using (public.has_role(array['super_admin','admin']))
  with check (public.has_role(array['super_admin','admin']));

drop policy if exists "cms_themes_public" on public.website_themes;
create policy "cms_themes_public" on public.website_themes for select to anon, authenticated
  using (published_data <> '{}'::jsonb);
drop policy if exists "cms_themes_admin_read" on public.website_themes;
create policy "cms_themes_admin_read" on public.website_themes for select to authenticated
  using (public.has_role(array['super_admin','admin']));
drop policy if exists "cms_themes_write" on public.website_themes;
create policy "cms_themes_write" on public.website_themes for all to authenticated
  using (public.has_role(array['super_admin','admin']))
  with check (public.has_role(array['super_admin','admin']));

drop policy if exists "cms_seo_public" on public.website_seo;
create policy "cms_seo_public" on public.website_seo for select to anon, authenticated
  using (published_data <> '{}'::jsonb);
drop policy if exists "cms_seo_admin_read" on public.website_seo;
create policy "cms_seo_admin_read" on public.website_seo for select to authenticated
  using (public.has_role(array['super_admin','admin']));
drop policy if exists "cms_seo_write" on public.website_seo;
create policy "cms_seo_write" on public.website_seo for all to authenticated
  using (public.has_role(array['super_admin','admin']))
  with check (public.has_role(array['super_admin','admin']));

drop policy if exists "cms_pages_public" on public.website_pages;
create policy "cms_pages_public" on public.website_pages for select to anon, authenticated
  using (status = 'published');
drop policy if exists "cms_pages_admin_read" on public.website_pages;
create policy "cms_pages_admin_read" on public.website_pages for select to authenticated
  using (public.has_role(array['super_admin','admin']));
drop policy if exists "cms_pages_write" on public.website_pages;
create policy "cms_pages_write" on public.website_pages for all to authenticated
  using (public.has_role(array['super_admin','admin']))
  with check (public.has_role(array['super_admin','admin']));

drop policy if exists "cms_sections_admin" on public.website_sections;
create policy "cms_sections_admin" on public.website_sections for all to authenticated
  using (public.has_role(array['super_admin','admin']))
  with check (public.has_role(array['super_admin','admin']));

drop policy if exists "cms_media_public_read" on public.website_media;
create policy "cms_media_public_read" on public.website_media for select to anon, authenticated using (true);
drop policy if exists "cms_media_write" on public.website_media;
create policy "cms_media_write" on public.website_media for all to authenticated
  using (public.has_role(array['super_admin','admin']))
  with check (public.has_role(array['super_admin','admin']));

drop policy if exists "cms_revisions_admin" on public.website_revisions;
create policy "cms_revisions_admin" on public.website_revisions for all to authenticated
  using (public.has_role(array['super_admin','admin']))
  with check (public.has_role(array['super_admin','admin']));

drop policy if exists "cms_packages_public" on public.service_packages;
create policy "cms_packages_public" on public.service_packages for select to anon, authenticated
  using (status = 'published' and is_active);
drop policy if exists "cms_packages_admin_read" on public.service_packages;
create policy "cms_packages_admin_read" on public.service_packages for select to authenticated
  using (public.has_role(array['super_admin','admin']));
drop policy if exists "cms_packages_write" on public.service_packages;
create policy "cms_packages_write" on public.service_packages for all to authenticated
  using (public.has_role(array['super_admin','admin']))
  with check (public.has_role(array['super_admin','admin']));

drop policy if exists "cms_gallery_cats_public" on public.gallery_categories;
create policy "cms_gallery_cats_public" on public.gallery_categories for select to anon, authenticated using (true);
drop policy if exists "cms_gallery_cats_write" on public.gallery_categories;
create policy "cms_gallery_cats_write" on public.gallery_categories for all to authenticated
  using (public.has_role(array['super_admin','admin']))
  with check (public.has_role(array['super_admin','admin']));

drop policy if exists "cms_gallery_items_public" on public.gallery_items;
create policy "cms_gallery_items_public" on public.gallery_items for select to anon, authenticated
  using (is_published and status = 'published');
drop policy if exists "cms_gallery_items_admin_read" on public.gallery_items;
create policy "cms_gallery_items_admin_read" on public.gallery_items for select to authenticated
  using (public.has_role(array['super_admin','admin']));
drop policy if exists "cms_gallery_items_write" on public.gallery_items;
create policy "cms_gallery_items_write" on public.gallery_items for all to authenticated
  using (public.has_role(array['super_admin','admin']))
  with check (public.has_role(array['super_admin','admin']));

drop policy if exists "cms_testimonials_public" on public.testimonials;
create policy "cms_testimonials_public" on public.testimonials for select to anon, authenticated
  using (is_published);
drop policy if exists "cms_testimonials_write" on public.testimonials;
create policy "cms_testimonials_write" on public.testimonials for all to authenticated
  using (public.has_role(array['super_admin','admin']))
  with check (public.has_role(array['super_admin','admin']));

create index if not exists idx_cms_pages_slug on public.website_pages(slug);
create index if not exists idx_cms_sections_page on public.website_sections(page_id, sort_order);
create index if not exists idx_gallery_items_order on public.gallery_items(sort_order);
create index if not exists idx_service_packages_order on public.service_packages(sort_order);

-- tighten legacy public-read policies so CMS drafts stay private via the API too
drop policy if exists "testimonials_public_read" on public.testimonials;
drop policy if exists "services_public_read" on public.services;
create policy "services_public_read" on public.services for select to anon, authenticated
  using (is_active and status = 'published');
