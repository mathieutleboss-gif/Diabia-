insert into diabia_private.gateway_key values (true,sha256(convert_to('fixture-only','UTF8')));
set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","session_id":"00000000-0000-4000-8000-000000000001"}';
do $$begin
 begin
  perform diabia_sync_write(0,'{"fictif":true}');
  raise exception 'RPC sans passerelle';
 exception when insufficient_privilege then null;
 end;
end$$;
set request.headers='{"x-diabia-data-key":"fixture-only"}';
select diabia_sync_write(0,'{"fictif":true}');
select diabia_sync_test_write(0);
do $$ begin
 assert (select count(*)=1 from diabia_snapshots), 'Sauvegarde absente';
 assert (select count(*)=1 from diabia_sync_tests), 'Exemple absent';
 assert diabia_sync_write(0,'{}')->>'conflict'='true', 'Conflit ignoré';
end $$;

set request.headers='{}';
do $$begin
 assert not exists(select from diabia_snapshots), 'lecture directe avec JWT actif';
 update diabia_snapshots set payload='{}';
 assert not found, 'écriture directe avec JWT actif';
end$$;
set request.headers='{"x-diabia-data-key":"fixture-only"}';
set request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","session_id":"00000000-0000-4000-8000-000000000002"}';
do $$ begin
 assert not exists(select from diabia_snapshots), 'Sauvegarde visible entre comptes';
 assert not exists(select from diabia_sync_tests), 'Exemple visible entre comptes';
 update diabia_snapshots set payload='{}';
 assert not found, 'Écriture entre comptes';
 assert not has_table_privilege(current_user,'diabia_snapshots','TRUNCATE');
end $$;

reset role;
delete from auth.sessions where id='00000000-0000-4000-8000-000000000001';
set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","session_id":"00000000-0000-4000-8000-000000000001"}';
do $$ begin
 assert not diabia_session_active();
 assert not exists(select from diabia_snapshots), 'Lecture après révocation';
 assert not exists(select from diabia_sync_tests), 'Lecture après révocation';
end $$;
set role anon;
do $$ begin
 assert not has_table_privilege(current_user,'diabia_snapshots','SELECT');
 assert not has_function_privilege(current_user,'diabia_sync_write(bigint,jsonb,boolean)','EXECUTE');
end $$;

set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","session_id":"invalide"}';
do $$ begin
 assert not diabia_session_active(), 'Identifiant de session mal formé accepté';
end $$;
