-- Owestar chat on Supabase Realtime.
-- Messages are encrypted on the device with the chat's own key before they are sent, so this database only ever
-- holds ciphertext (iv + c). Row Level Security means you can only read or write rooms you have joined, and a
-- trigger caps how fast one account can post (slow-mode) so a script cannot flood a room.

create table public.chat_rooms (
  id         text primary key check (id ~ '^[0-9a-f]{32}$'),      -- sha256(secret) prefix, the server never sees the secret
  created_by uuid not null default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table public.chat_members (
  room      text not null references public.chat_rooms(id) on delete cascade,
  user_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  dev       text check (char_length(dev) <= 64),
  joined_at timestamptz not null default now(),
  primary key (room, user_id)
);
create table public.chat_messages (
  id      text primary key check (char_length(id) between 8 and 80),
  room    text not null references public.chat_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  dev     text not null check (char_length(dev) <= 64),
  ts      bigint not null,                                         -- server clock, ms
  iv      text not null check (char_length(iv) <= 40),
  c       text not null check (char_length(c) <= 1500000),         -- ciphertext (photos and voice notes are inside it)
  exp     bigint                                                   -- disappearing messages, ms epoch
);
create index chat_messages_room_ts on public.chat_messages (room, ts);
create index chat_messages_user_ts on public.chat_messages (user_id, ts);
create index chat_members_user on public.chat_members (user_id);

create or replace function public.is_chat_member(p_room text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.chat_members m where m.room = p_room and m.user_id = (select auth.uid()))
$$;

-- joining: anyone who can derive the room id (they hold the invite secret) can join. Limited to 40 joins an hour.
create or replace function public.join_room(p_room text, p_dev text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'sign in first' using errcode = '28000'; end if;
  if p_room !~ '^[0-9a-f]{32}$' then raise exception 'bad room' using errcode = '22023'; end if;
  if exists (select 1 from public.chat_members where room = p_room and user_id = uid) then
    update public.chat_members set dev = coalesce(p_dev, dev) where room = p_room and user_id = uid; return;
  end if;
  if (select count(*) from public.chat_members where user_id = uid and joined_at > now() - interval '1 hour') >= 40 then
    raise exception 'slow down' using errcode = 'P0001'; end if;
  insert into public.chat_rooms (id, created_by) values (p_room, uid) on conflict do nothing;
  insert into public.chat_members (room, user_id, dev) values (p_room, uid, p_dev);
end $$;

-- every message: stamp the real time and the real sender, cap the rate (60 a minute per account, 12 in any 5 seconds)
create or replace function public.chat_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); nowms bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  new.user_id := uid; new.ts := nowms;
  if (select count(*) from public.chat_messages where user_id = uid and ts > nowms - 60000) >= 60
     or (select count(*) from public.chat_messages where user_id = uid and ts > nowms - 5000) >= 12 then
    raise exception 'slow mode' using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger chat_messages_guard before insert on public.chat_messages for each row execute function public.chat_before_insert();

alter table public.chat_rooms    enable row level security;
alter table public.chat_members  enable row level security;
alter table public.chat_messages enable row level security;

create policy "rooms read"    on public.chat_rooms    for select to authenticated using (public.is_chat_member(id));
create policy "members read"  on public.chat_members  for select to authenticated using (public.is_chat_member(room));
create policy "members leave" on public.chat_members  for delete to authenticated using (user_id = (select auth.uid()));
create policy "msgs read"     on public.chat_messages for select to authenticated using (public.is_chat_member(room) and (exp is null or exp > (extract(epoch from now()) * 1000)::bigint));
create policy "msgs send"     on public.chat_messages for insert to authenticated with check (public.is_chat_member(room) and user_id = (select auth.uid()));
create policy "msgs unsend"   on public.chat_messages for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.chat_rooms, public.chat_members, public.chat_messages from anon;
revoke insert, update on public.chat_rooms, public.chat_members from authenticated;   -- only join_room() writes these
revoke update on public.chat_messages from authenticated;                              -- messages are never edited, edits are new messages
grant execute on function public.join_room(text, text) to authenticated;
revoke execute on function public.join_room(text, text) from anon;

-- live updates
alter table public.chat_messages replica identity full;
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end $$;

-- Tidy-up: remove expired and old messages (turn on pg_cron, then uncomment).
-- select cron.schedule('owestar-chat-expiry', '*/15 * * * *', $$delete from public.chat_messages where exp is not null and exp < (extract(epoch from now()) * 1000)::bigint$$);
