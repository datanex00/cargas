-- Cargas Rápidas · fase 1 (plataforma de anúncios)
-- Empresas publicam cargas, motoristas se candidatam, a empresa escolhe e o contato é liberado.
-- Sem custódia e sem comissão: empresa e motorista combinam e pagam direto.
--
-- Regra de segurança geral: o app só lê tabelas pelas políticas RLS abaixo.
-- Toda ação que muda estado (publicar, candidatar, escolher, moderar) passa por
-- funções "security definer" que conferem permissão, plano e piso ANTT.

-- gen_random_uuid() já vem no Postgres 13+

-- ───────────────────────── Configuração ─────────────────────────

create table public.config (
  id boolean primary key default true check (id),
  fase text not null default 'validacao' check (fase in ('validacao','cobranca')),
  aprovacao_automatica boolean not null default true,
  trial_motorista_dias int not null default 30 check (trial_motorista_dias >= 0),
  trial_empresa_dias int not null default 90 check (trial_empresa_dias >= 0),
  whatsapp_suporte text,
  atualizado_em timestamptz not null default now()
);
insert into public.config default values;

create table public.planos (
  codigo text primary key,
  papel text not null check (papel in ('motorista','empresa')),
  nome text not null,
  preco numeric(10,2) not null default 0 check (preco >= 0),
  periodo text not null default 'mes' check (periodo in ('mes','semana')),
  limite_cargas_mes int,            -- null = ilimitado (empresas)
  destaques_mes int not null default 0,
  pode_candidatar boolean not null default false, -- motoristas
  recursos text[] not null default '{}',
  ordem int not null default 0,
  ativo boolean not null default true
);

insert into public.planos (codigo,papel,nome,preco,periodo,limite_cargas_mes,destaques_mes,pode_candidatar,recursos,ordem) values
 ('m_gratis','motorista','Grátis',0,'mes',null,0,false,
   array['Ver todas as cargas e filtros','Ver rota, valor, R$/km e empresa','Aceitar convites diretos de empresas'],1),
 ('m_semanal','motorista','Passe semanal',7.90,'semana',null,0,true,
   array['Candidatar-se a cargas por 7 dias','Contato direto com a empresa quando escolhido','Não renova sozinho'],2),
 ('m_pro','motorista','Motorista Pro',19.90,'mes',null,0,true,
   array['Candidatar-se a cargas, sem limite','Contato direto com a empresa quando escolhido','Topo da lista de interessados','Selo Verificado'],3),
 ('e_gratis','empresa','Grátis',0,'mes',3,0,false,
   array['Até 3 cargas publicadas por mês','Ver interessados e liberar contato','Checagem de piso ANTT'],1),
 ('e_pro','empresa','Pro',119,'mes',null,2,false,
   array['Cargas ilimitadas','2 destaques por mês','Convidar motoristas','Relatórios de fretes'],2),
 ('e_plus','empresa','Plus',249,'mes',null,10,false,
   array['Tudo do Pro','10 destaques por mês','Motoristas favoritos'],3);

-- Tipos de veículo e eixos (para o piso ANTT)
create table public.tipos_veiculo (
  nome text primary key,
  eixos int not null,
  capacidade_t numeric(6,1) not null,
  ordem int not null
);
insert into public.tipos_veiculo values
 ('VUC',2,3,1),('3/4',2,4,2),('Toco',2,6,3),('Truck',3,14,4),
 ('Carreta',5,30,5),('Carreta LS',6,33,6),('Bitrem',7,37,7),('Rodotrem',9,57,8);

-- Coeficientes do piso mínimo (Tabela A · carga geral · lotação).
-- Piso = distância (km) × CCD + CC. Valores da Portaria SUROC 22/2026 (vigência 30/09/2026).
-- O administrador atualiza pelo painel quando a ANTT publicar reajuste.
create table public.piso_coeficientes (
  eixos int primary key,
  ccd numeric(10,4) not null check (ccd >= 0),
  cc numeric(10,2) not null check (cc >= 0)
);
insert into public.piso_coeficientes values
 (2,4.0738,451.84),(3,5.2177,541.86),(4,5.9180,588.86),(5,6.8284,657.56),
 (6,7.5347,671.93),(7,8.2727,831.66),(9,9.4114,903.32);

-- ───────────────────────── Usuários ─────────────────────────

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  papel text not null check (papel in ('motorista','empresa','admin')),
  status text not null default 'pendente' check (status in ('pendente','ativo','bloqueado')),
  nome text not null default '',
  cidade text not null default '',
  uf text not null default '' check (uf = '' or uf ~ '^[A-Z]{2}$'),
  -- motorista (públicos para empresas)
  veiculo text references public.tipos_veiculo(nome),
  carroceria text,
  capacidade_t numeric(6,1),
  -- empresa
  segmento text,
  cadastro_completo boolean not null default false,
  created_at timestamptz not null default now()
);

-- Dados sensíveis: só o próprio usuário, o admin e quem fechou negócio com ele.
create table public.dados_privados (
  id uuid primary key references public.profiles(id) on delete cascade,
  telefone text not null default '',   -- WhatsApp
  documento text not null default '',  -- CPF (motorista) ou CNPJ (empresa)
  responsavel text not null default '', -- empresa
  cnh text not null default '',
  cnh_categoria text not null default '',
  rntrc text not null default '',
  placa text not null default ''
);

create table public.assinaturas (
  usuario_id uuid primary key references public.profiles(id) on delete cascade,
  plano text not null references public.planos(codigo),
  valido_ate timestamptz,      -- null = sem vencimento (planos grátis)
  origem text not null default 'cadastro', -- cadastro | teste | admin | pagamento
  atualizado_em timestamptz not null default now()
);

-- Pedidos de assinatura enquanto o pagamento online não está ligado
create table public.pedidos_plano (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.profiles(id) on delete cascade,
  plano text not null references public.planos(codigo),
  status text not null default 'aberto' check (status in ('aberto','atendido','cancelado')),
  created_at timestamptz not null default now()
);

-- ───────────────────────── Cargas ─────────────────────────

create table public.cargas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.profiles(id) on delete cascade,
  origem_cidade text not null check (length(origem_cidade) between 2 and 80),
  origem_uf text not null check (origem_uf ~ '^[A-Z]{2}$'),
  destino_cidade text not null check (length(destino_cidade) between 2 and 80),
  destino_uf text not null check (destino_uf ~ '^[A-Z]{2}$'),
  distancia_km int not null check (distancia_km between 1 and 6000),
  peso_t numeric(6,1) not null check (peso_t > 0 and peso_t <= 80),
  produto text not null check (length(produto) between 2 and 120),
  veiculo text not null references public.tipos_veiculo(nome),
  carroceria text not null,
  valor numeric(12,2) not null check (valor > 0),
  piso numeric(12,2) not null,
  data_coleta date not null,
  data_entrega date,
  observacoes text not null default '' check (length(observacoes) <= 1000),
  destaque boolean not null default false,
  status text not null default 'aberta'
    check (status in ('aberta','contratada','concluida','cancelada','removida')),
  motorista_id uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index cargas_status_idx on public.cargas(status, destaque desc, created_at desc);
create index cargas_empresa_idx on public.cargas(empresa_id, created_at desc);

create table public.candidaturas (
  id uuid primary key default gen_random_uuid(),
  carga_id uuid not null references public.cargas(id) on delete cascade,
  motorista_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'interessado'
    check (status in ('convidado','interessado','escolhido','nao_selecionado','recusou','desistiu')),
  origem text not null default 'candidatura' check (origem in ('candidatura','convite')),
  created_at timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (carga_id, motorista_id)
);
create index candidaturas_motorista_idx on public.candidaturas(motorista_id, created_at desc);

-- Eventos para métricas e histórico do admin
create table public.eventos (
  id bigint generated always as identity primary key,
  tipo text not null,          -- piso_bloqueado | admin | ...
  usuario_id uuid references public.profiles(id) on delete set null,
  detalhe jsonb not null default '{}',
  created_at timestamptz not null default now()
);

-- ───────────────────────── Funções auxiliares ─────────────────────────

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and papel = 'admin' and status = 'ativo');
$$;

create or replace function public.meu_papel() returns text
language sql stable security definer set search_path = public as $$
  select papel from profiles where id = auth.uid();
$$;

create or replace function public.calcular_piso(p_veiculo text, p_km int) returns numeric
language sql stable security definer set search_path = public as $$
  select round(p_km * c.ccd + c.cc, 2)
  from tipos_veiculo t join piso_coeficientes c on c.eixos = t.eixos
  where t.nome = p_veiculo;
$$;

-- Plano em vigor (vencido volta para o grátis do papel)
create or replace function public.plano_vigente(p_usuario uuid) returns text
language sql stable security definer set search_path = public as $$
  select case
    when a.plano is not null and (a.valido_ate is null or a.valido_ate > now()) then a.plano
    when p.papel = 'empresa' then 'e_gratis'
    else 'm_gratis' end
  from profiles p left join assinaturas a on a.usuario_id = p.id
  where p.id = p_usuario;
$$;

-- Há negócio fechado entre o usuário logado e o outro? (libera contato)
create or replace function public.contato_liberado(p_outro uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from candidaturas c join cargas g on g.id = c.carga_id
    where c.status = 'escolhido'
      and ((g.empresa_id = auth.uid() and c.motorista_id = p_outro)
        or (c.motorista_id = auth.uid() and g.empresa_id = p_outro))
  );
$$;

-- ───────────────────────── Cadastro automático ─────────────────────────

create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_papel text := coalesce(new.raw_user_meta_data->>'papel', 'motorista');
  v_cfg config;
begin
  if v_papel not in ('motorista','empresa') then v_papel := 'motorista'; end if; -- nunca admin
  select * into v_cfg from config;
  insert into profiles (id, papel, nome, status)
  values (new.id, v_papel, coalesce(left(new.raw_user_meta_data->>'nome', 120), ''),
          case when v_cfg.aprovacao_automatica then 'ativo' else 'pendente' end);
  insert into dados_privados (id) values (new.id);
  if v_papel = 'motorista' and v_cfg.trial_motorista_dias > 0 then
    insert into assinaturas (usuario_id, plano, valido_ate, origem)
    values (new.id, 'm_pro', now() + make_interval(days => v_cfg.trial_motorista_dias), 'teste');
  elsif v_papel = 'empresa' and v_cfg.trial_empresa_dias > 0 then
    insert into assinaturas (usuario_id, plano, valido_ate, origem)
    values (new.id, 'e_pro', now() + make_interval(days => v_cfg.trial_empresa_dias), 'teste');
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.novo_usuario();

-- ───────────────────────── Ações (RPC) ─────────────────────────

create or replace function public.publicar_carga(
  p_origem_cidade text, p_origem_uf text, p_destino_cidade text, p_destino_uf text,
  p_distancia_km int, p_peso_t numeric, p_produto text, p_veiculo text, p_carroceria text,
  p_valor numeric, p_data_coleta date, p_data_entrega date, p_observacoes text, p_destaque boolean
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_me profiles; v_cfg config; v_plano planos; v_piso numeric; v_usadas int; v_dest int; v_id uuid;
begin
  select * into v_me from profiles where id = auth.uid();
  if v_me.id is null or v_me.papel <> 'empresa' then raise exception 'Apenas empresas publicam cargas.'; end if;
  if v_me.status <> 'ativo' then raise exception 'Seu cadastro ainda não foi aprovado.'; end if;
  select * into v_cfg from config;
  select * into v_plano from planos where codigo = plano_vigente(v_me.id);

  v_piso := calcular_piso(p_veiculo, p_distancia_km);
  if v_piso is null then raise exception 'Tipo de veículo inválido.'; end if;
  if p_valor < v_piso then
    raise exception 'Frete abaixo do piso mínimo da ANTT (R$ %).', replace(to_char(v_piso, 'FM9999999990.00'), '.', ',');
  end if;
  if p_data_entrega is not null and p_data_entrega < p_data_coleta then
    raise exception 'A entrega não pode ser antes da coleta.';
  end if;

  if v_cfg.fase = 'cobranca' then
    select count(*) into v_usadas from cargas
      where empresa_id = v_me.id and created_at >= date_trunc('month', now()) and status <> 'removida';
    if v_plano.limite_cargas_mes is not null and v_usadas >= v_plano.limite_cargas_mes then
      raise exception 'Você chegou ao limite de % cargas por mês do plano %.', v_plano.limite_cargas_mes, v_plano.nome;
    end if;
    if p_destaque then
      select count(*) into v_dest from cargas
        where empresa_id = v_me.id and destaque and created_at >= date_trunc('month', now());
      if v_dest >= v_plano.destaques_mes then
        raise exception 'Seu plano não tem destaques disponíveis este mês.';
      end if;
    end if;
  end if;

  insert into cargas (empresa_id, origem_cidade, origem_uf, destino_cidade, destino_uf, distancia_km,
    peso_t, produto, veiculo, carroceria, valor, piso, data_coleta, data_entrega, observacoes, destaque)
  values (v_me.id, trim(p_origem_cidade), upper(p_origem_uf), trim(p_destino_cidade), upper(p_destino_uf),
    p_distancia_km, p_peso_t, trim(p_produto), p_veiculo, p_carroceria, p_valor, v_piso, p_data_coleta,
    p_data_entrega, coalesce(p_observacoes, ''), coalesce(p_destaque, false))
  returning id into v_id;
  return v_id;
end $$;

-- O app chama quando a empresa tenta publicar abaixo do piso (o publicar_carga também bloqueia)
create or replace function public.registrar_tentativa_abaixo_piso(p_veiculo text, p_km int, p_valor numeric) returns void
language plpgsql security definer set search_path = public as $$
declare v_piso numeric := calcular_piso(p_veiculo, p_km);
begin
  if meu_papel() <> 'empresa' or v_piso is null or p_valor >= v_piso then return; end if;
  if exists (select 1 from eventos where tipo = 'piso_bloqueado' and usuario_id = auth.uid()
             and created_at > now() - interval '1 minute') then return; end if;
  insert into eventos (tipo, usuario_id, detalhe) values ('piso_bloqueado', auth.uid(),
    jsonb_build_object('veiculo', p_veiculo, 'km', p_km, 'valor', p_valor, 'piso', v_piso));
end $$;

create or replace function public.candidatar(p_carga uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_me profiles; v_carga cargas; v_cfg config; v_plano planos; v_atual candidaturas;
begin
  select * into v_me from profiles where id = auth.uid();
  if v_me.id is null or v_me.papel <> 'motorista' then raise exception 'Apenas motoristas se candidatam.'; end if;
  if v_me.status <> 'ativo' then raise exception 'Seu cadastro ainda não foi aprovado.'; end if;
  select * into v_carga from cargas where id = p_carga;
  if v_carga.id is null or v_carga.status <> 'aberta' then raise exception 'Esta carga não está mais disponível.'; end if;
  select * into v_cfg from config;
  select * into v_plano from planos where codigo = plano_vigente(v_me.id);
  if v_cfg.fase = 'cobranca' and not v_plano.pode_candidatar then
    raise exception 'Para se candidatar, assine o Motorista Pro ou o passe semanal.';
  end if;
  select * into v_atual from candidaturas where carga_id = p_carga and motorista_id = v_me.id;
  if v_atual.id is not null then
    if v_atual.status in ('desistiu','convidado','recusou') then
      update candidaturas set status = 'interessado', atualizado_em = now() where id = v_atual.id;
    end if;
    return;
  end if;
  insert into candidaturas (carga_id, motorista_id) values (p_carga, v_me.id);
end $$;

create or replace function public.desistir(p_carga uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update candidaturas set status = 'desistiu', atualizado_em = now()
  where carga_id = p_carga and motorista_id = auth.uid() and status = 'interessado';
  if not found then raise exception 'Não há candidatura ativa para cancelar.'; end if;
end $$;

-- Empresa convida um motorista (motorista grátis pode aceitar convite)
create or replace function public.convidar(p_carga uuid, p_motorista uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_carga cargas;
begin
  select * into v_carga from cargas where id = p_carga;
  if v_carga.id is null or v_carga.empresa_id <> auth.uid() then raise exception 'Carga não encontrada.'; end if;
  if v_carga.status <> 'aberta' then raise exception 'Só é possível convidar para cargas abertas.'; end if;
  if not exists (select 1 from profiles where id = p_motorista and papel = 'motorista' and status = 'ativo') then
    raise exception 'Motorista não encontrado.';
  end if;
  insert into candidaturas (carga_id, motorista_id, status, origem)
  values (p_carga, p_motorista, 'convidado', 'convite')
  on conflict (carga_id, motorista_id) do nothing;
end $$;

create or replace function public.responder_convite(p_carga uuid, p_aceitar boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update candidaturas c set status = case when p_aceitar then 'interessado' else 'recusou' end, atualizado_em = now()
  from cargas g
  where c.carga_id = p_carga and g.id = c.carga_id and g.status = 'aberta'
    and c.motorista_id = auth.uid() and c.status = 'convidado';
  if not found then raise exception 'Convite não encontrado ou carga já fechada.'; end if;
end $$;

-- Empresa escolhe o motorista: contato liberado para os dois
create or replace function public.escolher_motorista(p_candidatura uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_c candidaturas; v_carga cargas;
begin
  select * into v_c from candidaturas where id = p_candidatura;
  select * into v_carga from cargas where id = v_c.carga_id;
  if v_carga.id is null or v_carga.empresa_id <> auth.uid() then raise exception 'Carga não encontrada.'; end if;
  if v_carga.status <> 'aberta' then raise exception 'Esta carga já foi fechada.'; end if;
  if v_c.status <> 'interessado' then raise exception 'Este motorista não está entre os interessados.'; end if;
  update candidaturas set status = 'escolhido', atualizado_em = now() where id = v_c.id;
  update candidaturas set status = 'nao_selecionado', atualizado_em = now()
    where carga_id = v_carga.id and id <> v_c.id and status in ('interessado','convidado');
  update cargas set status = 'contratada', motorista_id = v_c.motorista_id, atualizado_em = now()
    where id = v_carga.id;
end $$;

create or replace function public.mudar_status_carga(p_carga uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare v_carga cargas;
begin
  select * into v_carga from cargas where id = p_carga;
  if v_carga.id is null or v_carga.empresa_id <> auth.uid() then raise exception 'Carga não encontrada.'; end if;
  if p_status = 'concluida' and v_carga.status = 'contratada' then null;
  elsif p_status = 'cancelada' and v_carga.status in ('aberta','contratada') then
    update candidaturas set status = 'nao_selecionado', atualizado_em = now()
      where carga_id = p_carga and status in ('interessado','convidado');
  elsif p_status = 'aberta' and v_carga.status = 'contratada' then
    -- reabrir: o escolhido volta a ser "não selecionado"
    update candidaturas set status = 'nao_selecionado', atualizado_em = now()
      where carga_id = p_carga and status = 'escolhido';
    update cargas set motorista_id = null where id = p_carga;
  else
    raise exception 'Mudança de status não permitida.';
  end if;
  update cargas set status = p_status, atualizado_em = now() where id = p_carga;
end $$;

create or replace function public.pedir_plano(p_plano text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from planos where codigo = p_plano and papel = meu_papel() and ativo) then
    raise exception 'Plano inválido.';
  end if;
  update pedidos_plano set status = 'cancelado' where usuario_id = auth.uid() and status = 'aberto';
  insert into pedidos_plano (usuario_id, plano) values (auth.uid(), p_plano);
end $$;

-- Lista pública de interessados de uma carga (para a empresa dona), com plano para ordenar
create or replace function public.interessados(p_carga uuid)
returns table (candidatura_id uuid, motorista_id uuid, status text, origem text, created_at timestamptz,
  nome text, cidade text, uf text, veiculo text, carroceria text, capacidade_t numeric, pro boolean,
  telefone text, viagens bigint)
language sql stable security definer set search_path = public as $$
  select c.id, p.id, c.status, c.origem, c.created_at, p.nome, p.cidade, p.uf, p.veiculo, p.carroceria,
    p.capacidade_t, plano_vigente(p.id) in ('m_pro'),
    case when c.status = 'escolhido' then d.telefone end,
    (select count(*) from cargas x where x.motorista_id = p.id and x.status in ('contratada','concluida'))
  from candidaturas c
  join cargas g on g.id = c.carga_id
  join profiles p on p.id = c.motorista_id
  join dados_privados d on d.id = p.id
  where c.carga_id = p_carga and (g.empresa_id = auth.uid() or is_admin())
  order by (c.status = 'escolhido') desc, (plano_vigente(p.id) = 'm_pro') desc, c.created_at;
$$;

-- Contato da empresa para o motorista escolhido
create or replace function public.contato_empresa(p_carga uuid)
returns table (nome text, telefone text, responsavel text)
language sql stable security definer set search_path = public as $$
  select p.nome, d.telefone, d.responsavel
  from cargas g join profiles p on p.id = g.empresa_id join dados_privados d on d.id = p.id
  where g.id = p_carga and g.motorista_id = auth.uid() and g.status in ('contratada','concluida');
$$;

-- ───────────────────────── Admin ─────────────────────────

create or replace function public.admin_log(p_texto text, p_detalhe jsonb default '{}') returns void
language sql security definer set search_path = public as $$
  insert into eventos (tipo, usuario_id, detalhe) values ('admin', auth.uid(), p_detalhe || jsonb_build_object('texto', p_texto));
$$;
revoke execute on function public.admin_log(text, jsonb) from public, anon, authenticated;

create or replace function public.admin_status_usuario(p_usuario uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare v_nome text;
begin
  if not is_admin() then raise exception 'Acesso negado.'; end if;
  if p_status not in ('pendente','ativo','bloqueado') then raise exception 'Status inválido.'; end if;
  if p_usuario = auth.uid() then raise exception 'Você não pode mudar o próprio status.'; end if;
  update profiles set status = p_status where id = p_usuario returning nome into v_nome;
  perform admin_log(format('%s: %s', case p_status when 'ativo' then 'Aprovado' when 'bloqueado' then 'Bloqueado' else 'Voltou para pendente' end, v_nome));
end $$;

create or replace function public.admin_definir_plano(p_usuario uuid, p_plano text, p_dias int) returns void
language plpgsql security definer set search_path = public as $$
declare v_nome text;
begin
  if not is_admin() then raise exception 'Acesso negado.'; end if;
  if not exists (select 1 from planos pl join profiles p on p.papel = pl.papel where pl.codigo = p_plano and p.id = p_usuario) then
    raise exception 'Plano não combina com o tipo de conta.';
  end if;
  insert into assinaturas (usuario_id, plano, valido_ate, origem, atualizado_em)
  values (p_usuario, p_plano, case when p_dias is null or p_dias <= 0 then null else now() + make_interval(days => p_dias) end, 'admin', now())
  on conflict (usuario_id) do update set plano = excluded.plano, valido_ate = excluded.valido_ate, origem = 'admin', atualizado_em = now();
  update pedidos_plano set status = 'atendido' where usuario_id = p_usuario and status = 'aberto' and plano = p_plano;
  select nome into v_nome from profiles where id = p_usuario;
  perform admin_log(format('Plano de %s definido como %s%s', v_nome, p_plano, case when p_dias > 0 then format(' por %s dias', p_dias) else '' end));
end $$;

create or replace function public.admin_moderar_carga(p_carga uuid, p_remover boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Acesso negado.'; end if;
  update cargas set status = case when p_remover then 'removida' else 'aberta' end, atualizado_em = now()
  where id = p_carga and (p_remover or status = 'removida');
  perform admin_log(case when p_remover then 'Anúncio removido' else 'Anúncio restaurado' end, jsonb_build_object('carga', p_carga));
end $$;

create or replace function public.admin_atualizar_config(p_fase text, p_aprovacao boolean, p_trial_m int, p_trial_e int, p_whats text) returns void
language plpgsql security definer set search_path = public as $$
declare v_old config;
begin
  if not is_admin() then raise exception 'Acesso negado.'; end if;
  select * into v_old from config;
  update config set fase = p_fase, aprovacao_automatica = p_aprovacao, trial_motorista_dias = p_trial_m,
    trial_empresa_dias = p_trial_e, whatsapp_suporte = nullif(trim(p_whats), ''), atualizado_em = now()
  where id;
  if v_old.fase <> p_fase then
    perform admin_log(case p_fase when 'cobranca' then 'Fase de cobrança ativada' else 'Fase de validação ativada: tudo grátis' end);
  else
    perform admin_log('Configurações atualizadas');
  end if;
end $$;

create or replace function public.admin_atualizar_plano(p_codigo text, p_preco numeric, p_limite int, p_destaques int, p_recursos text[], p_ativo boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v_old planos;
begin
  if not is_admin() then raise exception 'Acesso negado.'; end if;
  select * into v_old from planos where codigo = p_codigo;
  update planos set preco = p_preco, limite_cargas_mes = p_limite, destaques_mes = coalesce(p_destaques, 0),
    recursos = coalesce(p_recursos, recursos), ativo = coalesce(p_ativo, true)
  where codigo = p_codigo;
  perform admin_log(format('Plano %s atualizado (R$ %s → R$ %s)', v_old.nome, v_old.preco, p_preco));
end $$;

create or replace function public.admin_atualizar_piso(p_eixos int, p_ccd numeric, p_cc numeric) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Acesso negado.'; end if;
  update piso_coeficientes set ccd = p_ccd, cc = p_cc where eixos = p_eixos;
  perform admin_log(format('Piso ANTT de %s eixos: CCD %s, CC %s', p_eixos, p_ccd, p_cc));
end $$;

-- Métricas para o painel do dono
create or replace function public.admin_metricas() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not is_admin() then raise exception 'Acesso negado.'; end if;
  with meses as (
    select generate_series(date_trunc('month', now()) - interval '11 months', date_trunc('month', now()), interval '1 month') m
  )
  select jsonb_build_object(
    'totais', jsonb_build_object(
      'motoristas', (select count(*) from profiles where papel = 'motorista'),
      'empresas', (select count(*) from profiles where papel = 'empresa'),
      'pendentes', (select count(*) from profiles where status = 'pendente' and papel <> 'admin'),
      'cargas_abertas', (select count(*) from cargas where status = 'aberta'),
      'cargas_mes', (select count(*) from cargas where created_at >= date_trunc('month', now())),
      'candidaturas_mes', (select count(*) from candidaturas where created_at >= date_trunc('month', now()) and status <> 'convidado'),
      'contatos_mes', (select count(*) from candidaturas where status = 'escolhido' and atualizado_em >= date_trunc('month', now())),
      'bloqueadas_mes', (select count(*) from eventos where tipo = 'piso_bloqueado' and created_at >= date_trunc('month', now())),
      'media_candidatos', (select round(avg(n), 1) from (select count(c.id) n from cargas g left join candidaturas c on c.carga_id = g.id and c.status not in ('convidado','recusou') where g.status <> 'removida' group by g.id) s),
      'assinantes_pagos', (select count(*) from assinaturas a join planos p on p.codigo = a.plano where p.preco > 0 and a.origem in ('admin','pagamento') and (a.valido_ate is null or a.valido_ate > now())),
      'em_teste', (select count(*) from assinaturas where origem = 'teste' and valido_ate > now()),
      'mrr', (select coalesce(sum(case p.periodo when 'semana' then p.preco * 4.3 else p.preco end), 0) from assinaturas a join planos p on p.codigo = a.plano where p.preco > 0 and a.origem in ('admin','pagamento') and (a.valido_ate is null or a.valido_ate > now())),
      'pedidos_abertos', (select count(*) from pedidos_plano where status = 'aberto')
    ),
    'mensal', (select jsonb_agg(jsonb_build_object(
        'mes', to_char(m, 'YYYY-MM'),
        'cargas', (select count(*) from cargas where date_trunc('month', created_at) = m),
        'candidaturas', (select count(*) from candidaturas where date_trunc('month', created_at) = m and status <> 'convidado'),
        'contatos', (select count(*) from candidaturas where status = 'escolhido' and date_trunc('month', atualizado_em) = m),
        'motoristas', (select count(*) from profiles where papel = 'motorista' and date_trunc('month', created_at) = m),
        'empresas', (select count(*) from profiles where papel = 'empresa' and date_trunc('month', created_at) = m)
      ) order by m) from meses),
    'rotas', (select coalesce(jsonb_agg(x), '[]') from (
        select origem_uf || ' → ' || destino_uf rota, count(*) n from cargas where status <> 'removida'
        group by 1 order by 2 desc limit 6) x),
    'veiculos', (select coalesce(jsonb_agg(x), '[]') from (
        select veiculo, count(*) n from cargas where status <> 'removida' group by 1 order by 2 desc) x),
    'funil', jsonb_build_object(
        'publicadas', (select count(*) from cargas where status <> 'removida'),
        'com_interessados', (select count(distinct g.id) from cargas g join candidaturas c on c.carga_id = g.id and c.status not in ('convidado','recusou') where g.status <> 'removida'),
        'contratadas', (select count(*) from cargas where status in ('contratada','concluida'))),
    'log', (select coalesce(jsonb_agg(x), '[]') from (
        select created_at, detalhe->>'texto' texto from eventos where tipo = 'admin' order by created_at desc limit 15) x)
  ) into r;
  return r;
end $$;

-- Lista de usuários para o admin (inclui dados privados e plano)
create or replace function public.admin_usuarios(p_papel text)
returns table (id uuid, papel text, status text, nome text, cidade text, uf text, veiculo text, carroceria text,
  segmento text, telefone text, documento text, rntrc text, cnh text, placa text, email text, plano text, valido_ate timestamptz,
  origem_plano text, pedido text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Acesso negado.'; end if;
  return query
  select p.id, p.papel, p.status, p.nome, p.cidade, p.uf, p.veiculo, p.carroceria, p.segmento,
    d.telefone, d.documento, d.rntrc, d.cnh, d.placa, u.email::text, plano_vigente(p.id), a.valido_ate, a.origem,
    (select pp.plano from pedidos_plano pp where pp.usuario_id = p.id and pp.status = 'aberto' limit 1), p.created_at
  from profiles p join dados_privados d on d.id = p.id join auth.users u on u.id = p.id
  left join assinaturas a on a.usuario_id = p.id
  where p.papel = p_papel
  order by (p.status = 'pendente') desc, p.created_at desc;
end $$;

-- Motoristas para a empresa convidar (só dados públicos)
create or replace function public.buscar_motoristas(p_veiculo text default null, p_uf text default null)
returns table (id uuid, nome text, cidade text, uf text, veiculo text, carroceria text, capacidade_t numeric, pro boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if meu_papel() not in ('empresa','admin') then raise exception 'Acesso negado.'; end if;
  return query
  select p.id, p.nome, p.cidade, p.uf, p.veiculo, p.carroceria, p.capacidade_t, plano_vigente(p.id) = 'm_pro'
  from profiles p
  where p.papel = 'motorista' and p.status = 'ativo' and p.cadastro_completo
    and (p_veiculo is null or p.veiculo = p_veiculo)
    and (p_uf is null or p.uf = p_uf)
  order by (plano_vigente(p.id) = 'm_pro') desc, p.created_at desc
  limit 50;
end $$;

-- Auxiliares de RLS (security definer evita recursão entre as políticas de cargas e candidaturas)
create or replace function public.sou_candidato(p_carga uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from candidaturas where carga_id = p_carga and motorista_id = auth.uid());
$$;
create or replace function public.sou_dono_carga(p_carga uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from cargas where id = p_carga and empresa_id = auth.uid());
$$;

-- ───────────────────────── RLS ─────────────────────────

alter table public.config enable row level security;
alter table public.planos enable row level security;
alter table public.tipos_veiculo enable row level security;
alter table public.piso_coeficientes enable row level security;
alter table public.profiles enable row level security;
alter table public.dados_privados enable row level security;
alter table public.assinaturas enable row level security;
alter table public.pedidos_plano enable row level security;
alter table public.cargas enable row level security;
alter table public.candidaturas enable row level security;
alter table public.eventos enable row level security;

-- Tabelas de referência: leitura aberta (inclusive na página inicial)
create policy "config leitura" on public.config for select using (true);
create policy "planos leitura" on public.planos for select using (true);
create policy "veiculos leitura" on public.tipos_veiculo for select using (true);
create policy "piso leitura" on public.piso_coeficientes for select using (true);

-- Perfis públicos (sem dados sensíveis) para usuários logados
create policy "perfis leitura" on public.profiles for select to authenticated using (true);
create policy "perfil edita o proprio" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "dados privados leitura" on public.dados_privados for select to authenticated
  using (id = auth.uid() or public.is_admin() or public.contato_liberado(id));
create policy "dados privados edita o proprio" on public.dados_privados for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "assinatura leitura" on public.assinaturas for select to authenticated
  using (usuario_id = auth.uid() or public.is_admin());
create policy "pedidos leitura" on public.pedidos_plano for select to authenticated
  using (usuario_id = auth.uid() or public.is_admin());

-- Cargas: motoristas veem as abertas e as que fecharam com eles; empresa vê as suas; admin vê tudo
create policy "cargas leitura" on public.cargas for select to authenticated using (
  status = 'aberta'
  or empresa_id = auth.uid()
  or motorista_id = auth.uid()
  or public.sou_candidato(id)
  or public.is_admin()
);

create policy "candidaturas leitura" on public.candidaturas for select to authenticated using (
  motorista_id = auth.uid()
  or public.sou_dono_carga(carga_id)
  or public.is_admin()
);

create policy "eventos admin" on public.eventos for select to authenticated using (public.is_admin());

-- Permissões de coluna: o usuário só altera campos do próprio cadastro, nunca papel/status
revoke insert, update, delete on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant update (nome, cidade, uf, veiculo, carroceria, capacidade_t, segmento, cadastro_completo)
  on public.profiles to authenticated;
grant update (telefone, documento, responsavel, cnh, cnh_categoria, rntrc, placa)
  on public.dados_privados to authenticated;

-- Funções: nada para visitantes, exceto o cálculo do piso
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
revoke execute on function public.admin_log(text, jsonb) from authenticated;
revoke execute on function public.novo_usuario() from authenticated;
grant execute on function public.calcular_piso(text, int) to anon;

-- Atualização ao vivo da lista de cargas (Supabase Realtime respeita o RLS)
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.cargas;
  end if;
end $$;
