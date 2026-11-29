begin;
create table public.background_work (
  id uuid primary key default gen_random_uuid(),
  kind text not null check(kind in ('mint','deposit','payout')),
  mint_job_id uuid unique references public.badge_mint_jobs(id) on delete cascade,
  deposit_id uuid unique references public.event_deposits(id) on delete cascade,
  payout_id uuid unique references public.sol_payouts(id) on delete cascade,
  status text not null default 'queued' check(status in ('queued','running','done','needs_review')),
  attempts integer not null default 0 check(attempts>=0),
  next_run_at timestamptz not null default now(),
  lease_token uuid, lease_until timestamptz,
  last_code text check(last_code in ('pending','transient_error','manual_review','confirmed')),
  last_attempt_at timestamptz, completed_at timestamptz,
  created_at timestamptz not null default now(),
  check ((kind='mint' and mint_job_id is not null and deposit_id is null and payout_id is null)
      or (kind='deposit' and deposit_id is not null and mint_job_id is null and payout_id is null)
      or (kind='payout' and payout_id is not null and mint_job_id is null and deposit_id is null)),
  check ((status='running' and lease_token is not null and lease_until is not null)
      or (status<>'running' and lease_token is null and lease_until is null))
);
create index background_work_due_idx on public.background_work(next_run_at,id) where status='queued';
create index background_work_expired_idx on public.background_work(lease_until,id) where status='running';
alter table public.background_work enable row level security;
revoke all on public.background_work from public,anon,authenticated;
grant select,insert,update,delete on public.background_work to service_role;

-- A source transition and its scheduling update commit in the same transaction.
create function public.schedule_background_source()
returns trigger language plpgsql security invoker set search_path='' as $$
declare work_id uuid; source_kind text;
begin
  source_kind := case tg_table_name when 'badge_mint_jobs' then 'mint' when 'event_deposits' then 'deposit' else 'payout' end;
  if source_kind='deposit' and new.state='pending' then return new; end if;
  if source_kind='mint' then
    insert into public.background_work(kind,mint_job_id) values(source_kind,new.id)
      on conflict(mint_job_id) do nothing;
    select id into work_id from public.background_work where mint_job_id=new.id;
  elsif source_kind='deposit' then
    insert into public.background_work(kind,deposit_id) values(source_kind,new.id)
      on conflict(deposit_id) do nothing;
    select id into work_id from public.background_work where deposit_id=new.id;
  else
    insert into public.background_work(kind,payout_id) values(source_kind,new.id)
      on conflict(payout_id) do nothing;
    select id into work_id from public.background_work where payout_id=new.id;
  end if;
  if new.state in ('confirmed','failed','review_required') then
    update public.background_work set
      status=case when new.state='confirmed' then 'done' else 'needs_review' end,
      last_code=case when new.state='confirmed' then 'confirmed' else 'manual_review' end,
      completed_at=case when new.state='confirmed' then now() else null end,
      lease_token=null,lease_until=null where id=work_id;
  elsif tg_op='UPDATE' then
    if old.state in ('failed','review_required') and new.state='pending' then
      update public.background_work set status='queued',next_run_at=now(),attempts=0,
        lease_token=null,lease_until=null,last_code=null,completed_at=null where id=work_id;
    end if;
  end if;
  return new;
end $$;
create trigger background_mint_source after insert or update of state on public.badge_mint_jobs
  for each row execute function public.schedule_background_source();
create trigger background_deposit_source after insert or update of state on public.event_deposits
  for each row execute function public.schedule_background_source();
create trigger background_payout_source after insert or update of state on public.sol_payouts
  for each row execute function public.schedule_background_source();

-- Close the crash gap between verified attendance and HTTP-side mint enqueueing.
-- The existing record_attendance transaction also queues any full deposit refund.
create function public.queue_attendance_mint()
returns trigger language plpgsql security invoker set search_path='' as $$
declare event_title text; uri text; owner_wallet text;
begin
  select e.title,b.metadata_uri into event_title,uri from public.events e
    join public.badge_catalog b on b.badge_key=e.badge_key where e.id=new.event_id;
  if uri is null or new.mint_status<>'pending' or new.nft_asset_id is not null or new.tx_signature is not null then return new; end if;
  select wallet_address into owner_wallet from public.users where id=new.user_id and role='student';
  if owner_wallet is null then return new; end if;
  insert into public.badge_mint_jobs(attendance_id,wallet_address,title,metadata_uri)
    values(new.id,owner_wallet,event_title,uri) on conflict(attendance_id) do nothing;
  return new;
end $$;
create trigger attendance_mint_outbox after insert on public.attendance
  for each row execute function public.queue_attendance_mint();

-- Only known durable jobs are backfilled; never mint arbitrary legacy attendance.
insert into public.background_work(kind,mint_job_id,status,last_code,completed_at)
 select 'mint',id,case when state='confirmed' then 'done' when state in('failed','review_required') then 'needs_review' else 'queued' end,
 case when state='confirmed' then 'confirmed' when state in('failed','review_required') then 'manual_review' else null end,
 case when state='confirmed' then now() else null end from public.badge_mint_jobs;
insert into public.background_work(kind,deposit_id,status,last_code,completed_at)
 select 'deposit',id,case when state='confirmed' then 'done' when state in('failed','review_required') then 'needs_review' else 'queued' end,
 case when state='confirmed' then 'confirmed' when state in('failed','review_required') then 'manual_review' else null end,
 case when state='confirmed' then now() else null end from public.event_deposits where state<>'pending';
insert into public.background_work(kind,payout_id,status,last_code,completed_at)
 select 'payout',id,case when state='confirmed' then 'done' when state in('failed','review_required') then 'needs_review' else 'queued' end,
 case when state='confirmed' then 'confirmed' when state in('failed','review_required') then 'manual_review' else null end,
 case when state='confirmed' then now() else null end from public.sol_payouts;

create function public.claim_background_work(p_limit integer default 1)
returns setof public.background_work language plpgsql security invoker set search_path='' as $$
begin
  if p_limit is null or p_limit<1 or p_limit>10 then raise sqlstate 'PT400' using message='Invalid batch limit'; end if;
  return query
    with candidates as (
      select id from public.background_work
      where (status='queued' and next_run_at<=now()) or (status='running' and lease_until<now())
      order by next_run_at,id limit p_limit for update skip locked
    )
    update public.background_work w set status='running',lease_token=gen_random_uuid(),
      lease_until=now()+interval '2 minutes',attempts=w.attempts+1,last_attempt_at=now()
    from candidates c where w.id=c.id returning w.*;
end $$;
create function public.finish_background_work(p_id uuid,p_token uuid,p_status text,p_delay_seconds integer,p_code text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare changed integer;
begin
  if p_status is null or p_status not in('queued','done','needs_review')
    or p_code is null or p_code not in('pending','transient_error','manual_review','confirmed')
    or p_delay_seconds is null or p_delay_seconds<5 or p_delay_seconds>3600 then
    raise sqlstate 'PT400' using message='Invalid work result';
  end if;
  update public.background_work set status=p_status,next_run_at=now()+make_interval(secs=>p_delay_seconds),
    last_code=p_code,lease_token=null,lease_until=null,
    completed_at=case when p_status='done' then now() else null end
    where id=p_id and status='running' and lease_token=p_token;
  get diagnostics changed=row_count;
  return changed=1;
end $$;
revoke all on function public.schedule_background_source() from public,anon,authenticated;
revoke all on function public.queue_attendance_mint() from public,anon,authenticated;
revoke all on function public.claim_background_work(integer) from public,anon,authenticated;
revoke all on function public.finish_background_work(uuid,uuid,text,integer,text) from public,anon,authenticated;
grant execute on function public.schedule_background_source(),public.queue_attendance_mint(),
  public.claim_background_work(integer),public.finish_background_work(uuid,uuid,text,integer,text) to service_role;
commit;
