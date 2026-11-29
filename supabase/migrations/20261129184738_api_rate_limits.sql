begin;
create table public.api_rate_limits (
  scope text not null,
  subject_hash text not null check (subject_hash ~ '^[a-f0-9]{64}$'),
  window_started_at timestamptz not null,
  hits integer not null check(hits > 0),
  primary key(scope,subject_hash)
);
create index api_rate_limits_expiry on public.api_rate_limits(window_started_at);
alter table public.api_rate_limits enable row level security;
revoke all on public.api_rate_limits from public,anon,authenticated;
grant select,insert,update,delete on public.api_rate_limits to service_role;

-- Policies live on the server, never in caller-supplied limit/window arguments.
create function public.consume_api_rate_limit(p_scope text,p_subject_hash text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  capacity integer;
  stamp timestamptz := clock_timestamp();
  counter public.api_rate_limits;
  retry_seconds integer;
begin
  capacity := case p_scope
    when 'login_verify' then 15
    when 'coupon_create' then 10
    when 'coupon_redeem' then 30
    when 'student_transaction' then 60
    else null end;
  if capacity is null or p_subject_hash is null or p_subject_hash !~ '^[a-f0-9]{64}$' then
    raise sqlstate 'PT400' using message='Invalid rate-limit policy';
  end if;
  -- Bounded expiry cleanup; never touches active counters. Locks are skipped
  -- so independent users do not wait on another request's cleanup batch.
  if pg_try_advisory_xact_lock(75264102) then
  delete from public.api_rate_limits where (scope,subject_hash) in (
    select scope,subject_hash from public.api_rate_limits
    where window_started_at < stamp-interval '1 day'
    order by window_started_at limit 32 for update skip locked
  );
  end if;
  insert into public.api_rate_limits as limits(scope,subject_hash,window_started_at,hits)
    values(p_scope,p_subject_hash,stamp,1)
  on conflict(scope,subject_hash) do update set
    window_started_at=case when limits.window_started_at <= stamp-interval '60 seconds' then stamp else limits.window_started_at end,
    hits=case when limits.window_started_at <= stamp-interval '60 seconds' then 1 else least(limits.hits+1,capacity+1) end
  returning * into counter;
  retry_seconds := greatest(1,ceil(extract(epoch from counter.window_started_at+interval '60 seconds'-clock_timestamp()))::integer);
  return jsonb_build_object('allowed',counter.hits<=capacity,'retry_after',case when counter.hits<=capacity then 0 else retry_seconds end);
end $$;
revoke all on function public.consume_api_rate_limit(text,text) from public,anon,authenticated;
grant execute on function public.consume_api_rate_limit(text,text) to service_role;
commit;
