-- xyzapk v3: no user sign in
-- Owner adds apps only through the Supabase dashboard.
-- Visitors can read apps and submit update requests.
-- Visitors cannot read update requests, add apps, edit apps, or delete apps.

create extension if not exists pgcrypto;

create table if not exists public.store_settings (
  id integer primary key check (id = 1),
  store_name text not null default 'xyzapk',
  updated_at timestamptz not null default now()
);

create table if not exists public.apps (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  developer text not null,
  category text not null default 'Tools',
  tagline text not null default '',
  about text not null default '',
  features text[] not null default '{}',
  size_mb numeric not null default 25 check (size_mb > 0),
  downloads_label text not null default '0',
  icon_url text not null default '/icons/sync.webp',
  download_url text not null default '',
  version text not null default '1.0.0',
  version_code integer not null default 1 check (version_code > 0),
  whats_new text not null default '',
  premium boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (name, developer)
);

create table if not exists public.update_requests (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.apps(id) on delete cascade,
  requester_name text not null default '' check (char_length(requester_name) <= 60),
  reference_link text not null check (char_length(reference_link) between 1 and 500),
  message text not null check (char_length(message) between 1 and 1000),
  status text not null default 'new' check (status in ('new','seen','done')),
  created_at timestamptz not null default now()
);

create index if not exists apps_category_idx on public.apps(category);
create index if not exists update_requests_app_idx on public.update_requests(app_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists apps_set_updated_at on public.apps;
create trigger apps_set_updated_at before update on public.apps
for each row execute function public.set_updated_at();

drop trigger if exists settings_set_updated_at on public.store_settings;
create trigger settings_set_updated_at before update on public.store_settings
for each row execute function public.set_updated_at();

insert into public.store_settings (id, store_name) values (1, 'xyzapk')
on conflict (id) do update set store_name = excluded.store_name;

alter table public.store_settings enable row level security;
alter table public.apps enable row level security;
alter table public.update_requests enable row level security;

grant usage on schema public to anon, authenticated;
grant select on public.store_settings, public.apps to anon, authenticated;
grant insert on public.update_requests to anon, authenticated;
revoke insert, update, delete on public.apps from anon, authenticated;
revoke update on public.store_settings from anon, authenticated;
revoke select, update, delete on public.update_requests from anon, authenticated;

drop policy if exists "public read settings" on public.store_settings;
create policy "public read settings" on public.store_settings for select using (true);

drop policy if exists "public read apps" on public.apps;
create policy "public read apps" on public.apps for select using (true);

drop policy if exists "public submit update requests" on public.update_requests;
create policy "public submit update requests" on public.update_requests
for insert with check (
  char_length(reference_link) between 1 and 500
  and char_length(message) between 1 and 1000
);

insert into storage.buckets (id, name, public)
values ('app-icons','app-icons',true), ('apks','apks',true)
on conflict (id) do update set public = true;

drop policy if exists "public read xyzapk files" on storage.objects;
create policy "public read xyzapk files" on storage.objects for select
using (bucket_id in ('app-icons','apks'));

do $$
begin
  alter publication supabase_realtime add table public.apps;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.store_settings;
exception when duplicate_object then null;
end $$;
