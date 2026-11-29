-- Quem publica vaga sem CNPJ confirma o CPF (29/11/2026; claude/verificar-quem-publica-pessoa-fisica.md; Marcelo:
-- "algo que valide a identidade da pessoa" e "os 2"). A vaga da Sueli (conta criada às 02:40, vaga sem endereço e
-- com o título juntando porteiro e cuidar de idosos) mostrou que, sem CNPJ, o Publike só sabia o celular de quem
-- publicava. O CPF, o nome e a data de nascimento são conferidos na Receita (pela Didit, que consulta a Receita pelo
-- Serpro; quando o CNPJ novo do Publike sair, pelo Serpro direto). O CPF fica cifrado pelo servidor (a chave não fica
-- no banco), com um código para achar o mesmo CPF em outra conta e os 2 últimos números à vista.
--
-- Começa DESLIGADO: liga em Admin › Conferir CPF, depois que a chave da Didit e a do CPF estiverem na Vercel.
--
-- 1. As tabelas (privado): config_cpf (ligado e para quem: só pessoa física ou toda conta sem CNPJ), identidades,
--    conferencias_cpf (cada tentativa, para o limite do dia e o admin) e cpf_revelado (quando o admin abriu o CPF)
-- 2. A regra: privado.precisa_conferir_cpf e o gatilho na vaga nova (o admin e a equipe publike.org passam). O banco
--    recusa com o hint `conferir_cpf`; o site pede o CPF ali mesmo. A vaga que já está no ar continua
-- 3. O que o site usa: meu_cpf, contas_com_cpf_conferido (o "CPF conferido" da vaga) e, pelo servidor,
--    servidor_tentativas_cpf, servidor_anotar_cpf e servidor_guardar_cpf
-- 4. O admin: admin_config_cpf, admin_mudar_config_cpf (ao ligar, quem tem vaga no ar e vai precisar recebe o
--    pedido no sino), admin_cpf_da_conta e admin_cpf_cifrado
-- 5. A limpeza de todo dia: a conferência sai em 6 meses; o CPF da conta apagada, 6 meses depois de apagada

-- 1. As tabelas -----------------------------------------------------------------------------------------------------
create table if not exists privado.config_cpf (
  id boolean primary key default true check (id),
  ligado boolean not null default false,
  escopo text not null default 'sem_cnpj' check (escopo in ('pessoa', 'sem_cnpj')),
  ligado_em timestamptz,
  atualizado_em timestamptz not null default now()
);
insert into privado.config_cpf (id) values (true) on conflict (id) do nothing;
alter table privado.config_cpf enable row level security;
revoke all on table privado.config_cpf from public, anon, authenticated;

create table if not exists privado.identidades (
  conta_id uuid primary key,
  cpf_cifrado text not null check (char_length(cpf_cifrado) between 20 and 400),
  cpf_hash text not null check (cpf_hash ~ '^[0-9a-f]{64}$'),
  cpf_final text not null check (cpf_final ~ '^[0-9]{2}$'),
  nome text not null check (char_length(nome) between 2 and 200),
  fonte text not null check (fonte in ('didit', 'serpro')),
  pedido_id text check (pedido_id is null or char_length(pedido_id) <= 200),
  conferido_em timestamptz not null default now(),
  sem_conta_desde timestamptz
);
create index if not exists identidades_cpf on privado.identidades (cpf_hash);
alter table privado.identidades enable row level security;
revoke all on table privado.identidades from public, anon, authenticated;

create table if not exists privado.conferencias_cpf (
  id bigint generated always as identity primary key,
  conta_id uuid not null,
  cpf_hash text check (cpf_hash is null or cpf_hash ~ '^[0-9a-f]{64}$'),
  resultado text not null check (resultado in ('conferido', 'nao_bate', 'menor', 'invalido', 'indisponivel')),
  fonte text check (fonte is null or char_length(fonte) <= 20),
  pedido_id text check (pedido_id is null or char_length(pedido_id) <= 200),
  criado_em timestamptz not null default now()
);
create index if not exists conferencias_cpf_conta on privado.conferencias_cpf (conta_id, criado_em desc);
create index if not exists conferencias_cpf_quando on privado.conferencias_cpf (criado_em);
alter table privado.conferencias_cpf enable row level security;
revoke all on table privado.conferencias_cpf from public, anon, authenticated;

create table if not exists privado.cpf_revelado (
  id bigint generated always as identity primary key,
  conta_id uuid not null,
  revelado_em timestamptz not null default now()
);
alter table privado.cpf_revelado enable row level security;
revoke all on table privado.cpf_revelado from public, anon, authenticated;

-- 2. A regra ----------------------------------------------------------------------------------------------------------
create or replace function privado.precisa_conferir_cpf(p_conta uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select c.ligado
       and not exists (select 1 from privado.identidades i where i.conta_id = p_conta)
       and exists (select 1 from public.perfis p
                    where p.id = p_conta
                      and p.cnpj is null
                      and not coalesce(p.verificado, false)
                      and (c.escopo = 'sem_cnpj' or p.tipo = 'pessoa'))
      from privado.config_cpf c where c.id), false)
$$;
revoke execute on function privado.precisa_conferir_cpf(uuid) from public;

create or replace function privado.exigir_cpf_na_vaga()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- o admin (as vagas importadas, a publicação em nome de uma conta) e a equipe publike.org passam
  if privado.eh_admin() or privado.equipe_publike() then
    return new;
  end if;
  if privado.precisa_conferir_cpf(new.autor_id) then
    raise exception 'Para publicar vaga sem CNPJ, confirme antes o seu CPF. É uma vez só, em publike.org/perfil/conferir.'
      using hint = 'conferir_cpf';
  end if;
  return new;
end
$$;

-- o primeiro dos gatilhos da vaga nova (os gatilhos rodam na ordem do nome): o pedido do CPF vem antes do resto
drop trigger if exists anuncios_conferir_cpf on public.anuncios;
drop trigger if exists anuncios_a_conferir_cpf on public.anuncios;
create trigger anuncios_a_conferir_cpf
  before insert on public.anuncios
  for each row
  when (new.tipo = 'vaga')
  execute function privado.exigir_cpf_na_vaga();

-- 3. O que o site usa ---------------------------------------------------------------------------------------------------
create or replace function public.meu_cpf()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_conta uuid := public.conta_atual();
  c privado.config_cpf;
  i privado.identidades;
  v_perfil public.perfis;
begin
  select * into c from privado.config_cpf x where x.id;
  if v_conta is null then
    return jsonb_build_object('ligado', coalesce(c.ligado, false), 'precisa', false, 'conferido', false);
  end if;
  select * into i from privado.identidades x where x.conta_id = v_conta;
  select * into v_perfil from public.perfis p where p.id = v_conta;
  return jsonb_build_object(
    'ligado', coalesce(c.ligado, false),
    'escopo', coalesce(c.escopo, 'sem_cnpj'),
    'precisa', privado.precisa_conferir_cpf(v_conta),
    'conferido', i.conta_id is not null,
    'final', i.cpf_final,
    'nome', i.nome,
    'conferido_em', i.conferido_em,
    'tipo', v_perfil.tipo,
    'tem_cnpj', v_perfil.cnpj is not null);
end
$$;
revoke execute on function public.meu_cpf() from public;
grant execute on function public.meu_cpf() to authenticated, service_role;

create or replace function public.contas_com_cpf_conferido(p_contas uuid[])
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select i.conta_id from privado.identidades i where i.conta_id = any ((coalesce(p_contas, '{}'))[1:100])
$$;
revoke execute on function public.contas_com_cpf_conferido(uuid[]) from public;
grant execute on function public.contas_com_cpf_conferido(uuid[]) to anon, authenticated, service_role;

-- as tentativas das últimas 24 horas da conta (a consulta fora do ar não conta)
create or replace function public.servidor_tentativas_cpf(p_chave text)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  return (select count(*)::integer from privado.conferencias_cpf x
           where x.conta_id = public.conta_atual() and x.criado_em > now() - interval '24 hours'
             and x.resultado <> 'indisponivel');
end
$$;

create or replace function public.servidor_anotar_cpf(
  p_chave text, p_resultado text, p_fonte text default null, p_pedido text default null, p_cpf_hash text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_conta uuid := public.conta_atual();
begin
  perform privado.exigir_servidor(p_chave);
  if v_conta is null then
    return;
  end if;
  insert into privado.conferencias_cpf (conta_id, cpf_hash, resultado, fonte, pedido_id)
  values (v_conta, p_cpf_hash, p_resultado, left(p_fonte, 20), left(p_pedido, 200));
end
$$;

create or replace function public.servidor_guardar_cpf(
  p_chave text, p_cpf_cifrado text, p_cpf_hash text, p_cpf_final text, p_nome text, p_fonte text,
  p_pedido text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_conta uuid := public.conta_atual();
begin
  perform privado.exigir_servidor(p_chave);
  if v_conta is null then
    raise exception 'Entre na sua conta.' using errcode = '42501';
  end if;
  insert into privado.identidades (conta_id, cpf_cifrado, cpf_hash, cpf_final, nome, fonte, pedido_id, conferido_em)
  values (v_conta, p_cpf_cifrado, p_cpf_hash, p_cpf_final, left(trim(p_nome), 200), p_fonte, left(p_pedido, 200), now())
  on conflict (conta_id) do update
     set cpf_cifrado = excluded.cpf_cifrado, cpf_hash = excluded.cpf_hash, cpf_final = excluded.cpf_final,
         nome = excluded.nome, fonte = excluded.fonte, pedido_id = excluded.pedido_id,
         conferido_em = excluded.conferido_em, sem_conta_desde = null;
  insert into privado.conferencias_cpf (conta_id, cpf_hash, resultado, fonte, pedido_id)
  values (v_conta, p_cpf_hash, 'conferido', left(p_fonte, 20), left(p_pedido, 200));
  return jsonb_build_object(
    'ok', true,
    'outras', (select count(*) from privado.identidades i where i.cpf_hash = p_cpf_hash and i.conta_id <> v_conta));
end
$$;

revoke execute on function public.servidor_tentativas_cpf(text),
  public.servidor_anotar_cpf(text, text, text, text, text),
  public.servidor_guardar_cpf(text, text, text, text, text, text, text) from public;
grant execute on function public.servidor_tentativas_cpf(text),
  public.servidor_anotar_cpf(text, text, text, text, text),
  public.servidor_guardar_cpf(text, text, text, text, text, text, text) to anon, authenticated, service_role;

-- 4. O admin -------------------------------------------------------------------------------------------------------------
create or replace function public.admin_config_cpf()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c privado.config_cpf;
begin
  perform privado.exigir_admin();
  select * into c from privado.config_cpf x where x.id;
  return jsonb_build_object(
    'ligado', c.ligado,
    'escopo', c.escopo,
    'ligado_em', c.ligado_em,
    'conferidas', (select count(*) from privado.identidades),
    -- quem tem vaga no ar e precisaria confirmar em cada escopo (contando como se estivesse ligado)
    'no_ar_pessoa', (select count(distinct a.autor_id) from public.anuncios a join public.perfis p on p.id = a.autor_id
                      where a.tipo = 'vaga' and a.status = 'ativo' and p.cnpj is null and not coalesce(p.verificado, false)
                        and p.tipo = 'pessoa'
                        and not exists (select 1 from privado.identidades i where i.conta_id = a.autor_id)),
    'no_ar_sem_cnpj', (select count(distinct a.autor_id) from public.anuncios a join public.perfis p on p.id = a.autor_id
                        where a.tipo = 'vaga' and a.status = 'ativo' and p.cnpj is null and not coalesce(p.verificado, false)
                          and not exists (select 1 from privado.identidades i where i.conta_id = a.autor_id)),
    'tentativas_7d', coalesce((select jsonb_object_agg(t.resultado, t.n)
                                 from (select x.resultado, count(*) n from privado.conferencias_cpf x
                                        where x.criado_em > now() - interval '7 days' group by 1) t), '{}'::jsonb),
    'ultimas', coalesce((select jsonb_agg(jsonb_build_object(
                                  'quando', x.criado_em, 'resultado', x.resultado, 'conta_id', x.conta_id,
                                  'nome', (select p.nome from public.perfis p where p.id = x.conta_id))
                                order by x.criado_em desc)
                           from (select * from privado.conferencias_cpf y order by y.criado_em desc limit 30) x), '[]'::jsonb));
end
$$;

create or replace function public.admin_mudar_config_cpf(p_ligado boolean, p_escopo text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_antes boolean;
  n integer := 0;
begin
  perform privado.exigir_admin();
  if p_escopo not in ('pessoa', 'sem_cnpj') then
    raise exception 'Escolha para quem vale.' using errcode = '22023';
  end if;
  select c.ligado into v_antes from privado.config_cpf c where c.id;
  update privado.config_cpf c
     set ligado = coalesce(p_ligado, false), escopo = p_escopo, atualizado_em = now(),
         ligado_em = case when coalesce(p_ligado, false) and not coalesce(v_antes, false) then now() else c.ligado_em end
   where c.id;
  -- acabou de ligar: quem tem vaga no ar e vai precisar recebe o pedido no sino (as vagas no ar continuam)
  if coalesce(p_ligado, false) and not coalesce(v_antes, false) then
    insert into public.notificacoes (destinatario_id, tipo, texto, link)
    select distinct a.autor_id, 'mensagem_equipe',
           'A partir de agora, quem publica vaga sem CNPJ confirma o CPF, uma vez só. É para os candidatos saberem que a vaga é de verdade. Suas vagas no ar continuam no ar; para publicar a próxima, confirme o seu CPF (leva 1 minuto).',
           '/perfil/conferir'
      from public.anuncios a
     where a.tipo = 'vaga' and a.status = 'ativo' and privado.precisa_conferir_cpf(a.autor_id);
    get diagnostics n = row_count;
  end if;
  return jsonb_build_object('ok', true, 'avisadas', n);
end
$$;

create or replace function public.admin_cpf_da_conta(p_conta uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  i privado.identidades;
begin
  perform privado.exigir_admin();
  select * into i from privado.identidades x where x.conta_id = p_conta;
  return jsonb_build_object(
    'precisa', privado.precisa_conferir_cpf(p_conta),
    'conferido', i.conta_id is not null,
    'final', i.cpf_final,
    'nome', i.nome,
    'fonte', i.fonte,
    'pedido_id', i.pedido_id,
    'conferido_em', i.conferido_em,
    'outras_contas', coalesce((select jsonb_agg(jsonb_build_object('conta_id', o.conta_id,
                                 'nome', (select p.nome from public.perfis p where p.id = o.conta_id)))
                                 from privado.identidades o
                                where i.conta_id is not null and o.cpf_hash = i.cpf_hash and o.conta_id <> p_conta), '[]'::jsonb),
    'tentativas', coalesce((select jsonb_agg(jsonb_build_object('quando', x.criado_em, 'resultado', x.resultado)
                                             order by x.criado_em desc)
                              from (select * from privado.conferencias_cpf y where y.conta_id = p_conta
                                     order by y.criado_em desc limit 10) x), '[]'::jsonb));
end
$$;

-- o CPF cifrado (o servidor do admin decifra com a chave): fica anotado quando foi aberto
create or replace function public.admin_cpf_cifrado(p_conta uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v text;
begin
  perform privado.exigir_admin();
  select i.cpf_cifrado into v from privado.identidades i where i.conta_id = p_conta;
  if v is not null then
    insert into privado.cpf_revelado (conta_id) values (p_conta);
  end if;
  return v;
end
$$;

revoke execute on function public.admin_config_cpf(), public.admin_mudar_config_cpf(boolean, text),
  public.admin_cpf_da_conta(uuid), public.admin_cpf_cifrado(uuid) from public, anon, authenticated;
grant execute on function public.admin_config_cpf(), public.admin_mudar_config_cpf(boolean, text),
  public.admin_cpf_da_conta(uuid), public.admin_cpf_cifrado(uuid) to service_role;

-- 5. A limpeza de todo dia ------------------------------------------------------------------------------------------------
create or replace function privado.limpar_cpf()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from privado.conferencias_cpf x where x.criado_em < now() - interval '6 months';
  update privado.identidades i set sem_conta_desde = now()
   where i.sem_conta_desde is null and not exists (select 1 from auth.users u where u.id = i.conta_id);
  delete from privado.identidades i where i.sem_conta_desde < now() - interval '6 months';
  delete from privado.cpf_revelado r where r.revelado_em < now() - interval '2 years';
end
$$;
revoke execute on function privado.limpar_cpf() from public;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('publike-limpar-cpf', '55 6 * * *', 'select privado.limpar_cpf()');
  end if;
exception
  when others then
    raise notice 'Publike: a limpeza do CPF não foi agendada (%).', sqlerrm;
end
$$;

-- a tela do admin (só no computador do dono: abre o CPF e os registros de acesso)
insert into privado.telas_do_admin (rota, somente_publike) values ('/admin/cpf', true) on conflict (rota) do nothing;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271029120000_conferir_cpf');
