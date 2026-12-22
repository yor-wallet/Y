do $$ declare d text; begin
  select definition into d from public.function_backups where tag = '20.1.1.73-before' and name = 'hook_signup_guard' order by saved_at desc limit 1;
  execute d;
end $$;
select cron.schedule('sentinel-sweep', '*/10 * * * *', 'select public.sentinel_sweep()');
