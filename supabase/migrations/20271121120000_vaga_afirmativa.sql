-- Vaga afirmativa e natureza da atividade (02/12/2026, Marcelo: "o anunciante quando citar algo discriminatório, seja
-- barrado, e homem ou mulher, masculino ou feminino, exigir que coloque vaga afirmativa, seria um aceite da empresa
-- para qualquer alegação jurídica"). As regras do que barra e do que pede a escolha ficam em src/lib/exigencias.ts;
-- aqui:
-- 1. Os campos da vaga: afirmativa (o grupo) e natureza_da_atividade (a justificativa da empresa).
-- 2. O aceite guardado (privado.aceites_da_vaga): a vaga, a conta, quem aceitou, quando, o grupo ou a justificativa e
--    o texto aceito, inteiro. Fica mesmo se a vaga for apagada.
-- 3. A vaga com a natureza da atividade vai para a equipe (em análise) antes de ir ao ar, e de novo quando o título ou a
--    descrição mudam; a moderação libera.
-- 4. A revisão da IA também na vaga nova que a equipe publica em nome de uma empresa. Até aqui, o admin pulava a IA em
--    tudo: 38 das 99 vagas no ar nunca foram revisadas, entre elas "Motorista de rodotrem (Para homens)". Só a correção
--    do admin ou da moderação numa vaga que já existe continua sem voltar para a IA.
-- 5. As vagas no ar que nunca passaram pela IA entram na fila.
-- 6. A IA da revisão e a página da vaga recebem os dois campos novos.

-- 1. os campos --------------------------------------------------------------------------------------------------

alter table public.anuncios add column if not exists afirmativa text;
alter table public.anuncios add column if not exists natureza_da_atividade text;
-- quem publica escolhe pelo formulário (o aceite fica guardado pelo gatilho abaixo)
grant insert (afirmativa, natureza_da_atividade), update (afirmativa, natureza_da_atividade)
  on public.anuncios to authenticated;

alter table public.anuncios drop constraint if exists anuncios_afirmativa_valida;
alter table public.anuncios add constraint anuncios_afirmativa_valida check (
  afirmativa is null
  or (tipo = 'vaga' and afirmativa in ('mulheres', 'pessoas_negras', 'pessoas_50_mais', 'lgbtqia', 'pessoas_trans'))
);
alter table public.anuncios drop constraint if exists anuncios_natureza_valida;
alter table public.anuncios add constraint anuncios_natureza_valida check (
  natureza_da_atividade is null
  or (tipo = 'vaga' and char_length(btrim(natureza_da_atividade)) between 20 and 400)
);

comment on column public.anuncios.afirmativa is
  'Vaga afirmativa: o grupo (mulheres, pessoas_negras, pessoas_50_mais, lgbtqia, pessoas_trans), declarado pela empresa com o aceite (privado.aceites_da_vaga).';
comment on column public.anuncios.natureza_da_atividade is
  'A natureza da atividade exige o que a vaga diz (sexo ou grupo): a justificativa da empresa, com o aceite. A equipe confere antes de ir ao ar.';

-- 2. o aceite ---------------------------------------------------------------------------------------------------

create table if not exists privado.aceites_da_vaga (
  id bigint generated always as identity primary key,
  anuncio_id uuid references public.anuncios (id) on delete set null,
  -- a conta da vaga e quem aceitou (a pessoa que entrou; null quando foi o servidor)
  autor_id uuid,
  perfil_id uuid,
  titulo text not null,
  tipo text not null check (tipo in ('afirmativa', 'natureza')),
  grupo text,
  justificativa text,
  versao text not null,
  texto text not null,
  criado_em timestamptz not null default now()
);
create index if not exists aceites_da_vaga_anuncio on privado.aceites_da_vaga (anuncio_id, criado_em desc);
alter table privado.aceites_da_vaga enable row level security;
revoke all on privado.aceites_da_vaga from public, anon, authenticated;

-- o texto do aceite, igual ao de src/lib/exigencias.ts (textoDoAceite); scripts/testar-exigencias.ts confere
create or replace function privado.texto_do_aceite_da_vaga(p_tipo text, p_grupo text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_tipo = 'afirmativa' and p_grupo = 'mulheres' then
      'Declaro que esta é uma vaga afirmativa para mulheres, criada para ampliar o acesso desse grupo ao trabalho. ' ||
      'Assumo toda a responsabilidade por ela, inclusive por qualquer reclamação ou processo, e o Publike só publica ' ||
      'o anúncio.'
    when p_tipo = 'afirmativa' and p_grupo = 'pessoas_negras' then
      'Declaro que esta é uma vaga afirmativa para pessoas negras, criada para ampliar o acesso desse grupo ao ' ||
      'trabalho. Assumo toda a responsabilidade por ela, inclusive por qualquer reclamação ou processo, e o Publike ' ||
      'só publica o anúncio.'
    when p_tipo = 'afirmativa' and p_grupo = 'pessoas_50_mais' then
      'Declaro que esta é uma vaga afirmativa para pessoas com 50 anos ou mais, criada para ampliar o acesso desse ' ||
      'grupo ao trabalho. Assumo toda a responsabilidade por ela, inclusive por qualquer reclamação ou processo, e o ' ||
      'Publike só publica o anúncio.'
    when p_tipo = 'afirmativa' and p_grupo = 'lgbtqia' then
      'Declaro que esta é uma vaga afirmativa para pessoas LGBTQIA+, criada para ampliar o acesso desse grupo ao ' ||
      'trabalho. Assumo toda a responsabilidade por ela, inclusive por qualquer reclamação ou processo, e o Publike ' ||
      'só publica o anúncio.'
    when p_tipo = 'afirmativa' and p_grupo = 'pessoas_trans' then
      'Declaro que esta é uma vaga afirmativa para pessoas trans e travestis, criada para ampliar o acesso desse ' ||
      'grupo ao trabalho. Assumo toda a responsabilidade por ela, inclusive por qualquer reclamação ou processo, e o ' ||
      'Publike só publica o anúncio.'
    when p_tipo = 'natureza' then
      'Declaro que a natureza da atividade exige o que está no anúncio, pelo motivo que escrevi. Assumo toda a ' ||
      'responsabilidade por essa exigência, inclusive por qualquer reclamação ou processo, e o Publike só publica o ' ||
      'anúncio, depois de a equipe conferir.'
  end
$$;

-- cada declaração nova (ou mudada) da vaga guarda o aceite, com quem estava no site
create or replace function privado.guardar_aceite_da_vaga()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.afirmativa is not null and (tg_op = 'INSERT' or new.afirmativa is distinct from old.afirmativa) then
    insert into privado.aceites_da_vaga (anuncio_id, autor_id, perfil_id, titulo, tipo, grupo, versao, texto)
    values (new.id, new.autor_id, (select auth.uid()), new.titulo, 'afirmativa', new.afirmativa, 'v1',
            privado.texto_do_aceite_da_vaga('afirmativa', new.afirmativa));
  end if;
  if new.natureza_da_atividade is not null
     and (tg_op = 'INSERT' or new.natureza_da_atividade is distinct from old.natureza_da_atividade) then
    insert into privado.aceites_da_vaga (anuncio_id, autor_id, perfil_id, titulo, tipo, justificativa, versao, texto)
    values (new.id, new.autor_id, (select auth.uid()), new.titulo, 'natureza', new.natureza_da_atividade, 'v1',
            privado.texto_do_aceite_da_vaga('natureza', null));
  end if;
  return null;
end
$$;

drop trigger if exists anuncios_aceite_da_vaga on public.anuncios;
create trigger anuncios_aceite_da_vaga
  after insert or update of afirmativa, natureza_da_atividade on public.anuncios
  for each row execute function privado.guardar_aceite_da_vaga();

-- os aceites de uma vaga, para a equipe (Admin › Anúncios)
create or replace function public.admin_aceites_da_vaga(p_anuncio uuid)
returns table (
  tipo text, grupo text, justificativa text, versao text, texto text, quem text, quem_id uuid, criado_em timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (privado.eh_admin() or public.eh_moderador()) then
    raise exception 'Só a equipe do Publike vê os aceites.' using errcode = '42501';
  end if;
  return query
    select a.tipo, a.grupo, a.justificativa, a.versao, a.texto, p.nome, a.perfil_id, a.criado_em
      from privado.aceites_da_vaga a
      left join public.perfis p on p.id = a.perfil_id
     where a.anuncio_id = p_anuncio
     order by a.criado_em desc
     limit 20;
end
$$;
revoke execute on function public.admin_aceites_da_vaga(uuid) from public, anon;
grant execute on function public.admin_aceites_da_vaga(uuid) to authenticated;

-- 3. a natureza da atividade vai para a equipe ---------------------------------------------------------------------

-- roda depois de anuncios_antes_de_salvar (a ordem dos gatilhos é a do nome), que põe toda vaga nova no ar: a vaga com
-- a natureza da atividade nova (ou mudada) fica em análise, e a moderação libera (volta para o status de antes). Mudou
-- o título ou a descrição da vaga com a natureza, volta para a equipe: ela conferiu o texto de antes
create or replace function privado.natureza_da_vaga_para_a_equipe()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  usuario uuid := (select auth.uid());
begin
  if new.tipo <> 'vaga' or new.natureza_da_atividade is null then
    return new;
  end if;
  if coalesce(current_setting('publike.sistema', true), '') = 'on' then
    return new;
  end if;
  if tg_op = 'UPDATE'
     and new.natureza_da_atividade is not distinct from old.natureza_da_atividade
     and new.titulo is not distinct from old.titulo
     and new.descricao is not distinct from old.descricao then
    return new;
  end if;
  -- a equipe (admin e moderação) não espera por ela mesma
  if privado.eh_admin() or (usuario is not null and public.eh_moderador()) then
    return new;
  end if;
  new.status_anterior := case
    when tg_op = 'INSERT' then 'ativo'
    when old.status in ('em_analise', 'removido') then old.status_anterior
    else old.status
  end;
  new.status := 'em_analise';
  return new;
end
$$;

drop trigger if exists anuncios_zz_natureza on public.anuncios;
create trigger anuncios_zz_natureza
  before insert or update of natureza_da_atividade, titulo, descricao on public.anuncios
  for each row execute function privado.natureza_da_vaga_para_a_equipe();

-- 4. a revisão da IA também na vaga nova da equipe -----------------------------------------------------------------

create or replace function privado.anuncio_para_revisao_ia()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  usuario uuid := (select auth.uid());
begin
  if not coalesce((select c.ia_moderacao from public.config_site c limit 1), false) then
    return null;
  end if;
  if coalesce(current_setting('publike.sistema', true), '') = 'on' then
    return null;
  end if;
  if new.status in ('em_analise', 'removido') then
    return null;
  end if;
  -- a correção feita pelo admin ou pela moderação numa vaga que já existe não volta para a IA; a vaga nova que a
  -- equipe publica em nome de uma empresa passa por ela como qualquer outra (migração 20271121120000)
  if tg_op = 'UPDATE'
     and (privado.eh_admin() or (usuario is not null and usuario <> new.autor_id and public.eh_moderador())) then
    return null;
  end if;
  if tg_op = 'UPDATE' and privado.conteudo_revisado(new) = privado.conteudo_revisado(old) then
    return null;
  end if;
  insert into privado.fila_ia (anuncio_id) values (new.id)
  on conflict (anuncio_id) do update
    set status = 'pendente', tentativas = 0, criado_em = now(), tentar_depois = now();
  return null;
exception
  when others then
    raise warning 'Publike: anúncio % não entrou na fila da IA (%).', new.id, sqlerrm;
    return null;
end
$$;

-- o texto que a IA revisa inclui a vaga afirmativa e a natureza da atividade (nulas, o md5 de antes não muda)
create or replace function privado.conteudo_revisado(a public.anuncios)
returns text
language sql
immutable
set search_path = ''
as $$
  select md5(concat_ws(chr(31), a.tipo, a.titulo, a.descricao, a.categoria, a.regime, a.pagamento_valor::text,
                       a.pagamento_unidade, a.beneficios, a.horario, a.vagas::text, a.oficio,
                       array_to_string(a.fotos, ','), a.contratante, a.contratante_confidencial::text,
                       nullif(a.ganhos_extras::text, '[]'), a.afirmativa, a.natureza_da_atividade))
$$;

drop trigger if exists anuncios_revisao_ia on public.anuncios;
create trigger anuncios_revisao_ia
  after insert or update of titulo, descricao, categoria, regime, pagamento_valor, pagamento_unidade,
                            beneficios, horario, vagas, oficio, fotos, contratante, contratante_confidencial,
                            ganhos_extras, afirmativa, natureza_da_atividade
  on public.anuncios
  for each row execute function privado.anuncio_para_revisao_ia();

-- 5. as vagas no ar que nunca passaram pela IA ----------------------------------------------------------------------

insert into privado.fila_ia (anuncio_id)
select a.id
  from public.anuncios a
 where a.status = 'ativo'
   and a.expira_em > now()
   and coalesce((select c.ia_moderacao from public.config_site c limit 1), false)
   and not exists (select 1 from public.moderacao_ia m where m.anuncio_id = a.id)
on conflict (anuncio_id) do nothing;

-- 6. a IA e a página da vaga recebem os campos novos ------------------------------------------------------------------

drop function if exists public.servidor_pegar_revisoes_ia(text, integer);
create function public.servidor_pegar_revisoes_ia(p_chave text, p_limite integer default 5)
returns table (
  anuncio_id uuid, versao text, tipo text, titulo text, descricao text, categoria text, regime text,
  pagamento_valor numeric, pagamento_unidade text, beneficios text, horario text, vagas smallint, cidade text,
  bairro text, autor_tipo text, modelo text, oficio text, fotos text[], contratante text,
  contratante_confidencial boolean, ganhos_extras jsonb, afirmativa text, natureza_da_atividade text
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform privado.exigir_servidor(p_chave);
  -- revisões que travaram três vezes: ficam registradas como erro (e aparecem para a moderação)
  with esgotadas as (
    delete from privado.fila_ia f
     where f.status = 'revisando' and f.tentar_depois <= now() and f.tentativas >= 3
    returning f.anuncio_id
  )
  insert into public.moderacao_ia (anuncio_id, decisao, explicacao)
  select e.anuncio_id, 'erro', 'A revisão não terminou depois de três tentativas.' from esgotadas e;

  return query
  with escolhidos as (
    select f.anuncio_id from privado.fila_ia f
     where f.tentar_depois <= now() and (f.status = 'pendente' or f.tentativas < 3)
     order by f.criado_em
     limit least(greatest(coalesce(p_limite, 5), 1), 20)
     for update skip locked
  ), marcados as (
    update privado.fila_ia f
       set status = 'revisando', tentativas = f.tentativas + 1, tentar_depois = now() + interval '5 minutes'
      from escolhidos e
     where f.anuncio_id = e.anuncio_id
    returning f.anuncio_id
  )
  select a.id, privado.conteudo_revisado(a), a.tipo, a.titulo, a.descricao, a.categoria, a.regime, a.pagamento_valor,
         a.pagamento_unidade, a.beneficios, a.horario, a.vagas, a.cidade, a.bairro, p.tipo, c.ia_modelo,
         a.oficio, a.fotos, a.contratante, a.contratante_confidencial, a.ganhos_extras, a.afirmativa,
         a.natureza_da_atividade
    from marcados m
    join public.anuncios a on a.id = m.anuncio_id
    join public.perfis p on p.id = a.autor_id
    cross join public.config_site c;
end
$$;
revoke execute on function public.servidor_pegar_revisoes_ia(text, integer) from public;
grant execute on function public.servidor_pegar_revisoes_ia(text, integer) to anon, authenticated, service_role;

drop function if exists public.obter_anuncio(uuid);
create function public.obter_anuncio(p_id uuid)
 RETURNS TABLE(id uuid, autor_id uuid, tipo text, titulo text, descricao text, categoria text, regime text, pagamento_valor numeric, pagamento_unidade text, beneficios text, horario text, vagas smallint, cidade text, bairro text, lat double precision, lng double precision, status text, criado_em timestamp with time zone, atualizado_em timestamp with time zone, expira_em timestamp with time zone, autor_nome text, autor_tipo text, autor_foto text, autor_verificado boolean, autor_desde timestamp with time zone, minha_curtida text, minha_mensagem text, oficio text, fotos text[], atende text[], pede_curriculo boolean, contratante text, contratante_confidencial boolean, autor_cnpj text, cep text, endereco text, local_exato boolean, pagamento_ate numeric, comissao boolean, beneficios_lista text[], escolaridade_minima text, experiencia text, cnh text, jornada text, modelo text, pcd text, perguntas jsonb, beneficios_extras text[], horario_detalhe jsonb, minhas_respostas jsonb, contato_direto boolean, preenchida_em timestamp with time zone, prazo_dias smallint, ganhos_extras jsonb, candidatura text, link_candidatura text, estagio jsonb, afirmativa text, natureza_da_atividade text)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'extensions'
AS $$
  select a.id, a.autor_id, a.tipo, a.titulo, a.descricao, a.categoria, a.regime,
         a.pagamento_valor, a.pagamento_unidade, a.beneficios, a.horario, a.vagas,
         a.cidade, a.bairro,
         round(st_y(a.local::geometry)::numeric, 5)::double precision,
         round(st_x(a.local::geometry)::numeric, 5)::double precision,
         a.status, a.criado_em, a.atualizado_em, a.expira_em,
         p.nome, p.tipo, p.foto, p.verificado, p.criado_em,
         c.status, c.mensagem,
         a.oficio, a.fotos, a.atende, a.pede_curriculo,
         a.contratante, a.contratante_confidencial, p.cnpj,
         a.cep, a.endereco, a.local_exato,
         a.pagamento_ate, a.comissao, a.beneficios_lista, a.escolaridade_minima, a.experiencia, a.cnh,
         a.jornada, a.modelo, a.pcd,
         a.perguntas, a.beneficios_extras, a.horario_detalhe, c.respostas, a.contato_direto,
         a.preenchida_em, a.prazo_dias, a.ganhos_extras, a.candidatura, a.link_candidatura, a.estagio,
         a.afirmativa, a.natureza_da_atividade
    from public.anuncios a
    join public.perfis p on p.id = a.autor_id
    left join public.curtidas c on c.anuncio_id = a.id and c.perfil_id = auth.uid()
   where a.id = p_id
$$
;
revoke execute on function public.obter_anuncio(uuid) from public;
grant execute on function public.obter_anuncio(uuid) to anon, authenticated, service_role;

select privado.migracao_aplicada('20271121120000_vaga_afirmativa');
