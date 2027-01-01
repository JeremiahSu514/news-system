-- 第五版升級：主席團全員都能看邀請碼、換邀請碼、調整和移除成員，也都有總監的設定權限。
-- 先執行過 upgrade3.sql 和 crisis.sql，再整份貼上執行。可重複執行，不會動到任何資料。
-- 維持只有房主能做：刪除整個房間。房主的權限誰都改不了，也不能被移除。
-- 想退回只有房主能管理：依序重新執行 upgrade3.sql、crisis.sql。

do $$ begin
  if to_regprocedure('public.set_places(text,jsonb)') is null or to_regprocedure('public.cd_dir(text)') is null
    then raise exception '請先執行 upgrade3.sql 和 crisis.sql'; end if;
end $$;

-- 總監的設定權限：房主和主席團全員
create or replace function public.cd_dir(r text) returns boolean
language sql security definer set search_path = '' stable as
$$ select public.is_main(r) or public.is_chair(r) $$;

-- 三組邀請碼；p_renew 填團別就換一組新的，舊的立刻失效
create or replace function public.room_codes(p_code text, p_renew text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_chair(p_code) then raise exception '只有主席團可以看邀請碼'; end if;
  update public.rooms set
    chair_code = case when p_renew = 'chair' then public.make_code(code) else chair_code end,
    press_code = case when p_renew = 'press' then public.make_code(code) else press_code end,
    member_code = case when p_renew = 'member' then public.make_code(code) else member_code end
    where code = p_code and p_renew is not null;
  return (select jsonb_build_object('chair', chair_code, 'press', press_code, 'member', member_code) from public.rooms where code = p_code);
end $$;

create or replace function public.list_people(p_code text)
returns table (id uuid, name text, owner boolean, kind text, seat text)
language plpgsql security definer set search_path = '' stable as $$
#variable_conflict use_column
begin
  if not public.is_chair(p_code) then raise exception '只有主席團可以看成員名單'; end if;
  return query select m.user_id, m.name, coalesce(r.owner = m.user_id, false),
      case when m.is_chair then 'chair' when m.is_press then 'press' when m.seat_id is not null then 'member' end,
      s.name
    from public.members m join public.rooms r on r.code = m.room left join public.seats s on s.id = m.seat_id
    where m.room = p_code order by m.joined_at, m.user_id;
end $$;

-- 分配權限：p_list = [{id, kind, name}]，整批一起成功或失敗
create or replace function public.set_places(p_code text, p_list jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare e jsonb; n text; k text; boss uuid;
begin
  if not public.is_chair(p_code) then raise exception '只有主席團可以調整權限'; end if;
  select owner into boss from public.rooms where code = p_code for update;
  for e in select * from jsonb_array_elements(p_list) loop
    k := e->>'kind'; n := left(trim(e->>'name'), 40);
    if k is null or k not in ('chair','press','member') then raise exception '請選擇團別'; end if;
    if coalesce(n, '') = '' then raise exception '請填國家或姓名'; end if;
    if (e->>'id')::uuid = boss then raise exception '房主的權限不能改'; end if;
    if (e->>'id')::uuid = auth.uid() and k <> 'chair' then raise exception '不能改自己的職位，請其他主席改'; end if;
    update public.members set is_chair = k = 'chair', is_press = k = 'press', seat_id = public.seat_of(p_code, k, n)
      where room = p_code and user_id = (e->>'id')::uuid;
    if not found then raise exception '這個人已經不在房間裡'; end if;
    if k = 'member' then perform public.roster_add(p_code, n); end if;
  end loop;
  -- 打錯字留下的空席位順手清掉；發過東西的席位保留
  delete from public.seats x where x.room = p_code
    and not exists (select 1 from public.members m where m.seat_id = x.id)
    and not exists (select 1 from public.items i where i.room = p_code and i.seat = x.id);
end $$;

create or replace function public.drop_person(p_code text, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_chair(p_code) then raise exception '只有主席團可以移除成員'; end if;
  if exists (select 1 from public.rooms where code = p_code and owner = p_user) then raise exception '不能移除房主'; end if;
  if p_user = auth.uid() then raise exception '不能移除自己'; end if;
  delete from public.members where room = p_code and user_id = p_user;
end $$;

notify pgrst, 'reload schema';
select '完成：主席團全員可以管理成員和邀請碼' as 結果;
