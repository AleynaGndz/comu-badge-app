begin;
-- References, including inactive rewards and past events, protect the catalog.
-- FK row locks also protect the assignment/delete race across server instances.
create index events_badge_key_idx on public.events(badge_key);
create index rewards_required_badge_key_idx on public.rewards(required_badge_key);
alter table public.events add constraint events_badge_key_catalog_fkey
  foreign key(badge_key) references public.badge_catalog(badge_key) on delete no action;
alter table public.rewards add constraint rewards_required_badge_catalog_fkey
  foreign key(required_badge_key) references public.badge_catalog(badge_key) on delete no action;
grant update(tr_title,en_title,tr_desc,en_desc),delete on public.badge_catalog to service_role;

create function public.delete_catalog_badge(p_admin_id uuid,p_badge_key text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare badge public.badge_catalog;
begin
  if not exists(select 1 from public.users where id=p_admin_id and role='admin') then
    raise sqlstate 'PT403' using message='Admin access required';
  end if;
  select * into badge from public.badge_catalog where badge_key=p_badge_key for update;
  if not found then raise sqlstate 'PT404' using message='Badge not found'; end if;
  if exists(select 1 from public.events where badge_key=p_badge_key) or
     exists(select 1 from public.rewards where required_badge_key=p_badge_key) then
    raise sqlstate 'PT409' using message='Bu rozet bir etkinlik veya ödül şartında kullanıldığı için silinemez.';
  end if;
  delete from public.badge_catalog where badge_key=p_badge_key;
  return jsonb_build_object('badge_key',badge.badge_key);
exception when foreign_key_violation then
  raise sqlstate 'PT409' using message='Bu rozet bir etkinlik veya ödül şartında kullanıldığı için silinemez.';
end $$;
revoke all on function public.delete_catalog_badge(uuid,text) from public,anon,authenticated;
grant execute on function public.delete_catalog_badge(uuid,text) to service_role;
notify pgrst,'reload schema';
commit;
