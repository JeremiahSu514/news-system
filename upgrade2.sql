-- 第三版升級：固定帳號、兩關審稿、稿件編號、公告、紙條、記者會、會務。
-- 先執行過 schema.sql 與 upgrade.sql，再整份貼上執行。可重複執行。

create table if not exists public.seats (
  id uuid primary key default gen_random_uuid(),
  room text not null references public.rooms(code) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  kind text not null default 'member' check (kind in ('member','press')),
  code text not null,
  unique (room, code)
);
alter table public.seats enable row level security;
revoke all on public.seats from anon, authenticated;

alter table public.members add column if not exists seat_id uuid references public.seats(id) on delete cascade;
alter table public.items add column if not exists seat uuid;
alter table public.rooms add column if not exists post_seq int not null default 0;
alter table public.items drop constraint if exists items_kind_check;
alter table public.items add constraint items_kind_check check (kind in
  ('station','post','reply','agenda','crisis','secret','response','event','announce','note','presscon','speech','info'));

create or replace function public.my_seat(r text) returns uuid
language sql security definer set search_path = '' stable as
$$ select seat_id from public.members where room = r and user_id = auth.uid() $$;

-- 是不是自己的東西：固定帳號看席位（換裝置仍算），否則看裝置身分
create or replace function public.is_own(r text, o uuid, s uuid) returns boolean
language sql security definer set search_path = '' stable as
$$ select public.is_member(r) and case when s is null then o = auth.uid() else s = public.my_seat(r) end $$;

create or replace function public.join_room(p_code text, p_key text) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.rooms; s public.seats; h text; c boolean; p boolean;
begin
  if auth.uid() is null then raise exception '尚未登入'; end if;
  h := encode(sha256(convert_to(p_code || ':' || p_key, 'UTF8')), 'hex');
  select * into r from public.rooms where code = p_code;
  if not found then
    if char_length(p_key) < 8 then raise exception '房間不存在；要建立請輸入至少 8 字的主席密碼'; end if;
    insert into public.rooms (code, key_hash) values (p_code, h) returning * into r;
  end if;
  c := r.key_hash = h;
  if not c then select * into s from public.seats where room = p_code and code = upper(trim(p_key)); end if;
  p := not c and (coalesce(r.press_hash = h, false) or coalesce(s.kind = 'press', false));
  if p_key <> '' and not c and not p and s.id is null then raise exception '密碼或代表碼錯誤'; end if;
  if p_key = '' and exists (select 1 from public.seats where room = p_code) then
    raise exception '本房間使用固定帳號，請輸入代表碼';
  end if;
  insert into public.members (room, user_id, is_chair, is_press, seat_id) values (p_code, auth.uid(), c, p, s.id)
    on conflict (room, user_id) do update set is_chair = excluded.is_chair, is_press = excluded.is_press, seat_id = excluded.seat_id;
  return case when c then 'chair' when p then 'press' else 'member' end;
end $$;

create or replace function public.set_press_key(p_code text, p_key text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_chair(p_code) then raise exception '只有主席可以設定'; end if;
  if char_length(p_key) < 8 then raise exception '記者團密碼至少 8 字'; end if;
  update public.rooms set press_hash = encode(sha256(convert_to(p_code || ':' || p_key, 'UTF8')), 'hex') where code = p_code;
  update public.members set is_press = false where room = p_code and seat_id is null;
end $$;

create or replace function public.add_seat(p_code text, p_name text, p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_chair(p_code) then raise exception '只有主席可以管理帳號'; end if;
  insert into public.seats (room, name, kind, code)
    values (p_code, trim(p_name), p_kind, upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)));
  -- 一旦使用固定帳號，先前免代表碼加入的人要重新登入
  delete from public.members where room = p_code and not is_chair and not is_press and seat_id is null;
end $$;

create or replace function public.remove_seat(p_code text, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_chair(p_code) then raise exception '只有主席可以管理帳號'; end if;
  delete from public.seats where room = p_code and id = p_id;
end $$;

-- 代表碼只回給主席
create or replace function public.list_seats(p_code text) returns table (id uuid, name text, kind text, code text)
language sql security definer set search_path = '' stable as
$$ select s.id, s.name, s.kind, case when public.is_chair(p_code) then s.code end
   from public.seats s where s.room = p_code and public.is_member(p_code) order by s.kind, s.name $$;

create or replace function public.who_am_i(p_code text) returns jsonb
language sql security definer set search_path = '' stable as
$$ select jsonb_build_object('id', s.id, 'name', s.name) from public.members m
   join public.seats s on s.id = m.seat_id where m.room = p_code and m.user_id = auth.uid() $$;

-- 寫入前：蓋上席位與署名，發布時編號
create or replace function public.stamp_item() returns trigger
language plpgsql security definer set search_path = '' as $$
declare n int; who text;
begin
  if tg_op = 'INSERT' then
    new.seat := public.my_seat(new.room);
    if new.seat is not null and new.kind in ('note','speech','response') then
      select name into who from public.seats where id = new.seat;
      new.data := jsonb_set(new.data, '{from}', to_jsonb(who));
    end if;
  else
    new.seat := old.seat;
  end if;
  if new.kind = 'post' then
    if tg_op = 'UPDATE' and old.data ? 'no' then
      new.data := jsonb_set(new.data, '{no}', old.data->'no');
    else
      new.data := new.data - 'no';
      if new.data->>'status' = 'published' then
        update public.rooms set post_seq = post_seq + 1 where code = new.room returning post_seq into n;
        new.data := new.data || jsonb_build_object('no',
          'MPC-' || to_char(now() at time zone 'Asia/Taipei', 'MMDD') || '-' || lpad(n::text, 3, '0'));
      end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists stamp_item on public.items;
create trigger stamp_item before insert or update on public.items for each row execute function public.stamp_item();

drop policy if exists read_items on public.items;
drop policy if exists add_items on public.items;
drop policy if exists edit_items on public.items;
drop policy if exists delete_items on public.items;

create policy read_items on public.items for select to authenticated using (
  public.is_member(room) and (
    public.is_staff(room) or public.is_own(room, owner, seat)
    or kind in ('station','reply','agenda','crisis','event','announce','presscon','speech','info')
    or (kind = 'post' and coalesce(data->>'status', 'published') = 'published')
    or (kind = 'note' and data->>'to' = public.my_seat(room)::text)));

create policy add_items on public.items for insert to authenticated with check (
  public.is_member(room) and owner = auth.uid() and (
    public.is_chair(room)
    or (public.is_staff(room) and kind not in ('agenda','info'))
    or kind in ('station','reply','response')
    or (kind = 'post' and coalesce(data->>'status', '') in ('draft','submitted'))
    or (kind = 'note' and data->>'reply' is null)
    or (kind = 'speech' and coalesce(data->>'status', '') = 'pending')));

create policy edit_items on public.items for update to authenticated
  using (
    public.is_chair(room)
    or (public.is_staff(room) and kind not in ('agenda','info')
        and not (kind = 'post' and coalesce(data->>'status', '') = 'chair_review'))
    or (public.is_own(room, owner, seat) and kind = 'post'
        and coalesce(data->>'status', 'published') not in ('published','chair_review')))
  with check (
    public.is_chair(room)
    or (public.is_staff(room) and kind not in ('agenda','info'))
    or (public.is_own(room, owner, seat) and kind = 'post'
        and coalesce(data->>'status', '') in ('draft','submitted')));

create policy delete_items on public.items for delete to authenticated using (
  public.is_chair(room)
  or (public.is_staff(room) and kind not in ('agenda','info')
      and not (kind = 'post' and coalesce(data->>'status', '') = 'chair_review'))
  or (public.is_own(room, owner, seat) and (
        kind in ('station','reply')
        or (kind = 'post' and coalesce(data->>'status', 'published') not in ('published','chair_review'))
        or (kind = 'speech' and data->>'status' = 'pending'))));

revoke execute on function public.join_room(text, text), public.set_press_key(text, text), public.add_seat(text, text, text),
  public.remove_seat(text, uuid), public.list_seats(text), public.who_am_i(text) from public, anon;
grant execute on function public.join_room(text, text), public.set_press_key(text, text), public.add_seat(text, text, text),
  public.remove_seat(text, uuid), public.list_seats(text), public.who_am_i(text) to authenticated;
