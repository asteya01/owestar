-- Owestar on Supabase: accounts, encrypted storage, secrets, logs and suggestions.
-- Every table has Row Level Security on. Money data is encrypted on the device before it is uploaded,
-- so the database only ever holds ciphertext for balances, groups and chats.

create extension if not exists pgcrypto;

-- ---------- helpers ----------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

-- ---------- profiles (one per sign-in) ----------
create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'You' check (char_length(display_name) between 1 and 60),
  avatar_url   text,
  currency     text not null default 'USD' check (char_length(currency) = 3),
  locale       text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(split_part(new.raw_user_meta_data->>'full_name', ' ', 1), ''), nullif(split_part(new.email, '@', 1), ''), 'You'))
  on conflict do nothing;
  insert into public.entitlements (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

-- ---------- plans (written only by the server, read by the owner) ----------
create table public.entitlements (
  user_id            uuid primary key references auth.users(id) on delete cascade,
  tier               text not null default 'free' check (tier in ('free','pro','max')),
  status             text not null default 'none' check (status in ('none','trialing','active','past_due','canceled')),
  stripe_customer_id text,
  current_period_end timestamptz,
  updated_at         timestamptz not null default now()
);
create trigger entitlements_updated before update on public.entitlements for each row execute function public.set_updated_at();

create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- encrypted vaults (account backup, shared groups) ----------
create table public.vaults (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references auth.users(id) on delete cascade,
  slot       text not null check (char_length(slot) between 1 and 64),   -- 'account' or a hashed group id
  kind       text not null default 'account' check (kind in ('account','group')),
  iv         text not null,
  ciphertext text not null check (char_length(ciphertext) < 8000000),    -- encrypted on the device
  rev        bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, slot)
);
create trigger vaults_updated before update on public.vaults for each row execute function public.set_updated_at();

create table public.vault_members (
  vault_id uuid not null references public.vaults(id) on delete cascade,
  user_id  uuid not null references auth.users(id) on delete cascade,
  role     text not null default 'editor' check (role in ('editor','viewer')),
  primary key (vault_id, user_id)
);

create or replace function public.can_read_vault(v uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.vaults x where x.id = v and x.owner_id = (select auth.uid()))
      or exists (select 1 from public.vault_members m where m.vault_id = v and m.user_id = (select auth.uid()));
$$;
create or replace function public.can_write_vault(v uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.vaults x where x.id = v and x.owner_id = (select auth.uid()))
      or exists (select 1 from public.vault_members m where m.vault_id = v and m.user_id = (select auth.uid()) and m.role = 'editor');
$$;

-- ---------- per-person secrets (pay handles, tokens). Ciphertext only. ----------
create table public.user_secrets (
  user_id    uuid not null references auth.users(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 64),
  iv         text not null,
  ciphertext text not null check (char_length(ciphertext) < 20000),
  updated_at timestamptz not null default now(),
  primary key (user_id, name)
);
create trigger user_secrets_updated before update on public.user_secrets for each row execute function public.set_updated_at();

-- ---------- app secrets and switches (server only: no policy, so apps cannot read it) ----------
create table public.app_secrets (
  key        text primary key,
  value      text not null,
  note       text,
  updated_at timestamptz not null default now()
);
create trigger app_secrets_updated before update on public.app_secrets for each row execute function public.set_updated_at();

-- ---------- logs (opt-in error and usage events; never amounts or names) ----------
create table public.app_logs (
  id          bigint generated always as identity primary key,
  user_id     uuid references auth.users(id) on delete set null,
  level       text not null default 'info' check (level in ('debug','info','warn','error')),
  event       text not null check (char_length(event) between 1 and 80),
  meta        jsonb not null default '{}'::jsonb check (pg_column_size(meta) < 4096),
  app_version text,
  platform    text,
  created_at  timestamptz not null default now()
);
create index app_logs_created_idx on public.app_logs (created_at desc);
create index app_logs_user_idx on public.app_logs (user_id, created_at desc);

-- ---------- suggestions (ideas from people, with votes) ----------
create table public.suggestions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users(id) on delete set null,
  category   text not null default 'idea' check (category in ('idea','bug','design','other')),
  title      text not null check (char_length(title) between 3 and 120),
  body       text check (char_length(body) <= 2000),
  status     text not null default 'new' check (status in ('new','planned','building','shipped','declined','hidden')),
  vote_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index suggestions_votes_idx on public.suggestions (vote_count desc, created_at desc);
create trigger suggestions_updated before update on public.suggestions for each row execute function public.set_updated_at();

create table public.suggestion_votes (
  suggestion_id uuid not null references public.suggestions(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  created_at    timestamptz not null default now(),
  primary key (suggestion_id, user_id)
);
create or replace function public.bump_votes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then update public.suggestions set vote_count = vote_count + 1 where id = new.suggestion_id;
  else update public.suggestions set vote_count = greatest(vote_count - 1, 0) where id = old.suggestion_id; end if;
  return null;
end $$;
create trigger votes_count after insert or delete on public.suggestion_votes for each row execute function public.bump_votes();

-- ====================== Row Level Security ======================
alter table public.profiles          enable row level security;
alter table public.entitlements      enable row level security;
alter table public.vaults            enable row level security;
alter table public.vault_members     enable row level security;
alter table public.user_secrets      enable row level security;
alter table public.app_secrets       enable row level security;   -- no policies on purpose
alter table public.app_logs          enable row level security;
alter table public.suggestions       enable row level security;
alter table public.suggestion_votes  enable row level security;

-- profiles: your own row
create policy "profiles read own"   on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "profiles update own" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- entitlements: read your own; only the server writes
create policy "entitlements read own" on public.entitlements for select to authenticated using (user_id = (select auth.uid()));

-- vaults
create policy "vaults read"   on public.vaults for select to authenticated using (public.can_read_vault(id));
create policy "vaults insert" on public.vaults for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "vaults update" on public.vaults for update to authenticated using (public.can_write_vault(id)) with check (public.can_write_vault(id));
create policy "vaults delete" on public.vaults for delete to authenticated using (owner_id = (select auth.uid()));
create policy "members read"  on public.vault_members for select to authenticated using (user_id = (select auth.uid()) or public.can_write_vault(vault_id));
create policy "members add"   on public.vault_members for insert to authenticated with check (exists (select 1 from public.vaults v where v.id = vault_id and v.owner_id = (select auth.uid())));
create policy "members drop"  on public.vault_members for delete to authenticated using (user_id = (select auth.uid()) or exists (select 1 from public.vaults v where v.id = vault_id and v.owner_id = (select auth.uid())));

-- user secrets: only you
create policy "secrets own" on public.user_secrets for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- logs: anyone may write one (signed in or not), only about themselves; you can read your own; nobody edits or deletes
create policy "logs insert" on public.app_logs for insert to anon, authenticated with check (user_id is null or user_id = (select auth.uid()));
create policy "logs read own" on public.app_logs for select to authenticated using (user_id = (select auth.uid()));

-- suggestions: everyone can read what isn't hidden, post as themselves, vote once; owners can edit while it is new
create policy "ideas read"   on public.suggestions for select to anon, authenticated using (status <> 'hidden' or user_id = (select auth.uid()));
create policy "ideas insert" on public.suggestions for insert to anon, authenticated with check (status = 'new' and vote_count = 0 and (user_id is null or user_id = (select auth.uid())));
create policy "ideas edit"   on public.suggestions for update to authenticated using (user_id = (select auth.uid()) and status = 'new') with check (user_id = (select auth.uid()) and status = 'new');
create policy "votes read"   on public.suggestion_votes for select to authenticated using (user_id = (select auth.uid()));
create policy "votes add"    on public.suggestion_votes for insert to authenticated with check (user_id = (select auth.uid()));
create policy "votes drop"   on public.suggestion_votes for delete to authenticated using (user_id = (select auth.uid()));

-- Nothing in app_secrets or entitlements can be written by the app keys.
revoke all on public.app_secrets from anon, authenticated;
revoke insert, update, delete on public.entitlements from anon, authenticated;
revoke update on public.suggestions from anon, authenticated;
grant update (title, body, category) on public.suggestions to authenticated;   -- never status or vote_count
revoke update, delete on public.app_logs from anon, authenticated;

-- Tidy-up: keep 90 days of logs (turn on pg_cron in the dashboard, then uncomment).
-- select cron.schedule('owestar-log-retention', '17 3 * * *', $$delete from public.app_logs where created_at < now() - interval '90 days'$$);
