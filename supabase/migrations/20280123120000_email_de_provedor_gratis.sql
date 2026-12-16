-- O e-mail do gmail e do hotmail também é de empresa (16/12/2026). Marcelo, na tela Achar a empresa, com um
-- restaurante de Goiânia que tem o e-mail no hotmail: "empresas pequenas dificilmente tem domínio de email, entao os
-- e-mails nao sao pessoais". O "Quem anunciou vaga" do E-mail às empresas (e o "Mandar o e-mail" do Achar a empresa)
-- deixa de recusar o e-mail de provedor grátis; os outros públicos já mandavam para ele. Continuam valendo o endereço
-- que não serve, quem pediu para não receber, o endereço que voltou e cada endereço uma vez só, no limite do dia.
-- privado.email_empresas_pessoal continua no selo com base (lá, o domínio próprio conta).
-- Pode rodar de novo.

-- 1. pôr na fila: sem a recusa do e-mail pessoal ----------------------------------------------------------------------
create or replace function public.admin_email_empresas_vaga_por(
  p_nome text, p_email text, p_vaga text, p_onde text, p_link text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_nome text := left(btrim(coalesce(p_nome, '')), 120);
  v_vaga text := left(btrim(coalesce(p_vaga, '')), 80);
  v_onde text := nullif(left(btrim(coalesce(p_onde, '')), 60), '');
  v_link text := nullif(left(btrim(coalesce(p_link, '')), 300), '');
  v_antes privado.email_empresas_envios;
begin
  perform privado.exigir_equipe_email_empresas();
  if v_nome = '' then
    return jsonb_build_object('ok', false, 'erro', 'Escreva o nome da empresa.');
  end if;
  if v_vaga = '' then
    return jsonb_build_object('ok', false, 'erro', 'Escreva o cargo da vaga (por exemplo, auxiliar de cozinha).');
  end if;
  if not privado.email_empresas_valido(v_email) then
    return jsonb_build_object('ok', false, 'erro', 'Confira o e-mail.');
  end if;
  if exists (select 1 from privado.email_empresas_sair s where s.email = v_email) then
    return jsonb_build_object('ok', false, 'erro', 'Este endereço pediu para não receber.');
  end if;
  if exists (select 1 from privado.email_empresas_ruins r where r.email = v_email) then
    return jsonb_build_object('ok', false, 'erro', 'Este endereço já se mostrou ruim (não existe ou voltou).');
  end if;
  select * into v_antes from privado.email_empresas_envios e where lower(btrim(e.email)) = v_email;
  if found then
    return jsonb_build_object('ok', false, 'erro',
      case when v_antes.situacao = 'na_fila' then 'Este endereço já está na fila.'
           else 'Este endereço já recebeu o e-mail do Publike'
                || coalesce(' em ' || to_char(v_antes.enviado_em at time zone 'America/Sao_Paulo', 'DD/MM'), '')
                || ': cada endereço recebe uma vez só.' end);
  end if;
  insert into privado.email_empresas_envios (publico, nome, email, prioridade, vaga, onde, link_vaga, posto_por)
  values ('vagas', v_nome, v_email, 40, v_vaga, v_onde, v_link, (select auth.uid()));
  perform privado.registrar('email_empresas_vaga', 'config', v_email, 'E-mail às empresas',
                            jsonb_build_object('empresa', v_nome, 'vaga', v_vaga, 'onde', v_onde));
  return jsonb_build_object('ok', true, 'mensagem', v_nome || ' entrou na fila.');
end
$$;
revoke execute on function public.admin_email_empresas_vaga_por(text, text, text, text, text) from public, anon;
grant execute on function public.admin_email_empresas_vaga_por(text, text, text, text, text)
  to authenticated, service_role;

-- 2. a busca do Achar a empresa: o e-mail do gmail e do hotmail pode sair ---------------------------------------------
create or replace function public.equipe_achar_empresa(p_texto text, p_cidade text default null,
                                                       p_limite integer default 20)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_texto text := btrim(coalesce(p_texto, ''));
  v_doc text := upper(regexp_replace(btrim(coalesce(p_texto, '')), '[^0-9A-Za-z]', '', 'g'));
  v_nome text := btrim(regexp_replace(lower(public.sem_acento(btrim(coalesce(p_texto, '')))), '[^a-z0-9]+', ' ', 'g'));
  v_cidade text := nullif(btrim(coalesce(p_cidade, '')), '');
  v_limite integer := least(greatest(coalesce(p_limite, 20), 1), 40);
  v_cnpjs text[];
  v_raizes text[] := '{}';
  v_r jsonb;
begin
  if not (privado.eh_admin() or privado.equipe_publike()) then
    raise exception 'Só a equipe do Publike.' using errcode = '42501';
  end if;
  -- o CNPJ inteiro (desde 2026 pode ter letras) ou a raiz, com ou sem a pontuação (como buscar_empresas_receita)
  if (v_doc ~ '^[0-9A-Z]{12}[0-9]{2}$' and substr(v_doc, 1, 12) ~ '[0-9]' and v_texto ~ '^[0-9A-Za-z./ -]+$'
      and v_texto ~ '[0-9]{2}')
     or (v_doc ~ '^[0-9]{8}$' and v_texto ~ '^[0-9. ]+$') then
    v_cnpjs := array(
      select e.cnpj
        from privado.empresas_receita e
       where e.situacao = 'ativa' and not e.mei
         -- a raiz (as unidades da empresa) respeita a cidade e mostra até 40
         and (case when length(v_doc) = 14 then e.cnpj = v_doc
                   else e.cnpj_basico = v_doc and (v_cidade is null or e.cidade = v_cidade) end)
       order by e.matriz desc, e.cidade, e.bairro, e.cnpj
       limit case when length(v_doc) = 14 then v_limite else 40 end);
  elsif length(v_nome) >= 3 then
    -- a rede: as raízes de CNPJ com o nome inteiro (a palavra, não um pedaço dela). As unidades delas entram também,
    -- mesmo com outro nome (as lojas do Assaí estão como Sendas Distribuidora). Com mais de 5 raízes, o nome é comum
    -- demais e ninguém entra por ele.
    v_raizes := array(
      select distinct e.cnpj_basico
        from privado.empresas_receita e
       where e.situacao = 'ativa' and not e.mei
         and e.busca like '%' || v_nome || '%'
         and ' ' || e.busca || ' ' like '% ' || v_nome || ' %'
       limit 6);
    if cardinality(v_raizes) > 5 then
      v_raizes := '{}';
    end if;
    -- o like e o <% (nome parecido, com erro de digitação) usam o índice de trigramas da busca; a raiz, o índice dela.
    -- Primeiro quem começa com o nome, depois o nome inteiro, as unidades da rede, o pedaço e o parecido.
    v_cnpjs := array(
      select e.cnpj
        from privado.empresas_receita e
       where e.situacao = 'ativa' and not e.mei
         and (v_cidade is null or e.cidade = v_cidade)
         and (e.busca like '%' || v_nome || '%' or v_nome operator(extensions.<%) e.busca
              or e.cnpj_basico = any(v_raizes))
       order by (e.busca like v_nome || '%') desc, (' ' || e.busca || ' ' like '% ' || v_nome || ' %') desc,
                (e.cnpj_basico = any(v_raizes)) desc, (e.busca like '%' || v_nome || '%') desc,
                extensions.word_similarity(v_nome, e.busca) desc, e.na_praca desc,
                (e.telefone is not null or e.email is not null) desc, e.matriz desc, e.nome, e.cnpj
       limit v_limite);
  else
    return jsonb_build_object('linhas', '[]'::jsonb, 'curta', true);
  end if;

  with achadas as (
    select e.*, o.ordem
      from unnest(v_cnpjs) with ordinality as o (cnpj, ordem)
      join privado.empresas_receita e on e.cnpj = o.cnpj
  ),
  tel as (
    select t.telefone, count(distinct t.cnpj_basico)::integer as raizes
      from privado.empresas_receita t
     where t.situacao = 'ativa' and not t.mei and t.telefone is not null
       and t.telefone in (select a.telefone from achadas a where a.telefone is not null)
     group by t.telefone
  ),
  mail as (
    select t.email, count(distinct t.cnpj_basico)::integer as raizes
      from privado.empresas_receita t
     where t.situacao = 'ativa' and not t.mei and t.email is not null
       and t.email in (select a.email from achadas a where a.email is not null)
     group by t.email
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'cnpj', a.cnpj,
           'raiz', a.cnpj_basico,
           -- as unidades da mesma raiz na base (na cidade escolhida), para a tela abrir as da rede
           'unidades', (select count(*) from privado.empresas_receita u
                         where u.cnpj_basico = a.cnpj_basico and u.situacao = 'ativa' and not u.mei
                           and (v_cidade is null or u.cidade = v_cidade)),
           'nome', a.nome,
           'razao_social', a.razao_social,
           'matriz', a.matriz,
           'porte', a.porte,
           'ramo', r.nome,
           'abertura', a.data_abertura,
           'endereco', nullif(concat_ws(', ', nullif(concat_ws(' ', a.logradouro, a.numero), ''), a.complemento), ''),
           'bairro', a.bairro,
           'cidade', a.cidade,
           'telefone', a.telefone,
           'telefone_de', coalesce(tel.raizes, 0),
           'email', a.email,
           'email_de', coalesce(mail.raizes, 0),
           -- por que o e-mail não sai pelo E-mail às empresas (nulo: pode sair); o do gmail e do hotmail sai
           'email_bloqueio', case
             when a.email is null then null
             when not privado.email_empresas_valido(a.email) then 'invalido'
             when exists (select 1 from privado.email_empresas_sair s where s.email = lower(btrim(a.email)))
               then 'saiu'
             when exists (select 1 from privado.email_empresas_ruins x where x.email = lower(btrim(a.email)))
               then 'ruim'
           end,
           'email_envio', (select jsonb_build_object('situacao', en.situacao,
                                                     'em', coalesce(en.respondeu_em, en.enviado_em, en.criado_em))
                             from privado.email_empresas_envios en
                            where lower(btrim(en.email)) = lower(btrim(a.email))
                            limit 1),
           'conta', (select jsonb_build_object(
                              'id', pf.id, 'nome', pf.nome,
                              'no_ar', (select count(*) from public.anuncios an
                                         where an.autor_id = pf.id and an.tipo = 'vaga' and an.status = 'ativo'
                                           and an.expira_em > now()))
                       from public.perfis pf
                      where pf.cnpj = a.cnpj or left(pf.cnpj, 8) = a.cnpj_basico
                      order by (pf.cnpj = a.cnpj) desc, pf.criado_em
                      limit 1),
           'sem_convite', exists (select 1 from privado.receita_sem_convite sc where sc.cnpj = a.cnpj),
           'chamado_em', ch.chamado_em,
           'chamado_vaga', ch.vaga
         ) order by a.ordem), '[]'::jsonb)
    into v_r
    from achadas a
    left join privado.ramos_do_publike r on r.cnae = a.cnae
    left join tel on tel.telefone = a.telefone
    left join mail on mail.email = a.email
    left join privado.achar_empresa_chamadas ch on ch.cnpj = a.cnpj;

  return jsonb_build_object('linhas', v_r);
end
$$;
revoke execute on function public.equipe_achar_empresa(text, text, integer) from public, anon;
grant execute on function public.equipe_achar_empresa(text, text, integer) to authenticated, service_role;

select privado.migracao_aplicada('20280123120000_email_de_provedor_gratis');
