-- 在 Supabase 專案的 SQL Editor 整份貼上執行一次。
-- 另外要到 Authentication 設定開啟 Anonymous sign-ins。

create table public.rooms (
  code text primary key check (char_length(code) between 4 and 40),
  key_hash text not null
);
create table public.members (
  room text references public.rooms(code) on delete cascade,
  user_id uuid not null,
  is_chair boolean not null default false,
  primary key (room, user_id)
);
create table public.items (
  id uuid primary key default gen_random_uuid(),
  room text not null references public.rooms(code) on delete cascade,
  kind text not null check (kind in ('station','post','reply','agenda')),
  data jsonb not null check (pg_column_size(data) < 60000),
  owner uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
create index on public.items (room, created_at);

alter table public.rooms enable row level security;
alter table public.members enable row level security;
alter table public.items enable row level security;

create function public.is_member(r text) returns boolean
language sql security definer set search_path = '' stable as
$$ select exists(select 1 from public.members where room = r and user_id = auth.uid()) $$;

create function public.is_chair(r text) returns boolean
language sql security definer set search_path = '' stable as
$$ select exists(select 1 from public.members where room = r and user_id = auth.uid() and is_chair) $$;

-- 加入房間；房間不存在且提供了主席密碼時建立。回傳是否為主席。
create function public.join_room(p_code text, p_key text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare h text; chair boolean;
begin
  if auth.uid() is null then raise exception '尚未登入'; end if;
  select key_hash into h from public.rooms where code = p_code;
  if h is null then
    if char_length(p_key) < 8 then raise exception '房間不存在；要建立請輸入至少 8 字的主席密碼'; end if;
    h := encode(sha256(convert_to(p_code || ':' || p_key, 'UTF8')), 'hex');
    insert into public.rooms values (p_code, h);
  end if;
  chair := h = encode(sha256(convert_to(p_code || ':' || p_key, 'UTF8')), 'hex');
  if p_key <> '' and not chair then raise exception '主席密碼錯誤'; end if;
  insert into public.members values (p_code, auth.uid(), chair)
    on conflict (room, user_id) do update set is_chair = excluded.is_chair;
  return chair;
end $$;

create policy read_items on public.items for select to authenticated
  using (public.is_member(room));
create policy add_items on public.items for insert to authenticated
  with check (public.is_member(room) and owner = auth.uid()
              and (kind <> 'agenda' or public.is_chair(room)));
create policy edit_items on public.items for update to authenticated
  using (public.is_chair(room) or (owner = auth.uid() and kind <> 'agenda' and public.is_member(room)))
  with check (public.is_chair(room) or (owner = auth.uid() and kind <> 'agenda' and public.is_member(room)));
create policy delete_items on public.items for delete to authenticated
  using (public.is_chair(room) or (owner = auth.uid() and public.is_member(room)));

-- 只開放需要的權限；rooms / members 只能透過上面的函式存取
revoke all on public.rooms, public.members, public.items from anon, authenticated;
grant select, insert, delete on public.items to authenticated;
grant update (data) on public.items to authenticated;
revoke execute on function public.join_room(text, text) from public, anon;
grant execute on function public.join_room(text, text) to authenticated;

alter publication supabase_realtime add table public.items;
