-- 第二版升級：記者團審稿、危機、局勢紀錄。
-- 先執行過 schema.sql，再整份貼上執行。可重複執行。

alter table public.rooms add column if not exists press_hash text;
alter table public.members add column if not exists is_press boolean not null default false;
alter table public.items drop constraint if exists items_kind_check;
alter table public.items add constraint items_kind_check
  check (kind in ('station','post','reply','agenda','crisis','secret','response','event'));

create or replace function public.is_staff(r text) returns boolean
language sql security definer set search_path = '' stable as
$$ select exists(select 1 from public.members where room = r and user_id = auth.uid() and (is_chair or is_press)) $$;

-- 回傳身分：chair / press / member
drop function if exists public.join_room(text, text);
create function public.join_room(p_code text, p_key text) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.rooms; h text; c boolean; p boolean;
begin
  if auth.uid() is null then raise exception '尚未登入'; end if;
  h := encode(sha256(convert_to(p_code || ':' || p_key, 'UTF8')), 'hex');
  select * into r from public.rooms where code = p_code;
  if not found then
    if char_length(p_key) < 8 then raise exception '房間不存在；要建立請輸入至少 8 字的主席密碼'; end if;
    insert into public.rooms (code, key_hash) values (p_code, h) returning * into r;
  end if;
  c := r.key_hash = h;
  p := not c and coalesce(r.press_hash = h, false);
  if p_key <> '' and not c and not p then raise exception '密碼錯誤'; end if;
  insert into public.members (room, user_id, is_chair, is_press) values (p_code, auth.uid(), c, p)
    on conflict (room, user_id) do update set is_chair = excluded.is_chair, is_press = excluded.is_press;
  return case when c then 'chair' when p then 'press' else 'member' end;
end $$;

-- 主席設定記者團密碼；更換後舊的記者團身分一併取消
create or replace function public.set_press_key(p_code text, p_key text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_chair(p_code) then raise exception '只有主席可以設定'; end if;
  if char_length(p_key) < 8 then raise exception '記者團密碼至少 8 字'; end if;
  update public.rooms set press_hash = encode(sha256(convert_to(p_code || ':' || p_key, 'UTF8')), 'hex') where code = p_code;
  update public.members set is_press = false where room = p_code;
end $$;

-- 逾時的危機升一級；任何成員的網頁定時呼叫，時間由資料庫判斷
create or replace function public.tick(p_room text) returns void
language plpgsql security definer set search_path = '' as $$
declare c record; lv int;
begin
  if not public.is_member(p_room) then return; end if;
  for c in select id, data from public.items
           where room = p_room and kind = 'crisis' and data->>'status' = 'active'
             and (data->>'deadline')::timestamptz < now()
           for update skip locked
  loop
    lv := least((c.data->>'level')::int + 1, 5);
    update public.items set data = c.data || jsonb_build_object(
        'level', lv,
        'status', case when lv >= 5 then 'exploded' else 'active' end,
        'deadline', to_char((now() + make_interval(mins => (c.data->>'minutes')::int)) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
      where id = c.id;
    insert into public.items (room, kind, data) values (p_room, 'event', jsonb_build_object(
      'title', case when lv >= 5 then '全面爆發：' else '局勢惡化：' end || (c.data->>'title'),
      'text', '未在時限內解決，危機升至 ' || lv || ' 級。',
      'crisisId', c.id));
  end loop;
end $$;

drop policy if exists read_items on public.items;
drop policy if exists add_items on public.items;
drop policy if exists edit_items on public.items;
drop policy if exists delete_items on public.items;

create policy read_items on public.items for select to authenticated using (
  public.is_member(room) and (
    public.is_staff(room) or owner = auth.uid()
    or kind in ('station','reply','agenda','crisis','event')
    or (kind = 'post' and coalesce(data->>'status', 'published') = 'published')));

create policy add_items on public.items for insert to authenticated with check (
  public.is_member(room) and owner = auth.uid() and (
    public.is_chair(room)
    or (public.is_staff(room) and kind <> 'agenda')
    or kind in ('station','reply','response')
    or (kind = 'post' and coalesce(data->>'status', '') in ('draft','submitted'))));

create policy edit_items on public.items for update to authenticated
  using (
    public.is_chair(room) or (public.is_staff(room) and kind <> 'agenda')
    or (public.is_member(room) and owner = auth.uid() and kind = 'post'
        and coalesce(data->>'status', 'published') <> 'published'))
  with check (
    public.is_chair(room) or (public.is_staff(room) and kind <> 'agenda')
    or (public.is_member(room) and owner = auth.uid() and kind = 'post'
        and coalesce(data->>'status', '') in ('draft','submitted')));

create policy delete_items on public.items for delete to authenticated using (
  public.is_chair(room) or (public.is_staff(room) and kind <> 'agenda')
  or (public.is_member(room) and owner = auth.uid()
      and (kind in ('station','reply') or (kind = 'post' and coalesce(data->>'status', 'published') <> 'published'))));

revoke execute on function public.join_room(text, text), public.set_press_key(text, text), public.tick(text) from public, anon;
grant execute on function public.join_room(text, text), public.set_press_key(text, text), public.tick(text) to authenticated;
