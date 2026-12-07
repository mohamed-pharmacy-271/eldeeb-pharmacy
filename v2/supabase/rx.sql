alter table public.orders add column if not exists prescription_path text;

insert into storage.buckets (id, name, public)
values ('prescriptions', 'prescriptions', false)
on conflict (id) do update set public = false;

drop policy if exists "rx owner insert" on storage.objects;
create policy "rx owner insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'prescriptions' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "rx owner or admin read" on storage.objects;
create policy "rx owner or admin read" on storage.objects
  for select to authenticated
  using (bucket_id = 'prescriptions' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

select 'ok' as result;
