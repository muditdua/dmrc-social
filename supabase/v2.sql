alter table profiles add column if not exists name text check(length(name)<=30);
alter table rides add column if not exists paused boolean not null default false;
alter table rides add column if not exists started_at timestamptz not null default now();
alter table rides add column if not exists last_station text check(length(last_station)<60);
revoke update on profiles from authenticated; grant update(name) on profiles to authenticated;
drop policy if exists u on profiles;
create policy u on profiles for update using(id=auth.uid()) with check(id=auth.uid());
drop policy if exists r on rides;
create policy r on rides for select using(not paused and auth.uid()=any(viewers) and expires_at>now() and ok(user_id,auth.uid()));
