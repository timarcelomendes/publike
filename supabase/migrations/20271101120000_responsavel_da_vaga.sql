-- Quem publicou a vaga (29/11/2026, pedido do Marcelo: "aparecer Publicado por (pessoa) em nome de (empresa), exigir
-- responsável e verificar o cpf"; e "mostre o valor da mudança na mensagem"). Pode rodar de novo.
--
-- 1. "Toda conta que contrata": a conferência do CPF pode valer também para quem tem CNPJ e para a conta verificada
--    pela equipe (hoje qualquer um digita o CNPJ público de outra empresa e passa sem o CPF)
-- 2. O nome de quem publicou, curto ("Marcelo M."), tirado do nome da Receita e encurtado como o resto do site:
--    public.responsaveis_das_contas, para a vaga mostrar "Publicado por Marcelo M., em nome de Mais RH". O nome inteiro
--    e o CPF nunca saem do banco.
-- 3. O aviso no sino diz o que a pessoa ganha; vai também a quem passa a precisar quando "para quem vale" aumenta
--    com a conferência ligada (no máximo um por mês para cada conta)
-- 4. meu_cpf devolve o nome curto (o perfil mostra como a vaga vai aparecer) e o admin conta "toda conta"

-- 1. -------------------------------------------------------------------------------------------------------------------
alter table privado.config_cpf drop constraint if exists config_cpf_escopo_check;
alter table privado.config_cpf
  add constraint config_cpf_escopo_check check (escopo in ('pessoa', 'sem_cnpj', 'todas'));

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
                      and (c.escopo = 'todas'
                           or (p.cnpj is null
                               and not coalesce(p.verificado, false)
                               and (c.escopo = 'sem_cnpj' or p.tipo = 'pessoa'))))
      from privado.config_cpf c where c.id), false)
$$;

-- a frase não fala mais só de "sem CNPJ" (com "toda conta", vale para todos)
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
    raise exception 'Para publicar a vaga, confirme antes o seu CPF. É uma vez só, em publike.org/perfil/conferir.'
      using hint = 'conferir_cpf';
  end if;
  return new;
end
$$;

-- 2. -------------------------------------------------------------------------------------------------------------------
-- o nome da Receita vem em maiúsculas ("MARCELO MESSIAS MENDES"): fica "Marcelo M.", do mesmo jeito que o site encurta
-- os nomes em Talentos e nas conversas (privado.nome_curto, migração 20261118120000, que continua igual)
create or replace function privado.nome_do_responsavel(p_nome text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(privado.nome_curto(initcap(lower(btrim(coalesce(p_nome, ''))))), '')
$$;
revoke execute on function privado.nome_do_responsavel(text) from public;

create or replace function public.responsaveis_das_contas(p_contas uuid[])
returns table (conta_id uuid, responsavel text)
language sql
stable
security definer
set search_path = ''
as $$
  select i.conta_id, privado.nome_do_responsavel(i.nome)
    from privado.identidades i
   where i.conta_id = any ((coalesce(p_contas, '{}'))[1:100])
     and privado.nome_do_responsavel(i.nome) is not null
$$;
revoke execute on function public.responsaveis_das_contas(uuid[]) from public;
grant execute on function public.responsaveis_das_contas(uuid[]) to anon, authenticated, service_role;

-- 3. -------------------------------------------------------------------------------------------------------------------
create or replace function public.admin_mudar_config_cpf(p_ligado boolean, p_escopo text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_antes boolean;
  v_escopo_antes text;
  n integer := 0;
begin
  perform privado.exigir_admin();
  if p_escopo not in ('pessoa', 'sem_cnpj', 'todas') then
    raise exception 'Escolha para quem vale.' using errcode = '22023';
  end if;
  select c.ligado, c.escopo into v_antes, v_escopo_antes from privado.config_cpf c where c.id;
  update privado.config_cpf c
     set ligado = coalesce(p_ligado, false), escopo = p_escopo, atualizado_em = now(),
         ligado_em = case when coalesce(p_ligado, false) and not coalesce(v_antes, false) then now() else c.ligado_em end
   where c.id;
  -- ligou agora, ou mudou para quem vale com ela ligada: quem tem vaga no ar e passou a precisar recebe o pedido no
  -- sino (as vagas no ar continuam), no máximo um por mês para cada conta
  if coalesce(p_ligado, false) and (not coalesce(v_antes, false) or v_escopo_antes is distinct from p_escopo) then
    insert into public.notificacoes (destinatario_id, tipo, texto, link)
    select distinct a.autor_id, 'mensagem_equipe',
           'Novidade no Publike: as vagas agora mostram quem as publicou, com o CPF conferido na Receita. O candidato vê "Publicado por" com o seu nome e se candidata com mais confiança, e ninguém publica em nome da sua conta sem ficar identificado. Suas vagas continuam no ar. Para publicar, mudar a vaga ou responder os candidatos, confirme o seu CPF: é uma vez só, leva 1 minuto e o número nunca aparece.',
           '/perfil/conferir?next=%2Fpainel'
      from public.anuncios a
     where a.tipo = 'vaga' and a.status = 'ativo' and privado.precisa_conferir_cpf(a.autor_id)
       and not exists (select 1 from public.notificacoes x
                        where x.destinatario_id = a.autor_id and x.tipo = 'mensagem_equipe'
                          and x.link like '/perfil/conferir%' and x.criado_em > now() - interval '30 days');
    get diagnostics n = row_count;
  end if;
  return jsonb_build_object('ok', true, 'avisadas', n);
end
$$;

-- 4. -------------------------------------------------------------------------------------------------------------------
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
    -- como a vaga mostra: "Publicado por Marcelo M."
    'nome_curto', privado.nome_do_responsavel(i.nome),
    'conferido_em', i.conferido_em,
    'tipo', v_perfil.tipo,
    'tem_cnpj', v_perfil.cnpj is not null,
    -- quem contrata (o aviso do painel): tem ou teve vaga
    'tem_vaga', exists (select 1 from public.anuncios a
                         where a.autor_id = v_conta and a.tipo = 'vaga' and a.status <> 'removido'));
end
$$;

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
    'no_ar_todas', (select count(distinct a.autor_id) from public.anuncios a
                     where a.tipo = 'vaga' and a.status = 'ativo'
                       and not exists (select 1 from privado.identidades i where i.conta_id = a.autor_id)),
    'tentativas_7d', coalesce((select jsonb_object_agg(t.resultado, t.n)
                                 from (select x.resultado, count(*) n from privado.conferencias_cpf x
                                        where x.criado_em > now() - interval '7 days' group by 1) t), '{}'::jsonb),
    'ultimas', coalesce((select jsonb_agg(jsonb_build_object(
                                  'quando', x.criado_em, 'resultado', x.resultado, 'conta_id', x.conta_id,
                                  'motivo', x.motivo,
                                  'nome', (select p.nome from public.perfis p where p.id = x.conta_id))
                                order by x.criado_em desc)
                           from (select * from privado.conferencias_cpf y order by y.criado_em desc limit 30) x), '[]'::jsonb));
end
$$;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271101120000_responsavel_da_vaga');
