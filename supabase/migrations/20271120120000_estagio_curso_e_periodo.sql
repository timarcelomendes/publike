-- O estágio pelo estudo: curso e período na vaga e no currículo (02/12/2026; claude/plano-estagio-por-periodo.md).
-- Marcelo, com a cliente da vaga "Estágio em Contabilidade" ("estudantes de Ciências Contábeis do 1º ao 5º período"):
-- "estava aparecendo para ela aquela sugestão de prontos para assumir candidatos já com experiência [...] quando
-- selecionar estágio, se ele tem que ser uma pessoa cursando a partir de algum ano, ou entre períodos [...] tem cursos
-- que são considerados anos, outros são semestres". E "execute", com a ordem sugerida. Pode rodar de novo.
--
-- Em produção (02/12): dos 3 "prontos" da vaga dela, 1 já era formado (pela Lei do Estágio, 11.788/2008, não pode ser
-- estagiário), 1 tinha técnico e só 1 cursava Ciências Contábeis. As outras vagas de estágio pediam o mesmo só no texto
-- ("Direito entre o 4º e o 8º período", "a partir do 2º semestre", "matriculado no Ensino Médio"). E o currículo não
-- tinha o período: dos 330, só 1 dizia ("8º período, trancado").
--
--   1. A vaga de estágio diz quem pode se candidatar (anuncios.estagio): estudante de ensino médio, técnico ou faculdade,
--      os cursos (ou áreas parecidas) e o período ou o ano ("do 1º ao 5º período", "a partir do 2º ano"). Fora do
--      estágio, nada. As vagas de estágio que já existem ganham o requisito do texto delas.
--   2. O currículo diz o que a pessoa estuda agora (curriculos.estudando): o nível, o curso, o período ou o ano (e quando
--      disse: o período avança sozinho a cada semestre, o ano a cada fevereiro) e o turno das aulas. Sem isso, o que o
--      currículo mostra pela metade conta como "talvez estude", sem o período.
--   3. O catálogo dos cursos (privado.cursos_catalogo, o mesmo de src/lib/cursos.ts): "Técnico em Contabilidade" e
--      "Bacharelado em Ciências Contábeis" viram a mesma chave, com a área (para "ou áreas parecidas").
--   4. Na vaga de estágio, os "Prontos para assumir" viram "Estudantes que combinam" (privado.estudantes_da_vaga): quem
--      estuda no nível, no curso e no período pedidos (ou ainda não disse o período), do mais perto para o mais longe.
--      Experiência não é critério e formado não aparece. O mesmo na chamada do painel, na Triagem com IA, e o convite
--      dos prontos pelo WhatsApp não vai para vaga de estágio.
--   5. O requisito chega à página da vaga (obter_anuncio) e o estudo à lista de candidatos e aos talentos.
--   6. As vagas de estágio no ar ganham o requisito do texto delas.
--   7. Os robôs que contam a nota recebem o regime e o estágio da vaga (e o estudo do currículo): as vagas da semana, o
--      convite do pacote, as regras, a Triagem com IA e o "Seu currículo no mercado". A candidatura pelo WhatsApp
--      devolve o requisito e o estudo, para a pergunta do período no fim.

-- 1. A vaga: quem pode se candidatar ao estágio ----------------------------------------------------------------------

alter table public.anuncios add column if not exists estagio jsonb;
alter table public.anuncios drop constraint if exists anuncios_estagio_check;
alter table public.anuncios add constraint anuncios_estagio_check
  check (estagio is null or (jsonb_typeof(estagio) = 'object' and octet_length(estagio::text) <= 2000));
grant select (estagio) on public.anuncios to anon, authenticated;
grant insert (estagio), update (estagio) on public.anuncios to authenticated;

-- o requisito com forma: os níveis conhecidos, até 8 cursos de 2 a 60 letras, o período (1 a 12) ou o ano (1 a 6)
create or replace function privado.estagio_limpo(p jsonb)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_unidade text := case when p ->> 'unidade' = 'ano' then 'ano' else 'periodo' end;
  v_max integer := case when p ->> 'unidade' = 'ano' then 6 else 12 end;
  v_de integer := case when (p ->> 'de') ~ '^\d{1,2}$' then (p ->> 'de')::integer end;
  v_ate integer := case when (p ->> 'ate') ~ '^\d{1,2}$' then (p ->> 'ate')::integer end;
  v_cursos jsonb := case when jsonb_typeof(p -> 'cursos') = 'array' then p -> 'cursos' else '[]'::jsonb end;
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    return null;
  end if;
  if v_de is not null and (v_de < 1 or v_de > v_max) then
    v_de := null;
  end if;
  if v_ate is not null and (v_ate < 1 or v_ate > v_max) then
    v_ate := null;
  end if;
  if v_de is not null and v_ate is not null and v_de > v_ate then
    raise exception 'O começo precisa ser antes do fim: confira o período do estágio.'
      using errcode = 'P0001', hint = 'estagio';
  end if;
  if exists (select 1 from jsonb_array_elements(v_cursos) c
              where jsonb_typeof(c) = 'string' and public.tem_contato(c #>> '{}')) then
    raise exception 'Tire o telefone, e-mail ou link dos cursos do estágio.' using errcode = 'P0001', hint = 'estagio';
  end if;
  return jsonb_build_object(
    'niveis', coalesce((select jsonb_agg(n order by o)
                          from (select n, min(o) as o
                                  from jsonb_array_elements_text(case when jsonb_typeof(p -> 'niveis') = 'array'
                                                                      then p -> 'niveis' else '[]'::jsonb end)
                                       with ordinality x(n, o)
                                 where n in ('medio', 'tecnico', 'superior')
                                 group by n) y), '[]'::jsonb),
    'cursos', coalesce((select jsonb_agg(c order by o)
                          from (select btrim(regexp_replace(c #>> '{}', '\s+', ' ', 'g')) as c, o
                                  from jsonb_array_elements(v_cursos) with ordinality x(c, o)
                                 where jsonb_typeof(c) = 'string'
                                   and char_length(btrim(c #>> '{}')) between 2 and 60
                                 order by o
                                 limit 8) y), '[]'::jsonb),
    'parecidos', coalesce(p -> 'parecidos' = 'true'::jsonb, false),
    'unidade', v_unidade,
    'de', v_de,
    'ate', v_ate);
end
$$;

-- fora do estágio (ou de vaga), o requisito sai; no estágio, fica com forma
create or replace function privado.anuncio_estagio()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.tipo is distinct from 'vaga' or new.regime is distinct from 'estagio' then
    new.estagio := null;
  elsif new.estagio is not null then
    new.estagio := privado.estagio_limpo(new.estagio);
  end if;
  return new;
end
$$;
drop trigger if exists anuncios_estagio on public.anuncios;
create trigger anuncios_estagio
  before insert or update of regime, estagio, tipo on public.anuncios
  for each row execute function privado.anuncio_estagio();

-- a vaga de estágio sem o requisito (a de antes, ou a que veio sem): o nível pela escolaridade mínima
create or replace function privado.requisito_do_estagio(p_estagio jsonb, p_escolaridade text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(p_estagio, jsonb_build_object(
    'niveis', case p_escolaridade
                when 'medio_incompleto' then '["medio"]'::jsonb
                when 'medio' then '["medio"]'::jsonb
                when 'tecnico' then '["tecnico"]'::jsonb
                when 'superior_incompleto' then '["superior"]'::jsonb
                when 'superior' then '["superior"]'::jsonb
                else '[]'::jsonb end,
    'cursos', '[]'::jsonb, 'parecidos', false, 'unidade', 'periodo', 'de', null, 'ate', null))
$$;

-- 2. O currículo: o que a pessoa estuda agora ------------------------------------------------------------------------

alter table public.curriculos add column if not exists estudando jsonb;
alter table public.curriculos drop constraint if exists curriculos_estudando_check;
alter table public.curriculos add constraint curriculos_estudando_check
  check (estudando is null
         or (jsonb_typeof(estudando) = 'object' and estudando ->> 'situacao' in ('sim', 'nao')
             and octet_length(estudando::text) <= 1000));
grant select (estudando), insert (estudando), update (estudando) on public.curriculos to authenticated;

-- o que a pessoa estuda, com forma; `em` (quando disse o período) é de hoje quando o período muda, e fica quando não
create or replace function privado.curriculo_estudando()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  e jsonb := new.estudando;
  v_max integer;
  v_periodo integer;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_em date;
begin
  if e is null then
    return new;
  end if;
  if e ->> 'situacao' = 'nao' then
    new.estudando := jsonb_build_object('situacao', 'nao', 'em', v_hoje);
    return new;
  end if;
  if e ->> 'nivel' not in ('medio', 'tecnico', 'superior') then
    raise exception 'Diga o que você estuda: ensino médio, curso técnico ou faculdade.'
      using errcode = 'P0001', hint = 'estudando';
  end if;
  if public.tem_contato(coalesce(e ->> 'curso', '')) then
    raise exception 'Tire o telefone, e-mail ou link do curso.' using errcode = 'P0001', hint = 'estudando';
  end if;
  v_max := case when e ->> 'unidade' = 'ano' then 6 else 12 end;
  v_periodo := case when (e ->> 'periodo') ~ '^\d{1,2}$' then (e ->> 'periodo')::integer end;
  if v_periodo is not null and (v_periodo < 1 or v_periodo > v_max) then
    raise exception 'Escolha o período (ou o ano) entre 1 e %.', v_max using errcode = 'P0001', hint = 'estudando';
  end if;
  v_em := case
            when tg_op = 'UPDATE' and old.estudando ->> 'situacao' = 'sim'
                 and old.estudando ->> 'periodo' is not distinct from v_periodo::text
                 and old.estudando ->> 'unidade' is not distinct from (case when e ->> 'unidade' = 'ano' then 'ano' else 'periodo' end)
                 and (old.estudando ->> 'em') ~ '^\d{4}-\d{2}-\d{2}$'
              then (old.estudando ->> 'em')::date
            else v_hoje
          end;
  new.estudando := jsonb_build_object(
    'situacao', 'sim',
    'nivel', e ->> 'nivel',
    'curso', case when e ->> 'nivel' = 'medio' then ''
                  else left(btrim(regexp_replace(coalesce(e ->> 'curso', ''), '\s+', ' ', 'g')), 80) end,
    'periodo', v_periodo,
    'unidade', case when e ->> 'unidade' = 'ano' then 'ano' else 'periodo' end,
    'em', v_em,
    'turno', case when e ->> 'turno' in ('manha', 'tarde', 'noite', 'integral', 'ead') then e ->> 'turno' end);
  return new;
end
$$;
drop trigger if exists curriculos_estudando on public.curriculos;
create trigger curriculos_estudando
  before insert or update of estudando on public.curriculos
  for each row execute function privado.curriculo_estudando();

-- 3. O catálogo dos cursos (o mesmo de src/lib/cursos.ts) -------------------------------------------------------------

create table if not exists privado.cursos_catalogo (
  ordem integer primary key,
  chave text not null unique,
  area text not null,
  termos text[] not null,
  exceto text[] not null default '{}'
);
alter table privado.cursos_catalogo enable row level security;
revoke all on privado.cursos_catalogo from public, anon, authenticated;

delete from privado.cursos_catalogo;
insert into privado.cursos_catalogo (ordem, chave, area, termos, exceto) values
    (1, 'administracao', 'gestao', array['administracao', 'adm', 'gestao empresarial', 'processos gerenciais', 'gestao comercial', 'gestao de negocios']::text[], '{}'::text[]),
    (2, 'contabeis', 'gestao', array['contab*']::text[], '{}'::text[]),
    (3, 'economia', 'gestao', array['economia', 'ciencias economicas']::text[], '{}'::text[]),
    (4, 'rh', 'gestao', array['recursos humanos', 'rh', 'gestao de pessoas', 'dho']::text[], '{}'::text[]),
    (5, 'logistica', 'gestao', array['logistica']::text[], '{}'::text[]),
    (6, 'financas', 'gestao', array['gestao financeira', 'financas']::text[], '{}'::text[]),
    (7, 'comercio_exterior', 'gestao', array['comercio exterior']::text[], '{}'::text[]),
    (8, 'secretariado', 'gestao', array['secretariado']::text[], '{}'::text[]),
    (9, 'marketing', 'comunicacao', array['marketing']::text[], '{}'::text[]),
    (10, 'jornalismo', 'comunicacao', array['jornalismo']::text[], '{}'::text[]),
    (11, 'publicidade', 'comunicacao', array['publicidade', 'propaganda']::text[], '{}'::text[]),
    (12, 'design', 'comunicacao', array['design']::text[], '{}'::text[]),
    (13, 'relacoes_publicas', 'comunicacao', array['relacoes publicas']::text[], '{}'::text[]),
    (14, 'audiovisual', 'comunicacao', array['audiovisual', 'cinema', 'radio e tv', 'multimidia']::text[], '{}'::text[]),
    (15, 'comunicacao', 'comunicacao', array['comunicacao social', 'comunicacao empresarial', 'comunicacao institucional']::text[], '{}'::text[]),
    (16, 'direito', 'direito', array['direito', 'juridic*']::text[], '{}'::text[]),
    (17, 'enfermagem', 'saude', array['enfermagem']::text[], '{}'::text[]),
    (18, 'farmacia', 'saude', array['farmacia']::text[], '{}'::text[]),
    (19, 'fisioterapia', 'saude', array['fisioterapia']::text[], '{}'::text[]),
    (20, 'nutricao', 'saude', array['nutricao']::text[], '{}'::text[]),
    (21, 'biomedicina', 'saude', array['biomedicina']::text[], '{}'::text[]),
    (22, 'odontologia', 'saude', array['odontologia', 'saude bucal']::text[], '{}'::text[]),
    (23, 'medicina', 'saude', array['medicina']::text[], array['veterinaria']::text[]),
    (24, 'psicologia', 'saude', array['psicologia']::text[], '{}'::text[]),
    (25, 'radiologia', 'saude', array['radiologia']::text[], '{}'::text[]),
    (26, 'analises_clinicas', 'saude', array['analises clinicas', 'patologia clinica']::text[], '{}'::text[]),
    (27, 'estetica', 'saude', array['estetica', 'cosmetologia']::text[], '{}'::text[]),
    (28, 'gestao_saude', 'saude', array['gestao em saude', 'gestao hospitalar', 'saude publica']::text[], '{}'::text[]),
    (29, 'ads', 'ti', array['analise e desenvolvimento de sistemas', 'ads', 'desenvolvimento de sistemas']::text[], '{}'::text[]),
    (30, 'sistemas_informacao', 'ti', array['sistemas de informacao']::text[], '{}'::text[]),
    (31, 'computacao', 'ti', array['computacao']::text[], '{}'::text[]),
    (32, 'engenharia_software', 'ti', array['engenharia de software']::text[], '{}'::text[]),
    (33, 'redes', 'ti', array['redes de computadores']::text[], '{}'::text[]),
    (34, 'informatica', 'ti', array['informatica', 'tecnologia da informacao', 'ti', 'gestao da informacao']::text[], '{}'::text[]),
    (35, 'engenharia_civil', 'engenharia', array['engenharia civil', 'edificacoes']::text[], '{}'::text[]),
    (36, 'engenharia_eletrica', 'engenharia', array['engenharia eletrica', 'eletrotecnica']::text[], '{}'::text[]),
    (37, 'engenharia_mecanica', 'engenharia', array['engenharia mecanica', 'mecanica']::text[], '{}'::text[]),
    (38, 'engenharia_producao', 'engenharia', array['engenharia de producao']::text[], '{}'::text[]),
    (39, 'engenharia_ambiental', 'engenharia', array['engenharia ambiental', 'gestao ambiental', 'meio ambiente']::text[], '{}'::text[]),
    (40, 'quimica', 'engenharia', array['quimica']::text[], '{}'::text[]),
    (41, 'mecatronica', 'engenharia', array['mecatronica', 'automacao']::text[], '{}'::text[]),
    (42, 'seguranca_trabalho', 'engenharia', array['seguranca do trabalho']::text[], '{}'::text[]),
    (43, 'arquitetura', 'engenharia', array['arquitetura']::text[], '{}'::text[]),
    (44, 'eletronica', 'engenharia', array['eletronica']::text[], '{}'::text[]),
    (45, 'pedagogia', 'educacao', array['pedagogia']::text[], '{}'::text[]),
    (46, 'letras', 'educacao', array['letras']::text[], '{}'::text[]),
    (47, 'historia', 'educacao', array['historia']::text[], '{}'::text[]),
    (48, 'geografia', 'educacao', array['geografia']::text[], '{}'::text[]),
    (49, 'matematica', 'educacao', array['matematica']::text[], '{}'::text[]),
    (50, 'fisica', 'educacao', array['fisica']::text[], array['educacao fisica']::text[]),
    (51, 'biologia', 'educacao', array['biologia', 'ciencias biologicas']::text[], '{}'::text[]),
    (52, 'educacao_fisica', 'educacao', array['educacao fisica']::text[], '{}'::text[]),
    (53, 'filosofia', 'educacao', array['filosofia']::text[], '{}'::text[]),
    (54, 'servico_social', 'humanas', array['servico social']::text[], '{}'::text[]),
    (55, 'ciencias_sociais', 'humanas', array['ciencias sociais', 'sociologia']::text[], '{}'::text[]),
    (56, 'teologia', 'humanas', array['teologia']::text[], '{}'::text[]),
    (57, 'gastronomia', 'servicos', array['gastronomia']::text[], '{}'::text[]),
    (58, 'hotelaria', 'servicos', array['hotelaria']::text[], '{}'::text[]),
    (59, 'turismo', 'servicos', array['turismo']::text[], '{}'::text[]),
    (60, 'eventos', 'servicos', array['eventos']::text[], '{}'::text[]),
    (61, 'moda', 'servicos', array['moda']::text[], '{}'::text[]),
    (62, 'agronomia', 'agrarias', array['agronomia', 'engenharia agronomica']::text[], '{}'::text[]),
    (63, 'zootecnia', 'agrarias', array['zootecnia']::text[], '{}'::text[]),
    (64, 'veterinaria', 'agrarias', array['veterinaria']::text[], '{}'::text[]),
    (65, 'agronegocio', 'agrarias', array['agronegocio*']::text[], '{}'::text[]),
    (66, 'agropecuaria', 'agrarias', array['agropecuari*', 'agricola']::text[], '{}'::text[])
;

-- " ciencias contabeis 3 periodo ": sem acento, minúsculas, só letras e números (como textoDoCurso)
create or replace function privado.texto_do_curso(p_texto text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select ' ' || btrim(regexp_replace(lower(public.sem_acento(coalesce(p_texto, ''))), '[^a-z0-9]+', ' ', 'g')) || ' '
$$;

-- o termo casa com a palavra inteira; com * no fim, com o começo da palavra
create or replace function privado.tem_termo(p_texto text, p_termo text)
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case when right(p_termo, 1) = '*' then strpos(p_texto, ' ' || left(p_termo, -1)) > 0
              else strpos(p_texto, ' ' || p_termo || ' ') > 0 end
$$;

-- as chaves dos cursos do texto, na ordem do catálogo; sem curso do catálogo, "texto:<o texto>" (como cursosDoTexto)
create or replace function privado.cursos_do_texto(p_texto text)
returns text[]
language sql
stable
set search_path = ''
as $$
  with t as (select privado.texto_do_curso(p_texto) as t),
  achados as (
    select c.ordem, c.chave
      from privado.cursos_catalogo c, t
     where exists (select 1 from unnest(c.termos) x where privado.tem_termo(t.t, x))
       and not exists (select 1 from unnest(c.exceto) x where privado.tem_termo(t.t, x))
  )
  select case when btrim((select t from t)) = '' then '{}'::text[]
              when exists (select 1 from achados) then (select array_agg(a.chave order by a.ordem) from achados a)
              else array['texto:' || btrim((select t from t))] end
$$;

create or replace function privado.areas_dos_cursos(p_chaves text[])
returns text[]
language sql
stable
set search_path = ''
as $$
  select coalesce(array_agg(distinct c.area), '{}'::text[]) from privado.cursos_catalogo c where c.chave = any (p_chaves)
$$;

-- em que semestres a pessoa está hoje: o período dito mais as viradas (1º de fevereiro e 1º de agosto) desde que disse;
-- no ano, o ano dito mais os fevereiros, nos semestres 2N−1 e 2N (como semestresDoEstudo)
create or replace function privado.semestres_do_estudo(p_periodo integer, p_unidade text, p_em date, p_hoje date)
returns integer[]
language sql
immutable
set search_path = ''
as $$
  select case
    when p_periodo is null then null
    when p_unidade = 'ano' then (
      select array[2 * a - 1, 2 * a]
        from (select least(p_periodo + (
                select count(*)::integer
                  from generate_series(extract(year from coalesce(p_em, p_hoje))::integer, extract(year from p_hoje)::integer) y
                 where make_date(y, 2, 1) > coalesce(p_em, p_hoje) and make_date(y, 2, 1) <= p_hoje), 20) as a) x)
    else (
      select array[s, s]
        from (select least(p_periodo + (
                select count(*)::integer
                  from generate_series(extract(year from coalesce(p_em, p_hoje))::integer, extract(year from p_hoje)::integer) y
                 cross join (values (2), (8)) m(mes)
                 where make_date(y, m.mes, 1) > coalesce(p_em, p_hoje) and make_date(y, m.mes, 1) <= p_hoje), 40) as s) x)
  end
$$;

-- os estudos do currículo que podem valer para o estágio: o que a pessoa disse ("sim") e o que o currículo mostra pela
-- metade ("talvez"), menos o trancado e o mesmo estudo que a pessoa já disse; quem disse que não estuda não tem o
-- "talvez" (como estudosParaEstagio)
create or replace function privado.estudos_para_estagio(p_escolaridade text, p_curso text, p_estudos jsonb,
                                                        p_estudando jsonb, p_hoje date)
returns table (ordem integer, nivel text, curso text, chaves text[], cursando text, s_min integer, s_max integer,
               unidade text)
language sql
stable
set search_path = ''
as $$
  with dito as (
    select p_estudando ->> 'nivel' as nivel, coalesce(p_estudando ->> 'curso', '') as curso,
           case when (p_estudando ->> 'periodo') ~ '^\d{1,2}$' then (p_estudando ->> 'periodo')::integer end as periodo,
           case when p_estudando ->> 'unidade' = 'ano' then 'ano' else 'periodo' end as unidade,
           case when (p_estudando ->> 'em') ~ '^\d{4}-\d{2}-\d{2}$' then (p_estudando ->> 'em')::date end as em
     where p_estudando ->> 'situacao' = 'sim' and p_estudando ->> 'nivel' in ('medio', 'tecnico', 'superior')
  ),
  todos as (
    select 0 as n, p_escolaridade as nivel, p_curso as curso
    union all
    select x.n::integer, x.e ->> 'nivel', x.e ->> 'curso'
      from jsonb_array_elements(case when jsonb_typeof(p_estudos) = 'array' then p_estudos else '[]'::jsonb end)
           with ordinality x(e, n)
  ),
  metade as (
    select t.n, case t.nivel when 'medio_incompleto' then 'medio' when 'tecnico' then 'tecnico'
                             when 'superior_incompleto' then 'superior' end as nivel,
           coalesce(t.curso, '') as curso
      from todos t
     where coalesce(p_estudando ->> 'situacao', '') <> 'nao'
       and t.nivel in ('medio_incompleto', 'tecnico', 'superior_incompleto')
       and lower(coalesce(t.curso, '')) !~ 'trancad'
  )
  select 0, d.nivel, d.curso,
         case when d.nivel = 'medio' then '{}'::text[] else privado.cursos_do_texto(d.curso) end,
         'sim', z.s[1], z.s[2], d.unidade
    from dito d
    cross join lateral (select privado.semestres_do_estudo(d.periodo, d.unidade, d.em, p_hoje) as s) z
  union all
  select 1 + m.n, m.nivel, m.curso, mc.chaves, 'talvez', null, null, 'periodo'
    from metade m
    cross join lateral (select case when m.nivel = 'medio' then '{}'::text[]
                                    else privado.cursos_do_texto(m.curso) end as chaves) mc
   -- o mesmo estudo que a pessoa já disse (o mesmo nível e o mesmo curso) não conta de novo pela metade
   where not exists (select 1 from dito d
                      where d.nivel = m.nivel
                        and (d.curso = '' or cardinality(mc.chaves) = 0
                             or privado.cursos_do_texto(d.curso) && mc.chaves))
$$;

-- o currículo com a vaga de estágio: o melhor estudo (o mesmo curso antes do parecido; no período antes de sem período;
-- o que a pessoa disse antes do que o currículo mostra). Nenhuma linha: não estuda o que a vaga pede (como
-- compararComEstagio)
create or replace function privado.estagio_do_curriculo(p_estagio jsonb, p_escolaridade text, p_curso text,
                                                        p_estudos jsonb, p_estudando jsonb, p_hoje date)
returns table (resultado text, curso text, nivel text, cursando text, s_min integer, s_max integer, unidade text,
               mesmo boolean, no_periodo boolean)
language sql
stable
set search_path = ''
as $$
  with req as (
    select coalesce(array(select jsonb_array_elements_text(case when jsonb_typeof(p_estagio -> 'niveis') = 'array'
                                                                then p_estagio -> 'niveis' else '[]'::jsonb end)),
                    '{}'::text[]) as niveis,
           coalesce((select array_agg(distinct k)
                       from jsonb_array_elements_text(case when jsonb_typeof(p_estagio -> 'cursos') = 'array'
                                                           then p_estagio -> 'cursos' else '[]'::jsonb end) c,
                            unnest(privado.cursos_do_texto(c)) k), '{}'::text[]) as chaves,
           coalesce(p_estagio -> 'parecidos' = 'true'::jsonb, false) as parecidos,
           case when p_estagio ->> 'unidade' = 'ano' then 'ano' else 'periodo' end as unidade,
           case when (p_estagio ->> 'de') ~ '^\d{1,2}$' then (p_estagio ->> 'de')::integer end as de,
           case when (p_estagio ->> 'ate') ~ '^\d{1,2}$' then (p_estagio ->> 'ate')::integer end as ate
  ),
  faixa as (
    select r.*,
           case when r.unidade = 'ano' then coalesce(2 * r.de - 1, 1) else coalesce(r.de, 1) end as vmin,
           case when r.unidade = 'ano' then coalesce(2 * r.ate, 99) else coalesce(r.ate, 99) end as vmax,
           (r.de is not null or r.ate is not null) as com_periodo,
           case when r.parecidos then privado.areas_dos_cursos(r.chaves) else '{}'::text[] end as areas
      from req r
  ),
  avaliados as (
    select e.*,
           (cardinality(f.chaves) = 0 or e.chaves && f.chaves) as mesmo,
           (cardinality(f.chaves) > 0 and not (e.chaves && f.chaves) and cardinality(f.areas) > 0
            and privado.areas_dos_cursos(e.chaves) && f.areas) as parecido,
           case when not f.com_periodo then true
                when e.s_min is null then null
                else e.s_max >= f.vmin and e.s_min <= f.vmax end as no_periodo
      from faixa f
      cross join lateral privado.estudos_para_estagio(p_escolaridade, p_curso, p_estudos, p_estudando, p_hoje) e
     where cardinality(f.niveis) = 0 or e.nivel = any (f.niveis)
  )
  select case when a.no_periodo is false then 'nao'
              when not a.mesmo then 'parecido'
              when a.no_periodo is null or a.cursando <> 'sim' then 'talvez'
              else 'sim' end,
         a.curso, a.nivel, a.cursando, a.s_min, a.s_max, a.unidade, a.mesmo, a.no_periodo
    from avaliados a
   where a.mesmo or a.parecido
   order by a.mesmo desc,
            case when a.no_periodo then 2 when a.no_periodo is null then 1 else 0 end desc,
            (a.cursando = 'sim') desc,
            a.ordem
   limit 1
$$;

-- 4. Os estudantes que combinam com a vaga de estágio ------------------------------------------------------------------

-- quem está em Talentos e estuda o que a vaga pede (ou ainda não disse o período), menos quem já curtiu, quem bloqueou
-- ou foi bloqueado; na ordem: estuda e disse o período, estuda sem o período, área parecida; depois a distância
create or replace function privado.estudantes_da_vaga(p_anuncio uuid, p_eu uuid)
returns table (perfil_id uuid, nome text, cidade text, bairro text, titulo text, funcao text, porque text,
               distancia_m integer, resultado text, ordem bigint)
language sql
stable
security definer
set search_path = ''
as $$
  with v as (
    select a.id, a.cidade, a.local, privado.requisito_do_estagio(a.estagio, a.escolaridade_minima) as req
      from public.anuncios a
     where a.id = p_anuncio and a.tipo = 'vaga' and a.regime = 'estagio'
  ),
  achados as (
    select p.id as perfil_id, privado.nome_curto(p.nome) as nome, p.cidade, p.bairro, c.titulo,
           e.resultado, e.curso, e.nivel, e.cursando, e.s_min, e.s_max, e.unidade, e.no_periodo,
           (v.req ->> 'de' is not null or v.req ->> 'ate' is not null) as com_periodo,
           case when v.local is not null and cb.lat is not null then
             round(extensions.st_distance(
               extensions.st_setsrid(extensions.st_makepoint(cb.lng, cb.lat), 4326)::extensions.geography,
               v.local::extensions.geography))::integer end as distancia_m,
           lower(coalesce(p.cidade, '')) = lower(coalesce(v.cidade, '')) as mesma_cidade
      from v
      cross join public.curriculos c
      join public.perfis p on p.id = c.perfil_id
      cross join lateral privado.estagio_do_curriculo(v.req, c.escolaridade, c.curso, c.estudos, c.estudando,
                                                        (now() at time zone 'America/Sao_Paulo')::date) e
      left join lateral privado.centro_do_bairro(p.cidade, p.bairro) cb on true
     where e.resultado <> 'nao'
       and p.id is distinct from p_eu
       and privado.curriculo_para_leitura(c.perfil_id)
       and not privado.ha_bloqueio(p_eu, p.id)
       and not exists (select 1 from public.curtidas k where k.anuncio_id = p_anuncio and k.perfil_id = p.id)
  )
  select x.perfil_id, x.nome, x.cidade, x.bairro, x.titulo,
         (case when x.cursando = 'sim' then 'Estuda ' else 'Cursando ' end)
           || (case when x.nivel = 'medio' then 'ensino médio' when x.curso <> '' then x.curso
                    when x.nivel = 'tecnico' then 'curso técnico' else 'faculdade' end)
           || (case when x.s_min is null then ''
                    when x.unidade = 'ano' then ' · ' || ceil(x.s_max / 2.0)::integer || 'º ano'
                    else ' · ' || x.s_min || 'º período' end),
         case x.resultado
           when 'sim' then 'Disse que estuda agora' || case when x.com_periodo then ', no período que a vaga pede' else '' end
           when 'talvez' then case when x.cursando = 'sim' then 'Ainda não disse o período'
                                   else 'O currículo mostra o estudo pela metade: confira se ainda estuda' end
           else 'Estuda uma área parecida com a da vaga' end,
         x.distancia_m, x.resultado,
         row_number() over (order by case x.resultado when 'sim' then 0 when 'talvez' then 1 else 2 end,
                                     x.no_periodo is not true, x.cursando <> 'sim', x.distancia_m nulls last,
                                     x.mesma_cidade desc, x.perfil_id)
    from achados x
$$;
revoke all on function privado.estudantes_da_vaga(uuid, uuid) from public, anon, authenticated;

-- a resposta de prontos_para_a_vaga para a vaga de estágio: 5 sem assinatura, até 50 com
create or replace function privado.estudantes_para_a_vaga(p_anuncio uuid, p_eu uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  plano boolean := privado.qualificados_com_plano(p_eu);
  todos jsonb;
  total integer;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
           'perfil_id', e.perfil_id, 'nome', e.nome, 'cidade', e.cidade, 'bairro', e.bairro, 'titulo', e.titulo,
           'funcao', e.funcao, 'porque', e.porque, 'distancia_m', e.distancia_m) order by e.ordem)
           filter (where e.ordem <= case when plano then 50 else 5 end), '[]'::jsonb),
         count(*)::integer
    into todos, total
    from privado.estudantes_da_vaga(p_anuncio, p_eu) e;
  return jsonb_build_object('plano', plano, 'funcao', true, 'estagio', true, 'total', total, 'prontos', todos);
end
$$;
revoke all on function privado.estudantes_para_a_vaga(uuid, uuid) from public, anon, authenticated;

-- a chamada do painel: quantos prontos (ou, no estágio, estudantes que combinam) cada vaga no ar tem
drop function if exists public.prontos_das_minhas_vagas();
create function public.prontos_das_minhas_vagas()
returns table (anuncio_id uuid, total integer, estagio boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with vagas as (
    select a.id, f.cbo, a.regime = 'estagio' as estagio
      from public.anuncios a
      left join privado.funcoes_das_vagas f on f.anuncio_id = a.id
     where a.autor_id = public.conta_atual()
       and (select auth.uid()) is not null
       and a.tipo = 'vaga' and a.status = 'ativo' and a.expira_em > now()
       and (f.cbo is not null or a.regime = 'estagio')
     order by a.criado_em desc
     limit 30
  ),
  prontos as (
    select v.id, count(distinct l.perfil_id)::integer as total
      from vagas v
      join privado.leituras_curriculo l on true
      cross join lateral jsonb_array_elements(l.funcoes) f
     where not v.estagio
       and f ->> 'nivel' = 'pronto'
       and left(f ->> 'cbo', 4) = left(v.cbo, 4)
       and privado.curriculo_para_leitura(l.perfil_id)
       and not privado.ha_bloqueio(public.conta_atual(), l.perfil_id)
       and not exists (select 1 from public.curtidas k where k.anuncio_id = v.id and k.perfil_id = l.perfil_id)
     group by v.id
  ),
  estudantes as (
    select v.id, (select count(*)::integer from privado.estudantes_da_vaga(v.id, public.conta_atual())) as total
      from vagas v
     where v.estagio
  )
  select p.id, p.total, false from prontos p
  union all
  select e.id, e.total, true from estudantes e where e.total > 0
$$;
revoke execute on function public.prontos_das_minhas_vagas() from public, anon;
grant execute on function public.prontos_das_minhas_vagas() to authenticated, service_role;

-- o convite pelo WhatsApp para quem está pronto (migração 20271104120000): nunca para vaga de estágio (quem está pronto
-- para a função já trabalha nela; o estágio é de quem estuda)
do $$
declare
  f text;
  antes text;
begin
  f := pg_get_functiondef('privado.convites_prontos_da_vez()'::regprocedure);
  if strpos(f, 'a.regime is distinct from ''estagio''') = 0 then
    antes := f;
    f := replace(f,
'     where a.tipo = ''vaga'' and a.status = ''ativo'' and a.preenchida_em is null and a.expira_em > now()
',
'     where a.tipo = ''vaga'' and a.status = ''ativo'' and a.preenchida_em is null and a.expira_em > now()
       and a.regime is distinct from ''estagio''
');
    if f = antes then
      raise exception 'privado.convites_prontos_da_vez mudou: não achei as vagas';
    end if;
    execute f;
  end if;
end
$$;

-- 5. O requisito chega à vaga e o estudo ao currículo de quem se candidatou ------------------------------------------

drop function if exists public.obter_anuncio(uuid);
create function public.obter_anuncio(p_id uuid)
 RETURNS TABLE(id uuid, autor_id uuid, tipo text, titulo text, descricao text, categoria text, regime text, pagamento_valor numeric, pagamento_unidade text, beneficios text, horario text, vagas smallint, cidade text, bairro text, lat double precision, lng double precision, status text, criado_em timestamp with time zone, atualizado_em timestamp with time zone, expira_em timestamp with time zone, autor_nome text, autor_tipo text, autor_foto text, autor_verificado boolean, autor_desde timestamp with time zone, minha_curtida text, minha_mensagem text, oficio text, fotos text[], atende text[], pede_curriculo boolean, contratante text, contratante_confidencial boolean, autor_cnpj text, cep text, endereco text, local_exato boolean, pagamento_ate numeric, comissao boolean, beneficios_lista text[], escolaridade_minima text, experiencia text, cnh text, jornada text, modelo text, pcd text, perguntas jsonb, beneficios_extras text[], horario_detalhe jsonb, minhas_respostas jsonb, contato_direto boolean, preenchida_em timestamp with time zone, prazo_dias smallint, ganhos_extras jsonb, candidatura text, link_candidatura text, estagio jsonb)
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
         a.preenchida_em, a.prazo_dias, a.ganhos_extras, a.candidatura, a.link_candidatura, a.estagio
    from public.anuncios a
    join public.perfis p on p.id = a.autor_id
    left join public.curtidas c on c.anuncio_id = a.id and c.perfil_id = auth.uid()
   where a.id = p_id
$$
;
revoke execute on function public.obter_anuncio(uuid) from public;
grant execute on function public.obter_anuncio(uuid) to anon, authenticated, service_role;

drop function if exists public.curriculos_dos_interessados(uuid);
create function public.curriculos_dos_interessados(p_anuncio uuid)
 RETURNS TABLE(perfil_id uuid, escolaridade text, curso text, experiencias jsonb, cursos text[], cnh text, disponibilidade text[], arquivo text, atualizado_em timestamp with time zone, titulo text, habilidades text[], estudos jsonb, estudando jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
  select cv.perfil_id, cv.escolaridade, cv.curso, cv.experiencias, cv.cursos, cv.cnh,
         cv.disponibilidade, cv.arquivo, cv.atualizado_em, cv.titulo, cv.habilidades, cv.estudos, cv.estudando
    from public.curtidas c
    join public.anuncios a on a.id = c.anuncio_id
    join public.curriculos cv on cv.perfil_id = c.perfil_id
   where c.anuncio_id = p_anuncio
     and a.tipo = 'vaga'
     and a.autor_id = (select public.conta_atual())
     and not (select public.minha_conta_suspensa())
$$
;
revoke execute on function public.curriculos_dos_interessados(uuid) from public, anon;
grant execute on function public.curriculos_dos_interessados(uuid) to authenticated, service_role;

drop function if exists public.talentos_para_vaga(uuid);
create function public.talentos_para_vaga(p_anuncio uuid)
 RETURNS TABLE(perfil_id uuid, nome text, foto text, cidade text, bairro text, escolaridade text, curso text, experiencias jsonb, cursos text[], cnh text, disponibilidade text[], atualizado_em timestamp with time zone, convidado boolean, titulo text, habilidades text[], estudos jsonb, estudando jsonb)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  eu uuid := public.conta_atual();
begin
  perform privado.exigir_conta_ativa();
  if not exists (
    select 1 from public.anuncios a where a.id = p_anuncio and a.autor_id = eu and a.tipo = 'vaga'
  ) then
    raise exception 'Vaga não encontrada.' using errcode = 'P0002';
  end if;
  return query
  select p.id,
         -- "Maria S.": o nome inteiro só aparece se a pessoa curtir a vaga
         privado.nome_curto(p.nome),
         p.foto, p.cidade, p.bairro,
         c.escolaridade, c.curso, c.experiencias, c.cursos, c.cnh, c.disponibilidade, c.atualizado_em,
         exists (select 1 from public.convites_vaga cv where cv.anuncio_id = p_anuncio and cv.perfil_id = p.id),
         c.titulo, c.habilidades, c.estudos, c.estudando
    from public.curriculo_visivel v
    join public.curriculos c on c.perfil_id = v.perfil_id
    join public.perfis p on p.id = v.perfil_id
   where p.id <> eu
     and p.tipo = 'pessoa'
     and (p.suspenso_ate is null or p.suspenso_ate < now())
     and not exists (select 1 from public.curtidas k where k.anuncio_id = p_anuncio and k.perfil_id = p.id)
     and not privado.ha_bloqueio(eu, p.id)
   order by c.atualizado_em desc
   limit 500;
end
$$
;
revoke execute on function public.talentos_para_vaga(uuid) from public, anon;
grant execute on function public.talentos_para_vaga(uuid) to authenticated, service_role;

-- os prontos da vaga: na de estágio, os estudantes que combinam
CREATE OR REPLACE FUNCTION public.prontos_para_a_vaga(p_anuncio uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  eu uuid := public.conta_atual();
  v record;
  plano boolean;
  todos jsonb;
  total integer;
begin
  perform privado.minha_vaga_qualquer(p_anuncio);
  -- a vaga de estágio: os estudantes que combinam, e não quem já trabalha na função (migração 20271120120000)
  if exists (select 1 from public.anuncios a where a.id = p_anuncio and a.regime = 'estagio') then
    return privado.estudantes_para_a_vaga(p_anuncio, eu);
  end if;
  select a.id, a.cidade, a.local, f.cbo
    into v
    from public.anuncios a
    left join privado.funcoes_das_vagas f on f.anuncio_id = a.id
   where a.id = p_anuncio;
  plano := privado.qualificados_com_plano(eu);
  if v.cbo is null then
    return jsonb_build_object('plano', plano, 'funcao', false, 'total', 0, 'prontos', '[]'::jsonb);
  end if;
  with achados as (
    select distinct on (p.id)
           p.id as perfil_id, privado.nome_curto(p.nome) as nome, p.cidade, p.bairro, c.titulo,
           f ->> 'nome' as funcao, f ->> 'porque' as porque, (f ->> 'cbo') = v.cbo as mesma,
           case when v.local is not null and cb.lat is not null then
             round(extensions.st_distance(
               extensions.st_setsrid(extensions.st_makepoint(cb.lng, cb.lat), 4326)::extensions.geography,
               v.local::extensions.geography))::integer end as distancia_m
      from privado.leituras_curriculo l
      join public.perfis p on p.id = l.perfil_id
      join public.curriculos c on c.perfil_id = l.perfil_id
      cross join jsonb_array_elements(l.funcoes) f
      left join lateral privado.centro_do_bairro(p.cidade, p.bairro) cb on true
     where f ->> 'nivel' = 'pronto'
       and left(f ->> 'cbo', 4) = left(v.cbo, 4)
       and privado.curriculo_para_leitura(l.perfil_id)
       and not privado.ha_bloqueio(eu, p.id)
       and not exists (select 1 from public.curtidas k where k.anuncio_id = p_anuncio and k.perfil_id = p.id)
     order by p.id, ((f ->> 'cbo') = v.cbo) desc
  ),
  ordem as (
    select x.*, row_number() over (
             order by x.mesma desc, x.distancia_m nulls last, (lower(coalesce(x.cidade, '')) = lower(coalesce(v.cidade, ''))) desc,
                      x.perfil_id) as n
      from achados x
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'perfil_id', o.perfil_id, 'nome', o.nome, 'cidade', o.cidade, 'bairro', o.bairro, 'titulo', o.titulo,
           'funcao', o.funcao, 'porque', o.porque, 'distancia_m', o.distancia_m) order by o.n)
           filter (where o.n <= case when plano then 50 else 5 end), '[]'::jsonb),
         count(*)::integer
    into todos, total
    from ordem o;
  return jsonb_build_object('plano', plano, 'funcao', true, 'total', total, 'prontos', todos);
end
$$
;

-- a Triagem com IA: na vaga de estágio, começa pelos estudantes que combinam
CREATE OR REPLACE FUNCTION public.prontos_da_triagem(p_anuncio uuid)
 RETURNS TABLE(perfil_id uuid, mesma boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  eu uuid := public.conta_atual();
  v_cbo text;
begin
  perform privado.minha_vaga_qualquer(p_anuncio);
  -- a vaga de estágio: a Triagem começa pelos estudantes que combinam (migração 20271120120000)
  if exists (select 1 from public.anuncios a where a.id = p_anuncio and a.regime = 'estagio') then
    return query select e.perfil_id, e.resultado = 'sim' from privado.estudantes_da_vaga(p_anuncio, eu) e;
    return;
  end if;
  select f.cbo into v_cbo from privado.funcoes_das_vagas f where f.anuncio_id = p_anuncio;
  if v_cbo is null then
    return;
  end if;
  return query
  select l.perfil_id, bool_or((f ->> 'cbo') = v_cbo)
    from privado.leituras_curriculo l
    cross join jsonb_array_elements(l.funcoes) f
   where f ->> 'nivel' = 'pronto'
     and left(f ->> 'cbo', 4) = left(v_cbo, 4)
     and privado.curriculo_para_leitura(l.perfil_id)
     and not privado.ha_bloqueio(eu, l.perfil_id)
   group by l.perfil_id;
end
$$
;

-- 6. As vagas de estágio que já existem: o requisito do texto delas (02/12/2026) --------------------------------------

update public.anuncios a
   set estagio = x.estagio
  from (values
    -- "estudantes de Ciências Contábeis do 1º ao 5º período" (a vaga da cliente)
    ('d165cc63-e225-4585-a0a2-f98d5d29601b'::uuid,
     '{"niveis": ["superior"], "cursos": ["Ciências Contábeis"], "parecidos": false, "unidade": "periodo", "de": 1, "ate": 5}'::jsonb),
    -- "cursando Direito entre o 4º e o 8º período"
    ('7c1caf27-f4ed-42f1-8ca4-390e39fde51b'::uuid,
     '{"niveis": ["superior"], "cursos": ["Direito"], "parecidos": false, "unidade": "periodo", "de": 4, "ate": 8}'::jsonb),
    -- "cursando Psicologia, Administração, Gestão de RH ou áreas relacionadas"
    ('9eef8b86-9cf7-4430-9b12-e039a6143ad0'::uuid,
     '{"niveis": ["superior"], "cursos": ["Psicologia", "Administração", "Gestão de Recursos Humanos"], "parecidos": true, "unidade": "periodo", "de": null, "ate": null}'::jsonb),
    -- "estar regularmente matriculado no Ensino Médio"
    ('b2b84de3-58d0-42b2-ba88-b9cdb1182f3b'::uuid,
     '{"niveis": ["medio"], "cursos": [], "parecidos": false, "unidade": "ano", "de": null, "ate": null}'::jsonb),
    -- "Semestre: A partir do 2º semestre" (Ciências Contábeis)
    ('ed543767-454a-4a23-a107-a3f0209ea5af'::uuid,
     '{"niveis": ["superior"], "cursos": ["Ciências Contábeis"], "parecidos": false, "unidade": "periodo", "de": 2, "ate": null}'::jsonb)
  ) as x(id, estagio)
 where a.id = x.id and a.regime = 'estagio' and a.estagio is null;

-- 7. Os robôs que contam a nota (02/12/2026) --------------------------------------------------------------------------
-- A nota (src/lib/aderencia.ts) passa a contar a vaga de estágio pelo estudo (o curso e o período), e não pela
-- experiência. Os robôs que fazem a conta recebem o regime e o estágio da vaga (e, onde o currículo vem campo a campo,
-- o que a pessoa estuda agora): o convite do pacote, as vagas da semana, as regras, a Triagem com IA e o "Seu
-- currículo no mercado". Sem isso, mandavam a vaga de estágio a quem já se formou (o mesmo problema dos "prontos").

do $$
declare
  f text;
  novo text;
begin
  -- o convite do pacote: a vaga
  f := pg_get_functiondef('public.servidor_pacotes_para_convidar(text)'::regprocedure);
  if strpos(f, $t$'estagio', a.estagio$t$) = 0 then
    novo := replace(f, $t$'horario_detalhe', a.horario_detalhe, 'horario', a.horario))$t$,
                    $t$'horario_detalhe', a.horario_detalhe, 'horario', a.horario,
               'regime', a.regime, 'estagio', a.estagio))$t$);
    if novo = f then
      raise exception 'servidor_pacotes_para_convidar mudou: não achei a vaga';
    end if;
    execute novo;
  end if;

  -- as regras: a vaga e o currículo
  f := pg_get_functiondef('public.servidor_regras_pendentes(text,integer)'::regprocedure);
  if strpos(f, $t$'estudando', cv.estudando$t$) = 0 then
    novo := replace(f, $t$'conta_id', a.autor_id, 'endereco', a.endereco)$t$,
                    $t$'conta_id', a.autor_id, 'endereco', a.endereco,
                                         'regime', a.regime, 'estagio', a.estagio)$t$);
    novo := replace(novo, $t$'habilidades', cv.habilidades, 'estudos', cv.estudos)$t$,
                    $t$'habilidades', cv.habilidades, 'estudos', cv.estudos,
                                              'estudando', cv.estudando)$t$);
    if strpos(novo, $t$'estudando', cv.estudando$t$) = 0 or strpos(novo, $t$'estagio', a.estagio$t$) = 0 then
      raise exception 'servidor_regras_pendentes mudou: não achei a vaga ou o currículo';
    end if;
    execute novo;
  end if;

  -- a Triagem com IA: a vaga sem critérios (a IA escreve os critérios) e a vaga para ler (a pré-nota)
  f := pg_get_functiondef('public.servidor_copiloto_vagas_sem_criterios(text,integer)'::regprocedure);
  if strpos(f, $t$'estagio', a.estagio$t$) = 0 then
    novo := replace(f, $t$'cnh', a.cnh, 'jornada', a.jornada, 'perguntas', a.perguntas)$t$,
                    $t$'cnh', a.cnh, 'jornada', a.jornada, 'perguntas', a.perguntas,
             'estagio', a.estagio)$t$);
    if novo = f then
      raise exception 'servidor_copiloto_vagas_sem_criterios mudou: não achei a vaga';
    end if;
    execute novo;
  end if;

  f := pg_get_functiondef('public.servidor_copiloto_vagas_para_ler(text,integer,uuid)'::regprocedure);
  if strpos(f, $t$'estagio', a.estagio$t$) = 0 then
    novo := replace(f, $t$'jornada', a.jornada, 'horario_detalhe', a.horario_detalhe, 'perguntas', a.perguntas)$t$,
                    $t$'jornada', a.jornada, 'horario_detalhe', a.horario_detalhe, 'perguntas', a.perguntas,
             'regime', a.regime, 'estagio', a.estagio)$t$);
    if novo = f then
      raise exception 'servidor_copiloto_vagas_para_ler mudou: não achei a vaga';
    end if;
    execute novo;
  end if;
end
$$;

-- a candidatura pelo WhatsApp (migração 20270927120000): na vaga de estágio, o requisito e o estudo do currículo, para
-- a pergunta do período logo depois de se candidatar
do $$
declare
  f text;
  novo text;
begin
  f := pg_get_functiondef('public.servidor_whatsapp_candidatar(text,text,text)'::regprocedure);
  if strpos(f, $t$'estudo', case when a.regime = 'estagio'$t$) = 0 then
    novo := replace(f,
      $t$'tem_curriculo', exists (select 1 from public.curriculos cv where cv.perfil_id = v_conta));$t$,
      $t$'tem_curriculo', exists (select 1 from public.curriculos cv where cv.perfil_id = v_conta),
    'estagio', case when a.regime = 'estagio' then privado.requisito_do_estagio(a.estagio, a.escolaridade_minima) end,
    'estudo', case when a.regime = 'estagio' then
                (select jsonb_build_object('escolaridade', cv.escolaridade, 'curso', cv.curso, 'estudos', cv.estudos,
                                           'estudando', cv.estudando)
                   from public.curriculos cv where cv.perfil_id = v_conta) end);$t$);
    if novo = f then
      raise exception 'servidor_whatsapp_candidatar mudou: não achei a resposta do fim';
    end if;
    execute novo;
  end if;
end
$$;

-- as vagas da semana ("Vagas que combinam"): mais o regime e o estágio
drop function if exists public.servidor_combinam_vagas(text, integer);
create function public.servidor_combinam_vagas(p_chave text, p_dias integer default 7)
returns table (id uuid, autor_id uuid, autor_nome text, titulo text, descricao text, escolaridade_minima text,
               experiencia text, cnh text, cidade text, bairro text, jornada text, horario_detalhe jsonb,
               horario text, criado_em timestamptz, regime text, estagio jsonb)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  return query
  select a.id, a.autor_id, p.nome, a.titulo, a.descricao, a.escolaridade_minima, a.experiencia, a.cnh, a.cidade,
         a.bairro, a.jornada, to_jsonb(a.horario_detalhe), a.horario, a.criado_em, a.regime, a.estagio
    from public.anuncios a
    join public.perfis p on p.id = a.autor_id
   where a.tipo = 'vaga' and a.status = 'ativo' and a.preenchida_em is null and a.expira_em > now()
     and a.criado_em > now() - make_interval(days => least(greatest(coalesce(p_dias, 7), 1), 90))
     and not coalesce(p.suspenso_ate > now(), false)
   order by a.criado_em desc
   limit 800;
end
$$;
revoke execute on function public.servidor_combinam_vagas(text, integer) from public;
grant execute on function public.servidor_combinam_vagas(text, integer) to anon, authenticated, service_role;

-- "Seu currículo no mercado": mais o regime e o estágio
drop function if exists public.servidor_vagas_do_mercado(text, integer);
create function public.servidor_vagas_do_mercado(p_chave text, p_dias integer default 60)
returns table (id uuid, autor_id uuid, titulo text, descricao text, escolaridade_minima text, experiencia text,
               cnh text, cidade text, bairro text, jornada text, horario_detalhe jsonb, horario text,
               pagamento_valor numeric, pagamento_unidade text, cbo text, criado_em timestamptz, no_ar boolean,
               regime text, estagio jsonb)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  return query
  select a.id, a.autor_id, a.titulo, left(a.descricao, 1500), a.escolaridade_minima, a.experiencia, a.cnh,
         a.cidade, a.bairro, a.jornada, to_jsonb(a.horario_detalhe), a.horario, a.pagamento_valor,
         a.pagamento_unidade, f.cbo, a.criado_em,
         (a.status = 'ativo' and a.preenchida_em is null and a.expira_em > now()), a.regime, a.estagio
    from public.anuncios a
    join public.perfis p on p.id = a.autor_id
    left join privado.funcoes_das_vagas f on f.anuncio_id = a.id
   where a.tipo = 'vaga' and a.status in ('ativo', 'pausado', 'encerrado', 'expirado')
     and not coalesce(p.suspenso_ate > now(), false)
     and ((a.status = 'ativo' and a.preenchida_em is null and a.expira_em > now())
          or a.criado_em > now() - make_interval(days => least(greatest(coalesce(p_dias, 60), 1), 120)))
   order by a.criado_em desc
   limit 1500;
end
$$;
revoke execute on function public.servidor_vagas_do_mercado(text, integer) from public;
grant execute on function public.servidor_vagas_do_mercado(text, integer) to anon, authenticated, service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271120120000_estagio_curso_e_periodo');
