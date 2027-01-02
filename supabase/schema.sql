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

-- v2.11: friendships start only from an accepted request
alter table profiles drop constraint if exists profiles_handle_key;
alter table profiles add column if not exists allow_email_requests boolean not null default false;
grant update(allow_email_requests) on profiles to authenticated;
create table if not exists pairing_codes(owner uuid primary key references profiles on delete cascade, code text unique not null, expires_at timestamptz not null);
create table if not exists friend_requests(id uuid primary key default gen_random_uuid(), requester_id uuid not null references profiles on delete cascade, recipient_id uuid not null references profiles on delete cascade, via text not null check(via in('code','invite_link','email')), status text not null default 'pending' check(status in('pending','accepted','declined','canceled')), created_at timestamptz not null default now(), check(requester_id<>recipient_id));
create unique index if not exists friend_requests_pair on friend_requests(least(requester_id,recipient_id),greatest(requester_id,recipient_id)) where status='pending';
create table if not exists friend_attempts(user_id uuid not null references profiles on delete cascade, at timestamptz not null default now());
alter table pairing_codes enable row level security; alter table friend_requests enable row level security; alter table friend_attempts enable row level security;
revoke all on pairing_codes, friend_requests, friend_attempts from anon, authenticated;
grant select on pairing_codes to authenticated; grant select, delete on friend_requests to authenticated;
drop policy if exists own on pairing_codes;
create policy own on pairing_codes for select using(owner=auth.uid());
drop policy if exists r on friend_requests;
create policy r on friend_requests for select using(recipient_id=auth.uid() or (requester_id=auth.uid() and via<>'email'));
drop policy if exists d on friend_requests;
create policy d on friend_requests for delete using(requester_id=auth.uid() and status='pending');
-- move old pending rows across, then close the direct insert path
insert into friend_requests(requester_id,recipient_id,via) select a,b,'code' from friendships where status='pending' on conflict do nothing;
delete from friendships where status='pending';
drop policy if exists i on friendships;
revoke insert on friendships from authenticated;
drop policy if exists r on profiles;
create policy r on profiles for select to authenticated using(id=auth.uid()
 or exists(select 1 from friendships f where (f.a=auth.uid() and f.b=profiles.id) or (f.b=auth.uid() and f.a=profiles.id))
 or exists(select 1 from friend_requests q where q.status='pending' and ((q.requester_id=auth.uid() and q.recipient_id=profiles.id) or (q.recipient_id=auth.uid() and q.requester_id=profiles.id)))
 or exists(select 1 from blocks x where x.blocker=auth.uid() and x.blocked=profiles.id));

create or replace function new_code() returns text language plpgsql security definer set search_path=public as $$
declare c text:=''; r bytea:=uuid_send(gen_random_uuid()); i int; begin
 foreach i in array array[0,1,2,3,4,5,10,11] loop c:=c||substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789',1+get_byte(r,i)%32,1); end loop;
 insert into pairing_codes values(auth.uid(),c,now()+interval '30 minutes') on conflict(owner) do update set code=excluded.code, expires_at=excluded.expires_at;
 return c; end $$;
-- one shared limit: 20 lookups or requests an hour
create or replace function mc_limited() returns boolean language plpgsql security definer set search_path=public as $$ begin
 delete from friend_attempts where user_id=auth.uid() and at<now()-interval '1 hour';
 if (select count(*) from friend_attempts where user_id=auth.uid())>=20 then return true; end if;
 insert into friend_attempts(user_id) values(auth.uid()); return false; end $$;
create or replace function mc_blocked(x uuid,y uuid) returns boolean language sql security definer set search_path=public as $$
 select exists(select 1 from blocks where (blocker=x and blocked=y) or (blocker=y and blocked=x)) $$;
create or replace function preview_code(c text) returns table(id uuid,handle text,name text,avatar_url text) language plpgsql security definer set search_path=public as $$
#variable_conflict use_column
begin
 if mc_limited() then return; end if;
 return query select p.id,p.handle,p.name,p.avatar_url from pairing_codes k join profiles p on p.id=k.owner where k.code=upper(c) and k.expires_at>now() and k.owner<>auth.uid() and not mc_blocked(k.owner,auth.uid()); end $$;
create or replace function request_friend(how text, value text) returns text language plpgsql security definer set search_path=public as $$
declare t uuid; done constant text:='If that code or address accepts requests, a pending request was sent.'; begin
 if mc_limited() then return 'Too many attempts. Try again in an hour.'; end if;
 if how='email' then select p.id into t from auth.users u join profiles p on p.id=u.id where lower(u.email)=lower(trim(value)) and p.allow_email_requests;
 else select owner into t from pairing_codes where code=upper(trim(value)) and expires_at>now(); end if;
 if t is null or t=auth.uid() or mc_blocked(t,auth.uid())
  or exists(select 1 from friendships where least(a,b)=least(t,auth.uid()) and greatest(a,b)=greatest(t,auth.uid()))
  or mc_cooldown(auth.uid(),t) is not null then return done; end if;
 insert into friend_requests(requester_id,recipient_id,via) values(auth.uid(),t,how) on conflict do nothing;
 return done; end $$;
create or replace function answer_request(req uuid, accept boolean) returns void language plpgsql security definer set search_path=public as $$
declare q friend_requests; begin
 update friend_requests set status=case when accept then 'accepted' else 'declined' end where id=req and recipient_id=auth.uid() and status='pending' returning * into q;
 if q.id is not null and accept and not mc_blocked(q.requester_id,q.recipient_id) then insert into friendships(a,b,status) values(q.requester_id,q.recipient_id,'accepted') on conflict do nothing; end if; end $$;
revoke execute on function new_code(), mc_limited(), mc_blocked(uuid,uuid), preview_code(text), request_friend(text,text), answer_request(uuid,boolean) from public, anon, authenticated;
grant execute on function new_code(), preview_code(text), request_friend(text,text), answer_request(uuid,boolean) to authenticated;

-- v2.12: cooldown runs from the decline, and an invite holder can see where they stand
alter table friend_requests add column if not exists responded_at timestamptz;
create or replace function mc_stamp() returns trigger language plpgsql as $$ begin if new.status<>old.status then new.responded_at:=now(); end if; return new; end $$;
create or replace trigger mc_stamp before update on friend_requests for each row execute function mc_stamp();
create or replace function mc_cooldown(x uuid,y uuid) returns timestamptz language sql security definer set search_path=public as $$
 select max(coalesce(responded_at,created_at))+interval '7 days' from friend_requests where requester_id=x and recipient_id=y and status='declined' and coalesce(responded_at,created_at)>now()-interval '7 days' $$;
create or replace function invite_info(c text) returns table(id uuid,handle text,name text,avatar_url text,state text,until timestamptz) language plpgsql security definer set search_path=public as $$
#variable_conflict use_column
declare t uuid; cool timestamptz; begin
 if mc_limited() then return; end if;
 select owner into t from pairing_codes where code=upper(trim(c)) and expires_at>now() and owner<>auth.uid() and not mc_blocked(owner,auth.uid());
 if t is null then return; end if;
 cool:=mc_cooldown(auth.uid(),t);
 return query select p.id,p.handle,p.name,p.avatar_url, case
  when exists(select 1 from friendships f where least(f.a,f.b)=least(t,auth.uid()) and greatest(f.a,f.b)=greatest(t,auth.uid())) then 'friends'
  when exists(select 1 from friend_requests q where q.status='pending' and q.requester_id=t and q.recipient_id=auth.uid()) then 'incoming'
  when exists(select 1 from friend_requests q where q.status='pending' and q.via<>'email' and q.requester_id=auth.uid() and q.recipient_id=t) then 'pending'
  when cool is not null then 'cooldown' else 'none' end, cool
 from profiles p where p.id=t; end $$;
revoke execute on function mc_cooldown(uuid,uuid), invite_info(text) from public, anon, authenticated;
grant execute on function invite_info(text) to authenticated;
-- people you asked stay visible while a decline is shown
drop policy if exists r2 on profiles;
create policy r2 on profiles for select to authenticated using(exists(select 1 from friend_requests q where q.status='declined' and q.requester_id=auth.uid() and q.recipient_id=profiles.id));

-- v2.13: display tag, code revoke, and 2FA enforced on table access
alter table profiles add column if not exists tag text check(tag ~ '^[A-Z0-9]{1,6}$');
grant update(tag) on profiles to authenticated;
create or replace function mc_tag() returns trigger language plpgsql as $$ begin
 if tg_op='UPDATE' then
  if new.handle<>old.handle and new.tag is not distinct from old.tag then new.tag:=null; end if;
 end if;
 new.tag:=upper(coalesce(new.tag,substr(replace(gen_random_uuid()::text,'-',''),1,6))); return new; end $$;
create or replace trigger mc_tag before insert or update on profiles for each row execute function mc_tag();
update profiles set tag=null where tag is null;
grant delete on pairing_codes to authenticated;
drop policy if exists revoke_own on pairing_codes;
create policy revoke_own on pairing_codes for delete using(owner=auth.uid());
create or replace function mc_aal_ok() returns boolean language sql stable security definer set search_path=public as $$
 select coalesce(auth.jwt()->>'aal','aal1')='aal2' or not exists(select 1 from auth.mfa_factors where user_id=auth.uid() and status='verified') $$;
do $$ declare t text; begin foreach t in array array['profiles','friendships','blocks','rides','circles','friend_requests','pairing_codes'] loop
 execute format('drop policy if exists mfa on %I',t);
 execute format('create policy mfa on %I as restrictive for all to authenticated using(mc_aal_ok()) with check(mc_aal_ok())',t);
end loop; end $$;

-- v2.14: tags are 4 to 6 characters
alter table profiles drop constraint if exists profiles_tag_check;
update profiles set tag=null where length(tag)<4;
alter table profiles add constraint profiles_tag_check check(tag ~ '^[A-Z0-9]{4,6}$');
