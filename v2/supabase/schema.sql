-- صيدلية الديب — v2 schema (Supabase / Postgres)
-- شغّل الملف ده في SQL Editor داخل مشروع Supabase بعد ما تعمله.
-- كل جدول عليه Row Level Security: العميل بيشوف بياناته هو بس، والأدمن بس يرفع بانرات.

-- 1) الأدمنز (إيميلات مسموح لها ترفع بانرات)
create table if not exists public.app_admins (
  email text primary key,
  created_at timestamptz default now()
);
alter table public.app_admins enable row level security;
-- مفيش policy للعميل: القراءة بتتم من الدوال اللي تحت بس.

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.app_admins a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- 2) بيانات العميل
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  address text,
  landmark text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  constraint phone_eg check (phone is null or phone ~ '^01[0125][0-9]{8}$')
);
alter table public.profiles enable row level security;

create policy "profile read own" on public.profiles
  for select using (auth.uid() = id);
create policy "profile insert own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profile update own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "admin reads profiles" on public.profiles
  for select using (public.is_admin());

-- 3) الطلبات
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code text not null default ('ORD-' || to_char(now(), 'YYMMDDHH24MISS')),
  status text not null default 'new',
  total numeric(10,2) not null default 0,
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz default now()
);
alter table public.orders enable row level security;

create policy "orders read own" on public.orders
  for select using (auth.uid() = user_id);
create policy "orders insert own" on public.orders
  for insert with check (auth.uid() = user_id);
create policy "admin reads orders" on public.orders
  for select using (public.is_admin());
create policy "admin updates orders" on public.orders
  for update using (public.is_admin());

-- 4) البانرات الإعلانية
create table if not exists public.banners (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  image_path text not null,          -- مسار داخل bucket اسمه banners
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz default now()
);
alter table public.banners enable row level security;

create policy "banners public read" on public.banners
  for select using (active = true);
create policy "admin all banners" on public.banners
  for all using (public.is_admin()) with check (public.is_admin());

-- 5) التخزين: bucket اسمه banners (صورة البانر)
insert into storage.buckets (id, name, public)
values ('banners', 'banners', true)
on conflict (id) do nothing;

create policy "banner images public read" on storage.objects
  for select using (bucket_id = 'banners');
create policy "banner images admin write" on storage.objects
  for insert with check (bucket_id = 'banners' and public.is_admin());
create policy "banner images admin delete" on storage.objects
  for delete using (bucket_id = 'banners' and public.is_admin());

-- 6) أول أدمن (غيّر الإيميل لإيميل محمد)
-- insert into public.app_admins (email) values ('owner@example.com') on conflict do nothing;
