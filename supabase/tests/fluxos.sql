-- Testes dos fluxos principais e das regras de acesso. Rode com: supabase/tests/rodar.sh
\set ON_ERROR_STOP 1
\set QUIET 1
create or replace function pg_temp.como(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p::text, ''), false);
  if p is null then execute 'set role anon'; else execute 'set role authenticated'; end if;
end $$;
create or replace function pg_temp.espera_erro(p_sql text, p_trecho text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then
    if position(p_trecho in sqlerrm) = 0 then raise exception 'erro inesperado: % (esperava "%")', sqlerrm, p_trecho; end if;
    raise notice 'ok (bloqueado): %', sqlerrm; return;
  end;
  raise exception 'deveria falhar: %', p_sql;
end $$;

insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','admin@x','{"papel":"admin","nome":"Dono"}'),
 ('00000000-0000-0000-0000-0000000000e1','e1@x','{"papel":"empresa","nome":"Agro Cerrado"}'),
 ('00000000-0000-0000-0000-0000000000e2','e2@x','{"papel":"empresa","nome":"Outra Empresa"}'),
 ('00000000-0000-0000-0000-0000000000d1','d1@x','{"papel":"motorista","nome":"Carlos"}'),
 ('00000000-0000-0000-0000-0000000000d2','d2@x','{"papel":"motorista","nome":"Juliana"}');

-- metadado "admin" nunca vira admin
select assert_papel from (select papel = 'motorista' as assert_papel from profiles where nome = 'Dono') s \gset
\if :assert_papel \else \echo 'FALHA: papel admin via cadastro' \q \endif
update profiles set papel = 'admin' where nome = 'Dono';
update dados_privados set telefone = '(19) 99999-0001' where id = '00000000-0000-0000-0000-0000000000d1';
update dados_privados set telefone = '(64) 98888-0001' where id = '00000000-0000-0000-0000-0000000000e1';
update profiles set cadastro_completo = true, veiculo = 'Truck' where papel = 'motorista';

-- motorista novo ganha 30 dias de Pro
select plano_vigente('00000000-0000-0000-0000-0000000000d1') = 'm_pro' as ok \gset
\if :ok \echo 'ok: teste Pro de 30 dias' \else \echo FALHA trial \q \endif

-- empresa não muda o próprio papel/status
select pg_temp.como('00000000-0000-0000-0000-0000000000e1');
select pg_temp.espera_erro($$update profiles set status = 'ativo' where id = auth.uid()$$, 'permission denied');
select pg_temp.espera_erro($$update profiles set papel = 'admin' where id = auth.uid()$$, 'permission denied');
select pg_temp.espera_erro($$insert into cargas (empresa_id) values (auth.uid())$$, 'permission denied');

-- piso ANTT: Truck (3 eixos) 640 km = 640*5.2177+541.86 = 3881.19
select pg_temp.espera_erro($$select publicar_carga('Blumenau','SC','São Paulo','SP',640,8,'Tecidos','Truck','Baú',3000,current_date,null,'',false)$$, 'piso mínimo');
select registrar_tentativa_abaixo_piso('Truck',640,3000);
select publicar_carga('Blumenau','SC','São Paulo','SP',640,8,'Tecidos','Truck','Baú',4300,current_date,null,'',false) as carga1 \gset
\echo ok: carga publicada :carga1

-- motorista não publica; não vê telefone da empresa antes de ser escolhido
select pg_temp.como('00000000-0000-0000-0000-0000000000d1');
select pg_temp.espera_erro($$select publicar_carga('Campinas','SP','Jundiaí','SP',100,1,'Caixas','VUC','Baú',9999,current_date,null,'',false)$$, 'Apenas empresas');
select count(*) = 0 as ok from dados_privados where id = '00000000-0000-0000-0000-0000000000e1' \gset
\if :ok \echo 'ok: telefone da empresa oculto' \else \echo FALHA contato \q \endif
select count(*) = 1 as ok from cargas \gset
\if :ok \echo 'ok: motorista vê carga aberta' \else \echo FALHA ver carga \q \endif
select candidatar(:'carga1');
select candidatar(:'carga1'); -- idempotente

-- empresa vê interessado sem telefone, escolhe, telefone aparece
select pg_temp.como('00000000-0000-0000-0000-0000000000e1');
select candidatura_id as cand, telefone is null as sem_tel from interessados(:'carga1') \gset
\if :sem_tel \echo 'ok: telefone do motorista oculto antes da escolha' \else \echo FALHA \q \endif
select pg_temp.como('00000000-0000-0000-0000-0000000000e2');
select count(*) = 0 as ok from interessados(:'carga1') \gset
\if :ok \echo 'ok: outra empresa não vê interessados' \else \echo FALHA \q \endif
select count(*) = 0 as ok from candidaturas \gset
\if :ok \echo 'ok: outra empresa não vê candidaturas' \else \echo FALHA \q \endif
select pg_temp.espera_erro(format('select escolher_motorista(%L)', :'cand'), 'não encontrada');
select pg_temp.como('00000000-0000-0000-0000-0000000000e1');
select escolher_motorista(:'cand');
select telefone from interessados(:'carga1') \gset
\echo ok: telefone liberado para empresa :telefone
select pg_temp.como('00000000-0000-0000-0000-0000000000d1');
select telefone from contato_empresa(:'carga1') \gset
\echo ok: telefone da empresa liberado :telefone
select pg_temp.como('00000000-0000-0000-0000-0000000000d2');
select count(*) = 0 as ok from cargas \gset
\if :ok \echo 'ok: carga contratada some para outros motoristas' \else \echo FALHA \q \endif
select count(*) = 0 as ok from contato_empresa(:'carga1') \gset
\if :ok \echo 'ok: outro motorista sem contato' \else \echo FALHA \q \endif

-- fase de cobrança: motorista grátis não se candidata, mas aceita convite
reset role;
update config set fase = 'cobranca' where id;
delete from assinaturas where usuario_id = '00000000-0000-0000-0000-0000000000d2';
select pg_temp.como('00000000-0000-0000-0000-0000000000e1');
select publicar_carga('Rio Verde','GO','Santos','SP',880,32,'Soja','Bitrem','Graneleiro',9800,current_date,null,'',true) as carga2 \gset
select pg_temp.como('00000000-0000-0000-0000-0000000000d2');
select pg_temp.espera_erro(format('select candidatar(%L)', :'carga2'), 'assine o Motorista Pro');
select pg_temp.como('00000000-0000-0000-0000-0000000000e1');
select convidar(:'carga2', '00000000-0000-0000-0000-0000000000d2');
select pg_temp.como('00000000-0000-0000-0000-0000000000d2');
select responder_convite(:'carga2', true);
\echo ok: motorista grátis aceitou convite

-- empresa grátis: limite de 3 por mês
reset role;
update assinaturas set plano = 'e_gratis', valido_ate = null where usuario_id = '00000000-0000-0000-0000-0000000000e1';
select pg_temp.como('00000000-0000-0000-0000-0000000000e1');
select pg_temp.espera_erro($$select publicar_carga('Campinas','SP','Jundiaí','SP',100,1,'Caixas','VUC','Baú',2000,current_date,null,'',true)$$, 'destaques');
select publicar_carga('Campinas','SP','Jundiaí','SP',100,1,'Caixas','VUC','Baú',2000,current_date,null,'',false);
select pg_temp.espera_erro($$select publicar_carga('Campinas','SP','Jundiaí','SP',100,1,'Caixas','VUC','Baú',2000,current_date,null,'',false)$$, 'limite de 3');

-- admin
select pg_temp.espera_erro($$select admin_metricas()$$, 'Acesso negado');
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select admin_definir_plano('00000000-0000-0000-0000-0000000000e1', 'e_pro', 30);
select admin_status_usuario('00000000-0000-0000-0000-0000000000e2', 'bloqueado');
select (admin_metricas()->'totais'->>'bloqueadas_mes')::int = 1 as ok \gset
\if :ok \echo 'ok: tentativa abaixo do piso contada' \else \echo FALHA bloqueio \q \endif
select admin_metricas()->'totais' as totais;
select count(*) as usuarios from admin_usuarios('motorista');
select pg_temp.como('00000000-0000-0000-0000-0000000000e2');
select pg_temp.espera_erro($$select publicar_carga('Campinas','SP','Jundiaí','SP',100,1,'Caixas','VUC','Baú',2000,current_date,null,'',false)$$, 'aprovado');
select pg_temp.como(null);
select count(*) = 0 as ok from cargas \gset
\if :ok \echo 'ok: visitante não vê cargas' \else \echo FALHA \q \endif
select calcular_piso('Truck', 640) as piso_visitante;
\echo TODOS OS TESTES PASSARAM
