-- Apply only AFTER the worker endpoint is deployed and authenticated smoke checks pass.
-- In Vercel, configure CRON_SECRET (random >=32 characters) and BACKGROUND_JOBS_ENABLED=true.
-- Store the SAME secret using the Supabase Vault dashboard with this exact name:
--   campus_background_cron_secret
-- Never commit the value, embed it in the URL, or prefix it with NEXT_PUBLIC_.
-- This schedule does not depend on the Vercel Cron plan.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
do $$ begin
  if not exists(select 1 from vault.decrypted_secrets where name='campus_background_cron_secret' and length(decrypted_secret)>=32) then
    raise exception 'Configure campus_background_cron_secret in Vault first';
  end if;
end $$;
select cron.schedule(
  'campus-background-worker',
  '* * * * *',
  $schedule$
    select net.http_post(
      url := 'https://comu-badge-app.vercel.app/api/internal/jobs',
      headers := jsonb_build_object(
        'Content-Type','application/json',
        'Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='campus_background_cron_secret')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 55000
    );
  $schedule$
);
-- Pause without deleting any pending work:
-- select cron.alter_job(job_id := (select jobid from cron.job where jobname='campus-background-worker'), active := false);
