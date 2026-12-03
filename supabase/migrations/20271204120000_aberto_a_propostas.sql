-- Trabalhando, aberto a propostas (03/12/2026; Marcelo, na tela de Conexões: "as pessoas e empresas que começarem a
-- trabalhar possam cadastrar, atualizar o currículo e continuarem à disposição do mercado para melhores colocações").
-- Pode rodar de novo. Rode depois de 20271203120000_chat_das_curtidas_rapido.sql.
--
-- 1. A opção no currículo: quem já trabalha liga "aberto a propostas" e, na aba Talentos, ganha o selo "Trabalhando ·
--    aberto a propostas". O selo não aparece para a empresa (ou agência) da vaga em que a pessoa disse "Comecei!" pelo
--    Publike. A coluna não é lida direto pela tabela (quem vê os currículos da aba veria a de todo mundo): só pelas
--    funções.
-- 2. O emprego novo no currículo com um toque: depois do "Comecei!", o cargo e a empresa da vaga entram nas
--    experiências como "atual", e a pessoa escolhe se fica aberta a propostas.

alter table public.curriculos add column if not exists aberto_a_propostas boolean not null default false;
alter table public.curriculos add column if not exists aberto_desde timestamptz;

-- A situação da vitrine de quem entrou: tem currículo, está na aba Talentos, está aberta a propostas, e o último
-- "Comecei!" (a vaga, o cargo e a empresa), para a tela de Conexões e a página do emprego novo.
create or replace function public.minha_vitrine()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  conta uuid := (select public.conta_atual());
  cv public.curriculos;
  v_comecei jsonb;
begin
  if conta is null then
    return null;
  end if;
  select * into cv from public.curriculos c where c.perfil_id = conta;
  select jsonb_build_object(
           'anuncio_id', a.id,
           'cargo', a.titulo,
           'empresa', case when coalesce(a.contratante_confidencial, false) then null
                           else coalesce(nullif(btrim(a.contratante), ''), p.nome) end,
           'desde', q.respondida_em,
           'no_curriculo', cv.perfil_id is not null and exists (
             select 1 from jsonb_array_elements(coalesce(cv.experiencias, '[]'::jsonb)) e
              where lower(btrim(e->>'cargo')) = lower(btrim(a.titulo))))
    into v_comecei
    from public.conquistas q
    join public.anuncios a on a.id = q.anuncio_id
    join public.perfis p on p.id = a.autor_id
   where q.perfil_id = conta and q.resposta = 'comecei' and q.empresa is distinct from 'negou'
   order by q.respondida_em desc nulls last
   limit 1;
  return jsonb_build_object(
    'tem_curriculo', cv.perfil_id is not null,
    'na_vitrine', exists (select 1 from public.curriculo_na_vitrine v where v.perfil_id = conta),
    'aberto', coalesce(cv.aberto_a_propostas, false),
    'aberto_desde', cv.aberto_desde,
    'comecei', v_comecei);
end
$$;

-- Liga ou desliga o "aberto a propostas" (só de quem tem currículo). Devolve se ficou ligado; null sem currículo.
create or replace function public.marcar_aberto_a_propostas(p_aberto boolean)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  conta uuid := (select public.conta_atual());
  v_aberto boolean;
begin
  if conta is null then
    raise exception 'Entre na sua conta.' using errcode = '42501';
  end if;
  update public.curriculos c
     set aberto_a_propostas = coalesce(p_aberto, false),
         aberto_desde = case when coalesce(p_aberto, false) then coalesce(c.aberto_desde, now()) end
   where c.perfil_id = conta
  returning c.aberto_a_propostas into v_aberto;
  return v_aberto;
end
$$;

-- Quem, desta lista, está na aba Talentos e aberto a propostas (o selo do cartão). A empresa ou agência da vaga em que
-- a pessoa disse "Comecei!" não vê o selo dela.
create or replace function public.abertos_a_propostas(p_ids uuid[])
returns table (perfil_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select c.perfil_id
    from public.curriculos c
    join public.curriculo_na_vitrine v on v.perfil_id = c.perfil_id
   where c.perfil_id = any ((coalesce(p_ids, '{}'))[1:200])
     and c.aberto_a_propostas
     and not exists (
       select 1 from public.conquistas q join public.anuncios a on a.id = q.anuncio_id
        where q.perfil_id = c.perfil_id and q.resposta = 'comecei' and q.empresa is distinct from 'negou'
          and a.autor_id = (select public.conta_atual()))
$$;

-- O emprego do "Comecei!" no currículo: o cargo e a empresa da vaga entram nas experiências como "atual" (uma vez; se
-- o cargo já está lá, não repete) e, com p_aberto, o "aberto a propostas" muda junto. Sem currículo: 'sem_curriculo'.
create or replace function public.emprego_da_conquista_no_curriculo(p_anuncio uuid, p_aberto boolean default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  conta uuid := (select public.conta_atual());
  q public.conquistas;
  a public.anuncios;
  v_empresa text;
  v_experiencias jsonb;
  v_ja boolean;
begin
  if conta is null then
    raise exception 'Entre na sua conta.' using errcode = '42501';
  end if;
  select * into q from public.conquistas c where c.anuncio_id = p_anuncio and c.perfil_id = conta;
  if not found or q.resposta is distinct from 'comecei' then
    return jsonb_build_object('ok', false, 'erro', 'sem_conquista');
  end if;
  select experiencias into v_experiencias from public.curriculos c where c.perfil_id = conta for update;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'sem_curriculo');
  end if;
  select * into a from public.anuncios x where x.id = p_anuncio;
  v_empresa := case when coalesce(a.contratante_confidencial, false) then 'Empresa (confidencial)'
                    else coalesce(nullif(btrim(a.contratante), ''),
                                  (select p.nome from public.perfis p where p.id = a.autor_id), 'Empresa') end;
  v_experiencias := coalesce(v_experiencias, '[]'::jsonb);
  v_ja := exists (select 1 from jsonb_array_elements(v_experiencias) e
                   where lower(btrim(e->>'cargo')) = lower(btrim(a.titulo)));
  if not v_ja then
    v_experiencias := jsonb_build_array(jsonb_build_object(
                        'cargo', left(btrim(a.titulo), 80),
                        'onde', left(btrim(v_empresa), 80),
                        'inicio', to_char(coalesce(q.respondida_em, now()) at time zone 'America/Sao_Paulo', 'YYYY-MM'),
                        'fim', null,
                        'atual', true,
                        'descricao', ''))
                      || v_experiencias;
  end if;
  update public.curriculos c
     set experiencias = v_experiencias,
         aberto_a_propostas = coalesce(p_aberto, c.aberto_a_propostas),
         aberto_desde = case when coalesce(p_aberto, c.aberto_a_propostas) then coalesce(c.aberto_desde, now()) end,
         atualizado_em = now()
   where c.perfil_id = conta;
  return jsonb_build_object('ok', true, 'adicionada', not v_ja,
                            'aberto', (select c.aberto_a_propostas from public.curriculos c where c.perfil_id = conta));
end
$$;

revoke execute on function public.minha_vitrine(), public.marcar_aberto_a_propostas(boolean),
  public.abertos_a_propostas(uuid[]), public.emprego_da_conquista_no_curriculo(uuid, boolean) from public, anon;
grant execute on function public.minha_vitrine(), public.marcar_aberto_a_propostas(boolean),
  public.abertos_a_propostas(uuid[]), public.emprego_da_conquista_no_curriculo(uuid, boolean)
  to authenticated, service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271204120000_aberto_a_propostas');
