insert into auth.users(id,email) values ('11111111-1111-1111-1111-111111111111','a@x.com'),('22222222-2222-2222-2222-222222222222','b@x.com');
select 'profiles auto-made', count(*) from public.profiles;
select 'entitlements auto-made', count(*) from public.entitlements;
-- user A
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into public.vaults(owner_id,slot,iv,ciphertext) values ('11111111-1111-1111-1111-111111111111','account','z1','abc');
insert into public.user_secrets(user_id,name,iv,ciphertext) values ('11111111-1111-1111-1111-111111111111','venmo','p1','xyz');
insert into public.suggestions(user_id,title,body) values ('11111111-1111-1111-1111-111111111111','Dark mode for charts','please');
select 'A sees own vault', count(*) from public.vaults;
-- user B
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select 'B sees A vault (want 0)', count(*) from public.vaults;
select 'B sees A secrets (want 0)', count(*) from public.user_secrets;
select 'B sees profiles (want 1 own)', count(*) from public.profiles;
select 'B sees ideas (want 3)', count(*) from public.suggestions;
insert into public.suggestion_votes select id,'22222222-2222-2222-2222-222222222222' from public.suggestions where title like 'Dark%';
select 'vote counted (want 1)', vote_count from public.suggestions where title like 'Dark%';
do $$ begin begin insert into public.vaults(owner_id,slot,iv,ciphertext) values ('11111111-1111-1111-1111-111111111111','x','z','y'); raise exception 'B wrote as A!'; exception when insufficient_privilege or check_violation then null; end; end $$;
do $$ begin begin update public.suggestions set vote_count = 999; raise exception 'vote_count editable!'; exception when insufficient_privilege then null; end; end $$;
do $$ begin begin update public.entitlements set tier='max'; raise exception 'entitlement editable!'; exception when insufficient_privilege then null; end; end $$;
do $$ begin begin perform * from public.app_secrets; raise exception 'app_secrets readable!'; exception when insufficient_privilege then null; end; end $$;
insert into public.app_logs(user_id,event,meta) values ('22222222-2222-2222-2222-222222222222','test','{"a":1}');
do $$ begin begin delete from public.app_logs; raise exception 'logs deletable!'; exception when insufficient_privilege then null; end; end $$;
-- anon
reset role; set role anon; reset request.jwt.claim.sub;
insert into public.app_logs(event) values ('anon.ok');
select 'anon reads ideas (want 3)', count(*) from public.suggestions;
do $$ begin if (select count(*) from public.vaults) > 0 then raise exception 'anon reads vaults'; end if; end $$;
do $$ begin begin insert into public.app_logs(user_id,event) values ('11111111-1111-1111-1111-111111111111','spoof'); raise exception 'anon spoofed user'; exception when insufficient_privilege or check_violation then null; end; end $$;
select 'ALL RLS CHECKS PASSED';
