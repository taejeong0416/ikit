-- 로그인만 하고 하루 안에 가입을 마치지 않은 계정을 매일 새벽 4시(한국 시각)에 지운다
create extension if not exists pg_cron;

create function public.drop_unjoined() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users u
  where u.created_at < now() - interval '1 day'
    and not exists (select 1 from public.profiles p where p.id = u.id);
$$;
revoke execute on function public.drop_unjoined() from public, anon, authenticated;

select cron.schedule('drop-unjoined', '0 19 * * *', 'select public.drop_unjoined()');
