-- 가입을 마친 회원. 로그인 계정은 Supabase의 auth.users에 있다
create table public.profiles (
  id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  birthday date not null,
  terms_version text not null,
  agreed_at timestamptz not null default now(),
  constraint birthday_from_14 check (birthday + interval '14 years' <= (now() at time zone 'Asia/Seoul')::date),
  constraint birthday_real check (birthday >= date '1900-01-01')
);

alter table public.profiles enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant insert (birthday, terms_version) on public.profiles to authenticated;

create policy "본인만 읽는다" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "본인만 가입한다" on public.profiles for insert to authenticated with check (id = (select auth.uid()));

-- 탈퇴. 로그인 계정을 지우면 profiles도 함께 지워진다
create function public.delete_me() returns void
language sql security definer set search_path = ''
as $$ delete from auth.users where id = (select auth.uid()) $$;

revoke execute on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;
