-- Achar a empresa e o e-mail às empresas com imagem (16/12/2026). Marcelo: "precisava de uma maneira de buscar o
-- telefone de quem tem vaga mais facilmente, fora do instagram apenas" e, na tela do E-mail às empresas, "faz e
-- melhore esse texto, coloque link do app, do instagram e do whatsapp", "com imagem".
--   * o texto novo dos dois e-mails (o de sempre e o de quem anunciou vaga), só onde ainda está o texto que nasceu com
--     as migrações 20270722120000 e 20270814120000; a imagem, o WhatsApp, o Instagram e o app entram pelo site
--     (montarEmailEmpresas, src/lib/email-empresas.ts);
--   * Admin › Achar a empresa: o nome (ou o CNPJ) na Base da Receita, com o telefone, o e-mail e o endereço. O telefone
--     e o e-mail que aparecem em várias empresas (quase sempre os da contabilidade) vêm com quantas são;
--   * quem foi chamado pelo WhatsApp de quem olha a tela (privado.achar_empresa_chamadas).
-- Pode rodar de novo.

-- 1. o texto dos e-mails ---------------------------------------------------------------------------------------------

alter table privado.email_empresas alter column assunto set default 'Podemos publicar as vagas da {empresa}?';
alter table privado.email_empresas alter column texto set default 'Olá! Tudo bem?

Sou o Marcelo, do Publike, o site de vagas de Goiânia e Anápolis em que quem procura trabalho perto de casa curte a vaga e a empresa escolhe com quem conversar.

Podemos publicar as vagas da {empresa} no Publike? É de graça, sem plano e sem limite de candidatos. Se vocês já usam a Gupy ou outro site, a vaga entra com o link da candidatura de vocês, e o processo continua o mesmo.

Para autorizar, toque no botão abaixo. Se tiver alguma dúvida, é só responder este e-mail.';
alter table privado.email_empresas
  alter column assunto_vagas set default '{empresa}: podemos publicar a vaga de {vaga}?';
alter table privado.email_empresas alter column texto_vagas set default 'Olá! Tudo bem?

Vi a vaga de {vaga} que vocês divulgaram{onde}. Sou o Marcelo, do Publike, o site de vagas de Goiânia e Anápolis em que quem procura trabalho perto de casa curte a vaga e a empresa escolhe com quem conversar.

Podemos publicar essa vaga no Publike? É de graça, sem plano e sem limite de candidatos. Se a candidatura é no site de vocês, a vaga entra com esse link, e o processo continua o mesmo.

Para autorizar, toque no botão abaixo. Se tiver alguma dúvida, é só responder este e-mail.';

-- o texto de antes vira o novo; o que o Admin escreveu fica (o md5 é o do texto que nasceu com a migração)
update privado.email_empresas
   set assunto = 'Podemos publicar as vagas da {empresa}?', atualizado_em = now(), atualizado_por = null
 where assunto = 'Vagas da {empresa} no Publike, de graça';
update privado.email_empresas
   set texto = 'Olá! Tudo bem?

Sou o Marcelo, do Publike, o site de vagas de Goiânia e Anápolis em que quem procura trabalho perto de casa curte a vaga e a empresa escolhe com quem conversar.

Podemos publicar as vagas da {empresa} no Publike? É de graça, sem plano e sem limite de candidatos. Se vocês já usam a Gupy ou outro site, a vaga entra com o link da candidatura de vocês, e o processo continua o mesmo.

Para autorizar, toque no botão abaixo. Se tiver alguma dúvida, é só responder este e-mail.',
       atualizado_em = now(), atualizado_por = null
 where md5(texto) = 'e3cd3d840a0c2e187f3ad0c635261ed9';
update privado.email_empresas
   set assunto_vagas = '{empresa}: podemos publicar a vaga de {vaga}?', atualizado_em = now(), atualizado_por = null
 where assunto_vagas = '{empresa}: a vaga de {vaga} no Publike, de graça';
-- o de antes ainda tinha o WhatsApp sem o 9, "(62) 8477-1907"; o número agora vem pelo site, com o link
update privado.email_empresas
   set texto_vagas = 'Olá! Tudo bem?

Vi a vaga de {vaga} que vocês divulgaram{onde}. Sou o Marcelo, do Publike, o site de vagas de Goiânia e Anápolis em que quem procura trabalho perto de casa curte a vaga e a empresa escolhe com quem conversar.

Podemos publicar essa vaga no Publike? É de graça, sem plano e sem limite de candidatos. Se a candidatura é no site de vocês, a vaga entra com esse link, e o processo continua o mesmo.

Para autorizar, toque no botão abaixo. Se tiver alguma dúvida, é só responder este e-mail.',
       atualizado_em = now(), atualizado_por = null
 where md5(texto_vagas) = 'c43651fc7fdb83a5ca77874923f2e78b';

-- 2. o telefone e o e-mail de várias empresas: contar sem ler a base inteira ----------------------------------------

create index if not exists empresas_receita_telefone_idx on privado.empresas_receita (telefone)
  where situacao = 'ativa' and not mei and telefone is not null;
create index if not exists empresas_receita_email_idx on privado.empresas_receita (email)
  where situacao = 'ativa' and not mei and email is not null;

-- 3. quem foi chamado ------------------------------------------------------------------------------------------------

create table if not exists privado.achar_empresa_chamadas (
  cnpj text primary key check (cnpj ~ '^[0-9A-Z]{12}[0-9]{2}$'),
  vaga text,
  chamado_em timestamptz not null default now(),
  chamado_por uuid
);
alter table privado.achar_empresa_chamadas enable row level security;
revoke all on privado.achar_empresa_chamadas from public, anon, authenticated;

-- 4. a busca ---------------------------------------------------------------------------------------------------------

-- o nome (do jeito da coluna busca: sem acento, minúsculas, o resto vira espaço) ou o CNPJ (inteiro ou a raiz), sem o
-- MEI; no máximo 40. Devolve {linhas: [...]}, cada uma com o telefone e o e-mail, quantas empresas (raízes de CNPJ)
-- têm o mesmo telefone ou o mesmo e-mail, a situação do e-mail no E-mail às empresas, a conta do Publike com esse CNPJ
-- (ou a mesma raiz) e a chamada.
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
         and (case when length(v_doc) = 14 then e.cnpj = v_doc else e.cnpj_basico = v_doc end)
       order by e.matriz desc, e.cnpj
       limit v_limite);
  elsif length(v_nome) >= 3 then
    -- o like e o <% (nome parecido, com erro de digitação) usam o índice de trigramas da busca
    v_cnpjs := array(
      select e.cnpj
        from privado.empresas_receita e
       where e.situacao = 'ativa' and not e.mei
         and (v_cidade is null or e.cidade = v_cidade)
         and (e.busca like '%' || v_nome || '%' or v_nome operator(extensions.<%) e.busca)
       order by (e.busca like v_nome || '%') desc, (e.busca like '%' || v_nome || '%') desc,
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
           -- por que o e-mail não sai pelo E-mail às empresas (nulo: pode sair)
           'email_bloqueio', case
             when a.email is null then null
             when not privado.email_empresas_valido(a.email) then 'invalido'
             when privado.email_empresas_pessoal(a.email) then 'pessoal'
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

-- abriu o WhatsApp (ou copiou a mensagem) para a empresa: guarda a hora e a vaga, para a busca mostrar "chamada em"
create or replace function public.equipe_achar_empresa_chamei(p_cnpj text, p_vaga text default null)
returns timestamptz
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_quando timestamptz;
begin
  if not (privado.eh_admin() or privado.equipe_publike()) then
    raise exception 'Só a equipe do Publike.' using errcode = '42501';
  end if;
  if not exists (select 1 from privado.empresas_receita e where e.cnpj = p_cnpj) then
    raise exception 'Este CNPJ não está na Base da Receita.' using errcode = '22023';
  end if;
  insert into privado.achar_empresa_chamadas as t (cnpj, vaga, chamado_em, chamado_por)
  values (p_cnpj, nullif(left(btrim(coalesce(p_vaga, '')), 80), ''), now(), auth.uid())
  on conflict (cnpj) do update
    set vaga = coalesce(excluded.vaga, t.vaga), chamado_em = excluded.chamado_em, chamado_por = excluded.chamado_por
  returning t.chamado_em into v_quando;
  return v_quando;
end
$$;
revoke execute on function public.equipe_achar_empresa_chamei(text, text) from public, anon;
grant execute on function public.equipe_achar_empresa_chamei(text, text) to authenticated, service_role;

-- 5. a tela no site no ar (só a equipe publike.org) -------------------------------------------------------------------
insert into privado.telas_do_admin (rota, somente_publike) values ('/admin/achar-empresa', true)
on conflict (rota) do nothing;

select privado.migracao_aplicada('20280121120000_achar_empresa_e_email_com_imagem');
