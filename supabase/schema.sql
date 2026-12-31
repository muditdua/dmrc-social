create table profiles(id uuid primary key references auth.users on delete cascade, handle text unique not null check(handle~'^[a-z0-9_]{3,20}$'));
create table friendships(a uuid not null default auth.uid() references profiles on delete cascade, b uuid not null references profiles on delete cascade, status text not null default 'pending' check(status in('pending','accepted')), created_at timestamptz not null default now(), primary key(a,b), check(a<>b));
create unique index on friendships(least(a,b),greatest(a,b));
create table blocks(blocker uuid default auth.uid() references profiles on delete cascade, blocked uuid references profiles on delete cascade, primary key(blocker,blocked));
create table rides(user_id uuid primary key default auth.uid() references profiles on delete cascade, origin text not null check(length(origin)<60), dest text not null check(length(dest)<60), note text check(length(note)<80), viewers uuid[] not null check(cardinality(viewers)<=10), expires_at timestamptz not null check(expires_at<=now()+interval '241 minutes'), updated_at timestamptz not null default now());
create function ok(x uuid,y uuid) returns boolean language sql security definer set search_path=public as $$
 select auth.uid() in(x,y) and exists(select 1 from friendships where status='accepted' and least(a,b)=least(x,y) and greatest(a,b)=greatest(x,y))
 and not exists(select 1 from blocks where (blocker=x and blocked=y) or (blocker=y and blocked=x)) $$;
create function guard() returns trigger language plpgsql security definer set search_path=public as $$ begin
 if exists(select 1 from blocks where (blocker=new.a and blocked=new.b) or (blocker=new.b and blocked=new.a)) or (select count(*) from friendships where a=new.a and created_at>now()-interval '1 hour')>=20 then raise exception 'Request not allowed'; end if; return new; end $$;
create trigger guard before insert on friendships for each row execute function guard();
alter table profiles enable row level security; alter table friendships enable row level security;
alter table blocks enable row level security; alter table rides enable row level security;
create policy r on profiles for select to authenticated using(true);
create policy i on profiles for insert to authenticated with check(id=auth.uid());
create policy r on friendships for select using(auth.uid() in(a,b));
create policy i on friendships for insert with check(a=auth.uid() and status='pending');
create policy u on friendships for update using(b=auth.uid()) with check(b=auth.uid());
create policy d on friendships for delete using(auth.uid() in(a,b));
revoke update on friendships from authenticated; grant update(status) on friendships to authenticated;
create policy m on blocks for all using(blocker=auth.uid()) with check(blocker=auth.uid());
create policy m on rides for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy r on rides for select using(auth.uid()=any(viewers) and expires_at>now() and ok(user_id,auth.uid()));
alter publication supabase_realtime add table rides;
