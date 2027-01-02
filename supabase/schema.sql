create table if not exists profiles(id uuid primary key references auth.users on delete cascade, handle text unique not null check(handle~'^[a-z0-9_]{3,20}$'));
create table if not exists friendships(a uuid not null default auth.uid() references profiles on delete cascade, b uuid not null references profiles on delete cascade, status text not null default 'pending' check(status in('pending','accepted')), created_at timestamptz not null default now(), primary key(a,b), check(a<>b));
create unique index if not exists friendships_least_greatest_idx on friendships(least(a,b),greatest(a,b));
create table if not exists blocks(blocker uuid default auth.uid() references profiles on delete cascade, blocked uuid references profiles on delete cascade, primary key(blocker,blocked));
create table if not exists rides(user_id uuid primary key default auth.uid() references profiles on delete cascade, origin text not null check(length(origin)<60), dest text not null check(length(dest)<60), note text check(length(note)<80), viewers uuid[] not null check(cardinality(viewers)<=10), expires_at timestamptz not null check(expires_at<=now()+interval '241 minutes'), updated_at timestamptz not null default now());
create or replace function ok(x uuid,y uuid) returns boolean language sql security definer set search_path=public as $$
 select auth.uid() in(x,y) and exists(select 1 from friendships where status='accepted' and least(a,b)=least(x,y) and greatest(a,b)=greatest(x,y))
 and not exists(select 1 from blocks where (blocker=x and blocked=y) or (blocker=y and blocked=x)) $$;
create or replace function guard() returns trigger language plpgsql security definer set search_path=public as $$ begin
 if exists(select 1 from blocks where (blocker=new.a and blocked=new.b) or (blocker=new.b and blocked=new.a)) or (select count(*) from friendships where a=new.a and created_at>now()-interval '1 hour')>=20 then raise exception 'Request not allowed'; end if; return new; end $$;
create or replace trigger guard before insert on friendships for each row execute function guard();
alter table profiles enable row level security; alter table friendships enable row level security;
alter table blocks enable row level security; alter table rides enable row level security;
drop policy if exists r on profiles;
create policy r on profiles for select to authenticated using(true);
drop policy if exists i on profiles;
create policy i on profiles for insert to authenticated with check(id=auth.uid());
drop policy if exists r on friendships;
create policy r on friendships for select using(auth.uid() in(a,b));
drop policy if exists i on friendships;
create policy i on friendships for insert with check(a=auth.uid() and status='pending');
drop policy if exists u on friendships;
create policy u on friendships for update using(b=auth.uid()) with check(b=auth.uid());
drop policy if exists d on friendships;
create policy d on friendships for delete using(auth.uid() in(a,b));
revoke update on friendships from authenticated; grant update(status) on friendships to authenticated;
drop policy if exists m on blocks;
create policy m on blocks for all using(blocker=auth.uid()) with check(blocker=auth.uid());
drop policy if exists m on rides;
create policy m on rides for all using(user_id=auth.uid()) with check(user_id=auth.uid());
drop policy if exists r on rides;
create policy r on rides for select using(auth.uid()=any(viewers) and expires_at>now() and ok(user_id,auth.uid()));
do $$ begin alter publication supabase_realtime add table rides; exception when duplicate_object then null; end $$;
alter table profiles add column if not exists name text check(length(name)<=30);
alter table rides add column if not exists paused boolean not null default false;
alter table rides add column if not exists started_at timestamptz not null default now();
alter table rides add column if not exists last_station text check(length(last_station)<60);
revoke update on profiles from authenticated; grant update(name) on profiles to authenticated;
drop policy if exists u on profiles;
create policy u on profiles for update using(id=auth.uid()) with check(id=auth.uid());
drop policy if exists r on rides;
create policy r on rides for select using(not paused and auth.uid()=any(viewers) and expires_at>now() and ok(user_id,auth.uid()));
create or replace function delete_account() returns void language sql security definer set search_path=public as $$ delete from auth.users where id=auth.uid() $$;
revoke execute on function delete_account() from public, anon;
grant execute on function delete_account() to authenticated;

-- v2.2: circles, avatars, handle editing
create table if not exists circles(id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references profiles on delete cascade, name text not null check(length(name) between 1 and 30), members uuid[] not null default '{}' check(cardinality(members)<=10));
alter table circles enable row level security;
drop policy if exists m on circles;
create policy m on circles for all using(owner=auth.uid()) with check(owner=auth.uid());
alter table profiles add column if not exists avatar_url text check(avatar_url is null or avatar_url ~ ('^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/avatars/'||id::text||'/'));
grant update(name,handle,avatar_url) on profiles to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('avatars','avatars',true,102400,array['image/webp','image/jpeg','image/png']) on conflict(id) do nothing;
drop policy if exists mc_avatars on storage.objects;
create policy mc_avatars on storage.objects for all to authenticated using(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text) with check(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);

-- v2.6: the sharer's route settings, so everyone computes the same path
alter table rides add column if not exists route_prefs jsonb check(pg_column_size(route_prefs) < 8000);

-- v2.7: table privileges. Row access is still limited by the RLS policies above.
grant select, insert, update, delete on table circles to authenticated;
grant select, insert, delete on table friendships to authenticated;
grant select, insert, delete on table blocks to authenticated;
grant select, insert, update, delete on table rides to authenticated;
grant select, insert on table profiles to authenticated;
grant update(status) on friendships to authenticated;
grant update(name,handle,avatar_url) on profiles to authenticated;

-- v2.10: accent colour for the monogram shown when there is no photo
alter table profiles add column if not exists avatar_color text check(avatar_color ~ '^#[0-9a-fA-F]{6}$');
grant update(avatar_color) on profiles to authenticated;
