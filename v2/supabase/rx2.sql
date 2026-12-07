alter table public.orders add column if not exists has_rx boolean not null default false;
alter table public.orders add column if not exists rx_verified boolean not null default false;
alter table public.orders add column if not exists rx_verified_at timestamptz;

drop policy if exists "admin deletes orders" on public.orders;
create policy "admin deletes orders" on public.orders for delete using (public.is_admin());

drop policy if exists "admin deletes profiles" on public.profiles;
create policy "admin deletes profiles" on public.profiles for delete using (public.is_admin());

drop policy if exists "rx admin delete" on storage.objects;
create policy "rx admin delete" on storage.objects for delete to authenticated using (bucket_id = 'prescriptions' and public.is_admin());

select 'ok2' as result;
