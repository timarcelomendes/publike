-- A vaga parada (08/12/2026, Marcelo: "quero criar algo para engajar vagas sem curtidas", e "sim" para o diagnóstico à
-- empresa e a divulgação fora do Publike). Em produção, 16 das 157 vagas no ar não tinham nenhuma curtida: quase todas
-- de escritório ou especializadas, ou fora de Goiânia, onde a base quase não tem currículo da área (o "Convite para
-- quem está pronto" já chamava quem havia). Vaga com salário teve 7,9 curtidas em média em 60 dias; sem salário, 4,4.
--
-- Agora, com 48 horas no ar sem nenhuma curtida (e até 30 dias), a empresa recebe uma vez o aviso novo 'vaga_parada'
-- no sino e no celular; com 60 horas (e pelo menos 12 depois do sino), se a vaga segue sem curtida, o mesmo
-- diagnóstico por e-mail (Marcelo: "48h sai via sino, 60h sai via e-mail"). Nunca WhatsApp. O aviso diz quantas vezes
-- a vaga foi vista, o que mais falta nela e, quando a base tem poucos currículos da área na cidade, o convite para levar
-- a vaga aos grupos e ao LinkedIn. O texto sai do site (src/lib/servidor/vagas-paradas.ts, pela Saúde da vaga). Das 8h
-- às 20h. Pode rodar de novo.

create table if not exists privado.vagas_paradas_avisadas (
  anuncio_id uuid primary key references public.anuncios (id) on delete cascade,
  avisada_em timestamptz not null default now(),
  -- o e-mail das 60 horas
  email_em timestamptz
);
alter table privado.vagas_paradas_avisadas add column if not exists email_em timestamptz;
alter table privado.vagas_paradas_avisadas enable row level security;
revoke all on privado.vagas_paradas_avisadas from public, anon, authenticated;

-- as vagas paradas da vez, com a etapa: 'sino' (48 horas, ainda sem aviso) ou 'email' (60 horas, o sino há 12 horas ou
-- mais e ainda sem e-mail). Os campos da Saúde da vaga, as visitas e quantos currículos da família da função (os 4
-- primeiros dígitos da CBO) a base tem na cidade da vaga (null: a vaga ainda sem função)
create or replace function public.servidor_vagas_paradas(p_chave text, p_limite integer default 20)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  hora integer := extract(hour from now() at time zone 'America/Sao_Paulo');
begin
  perform privado.exigir_servidor(p_chave);
  if hora < 8 or hora >= 20 then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(x.v order by x.criado_em)
      from (
        select a.criado_em,
               jsonb_build_object(
                 'etapa', case when pa.anuncio_id is null then 'sino' else 'email' end,
                 'id', a.id, 'autor_id', a.autor_id, 'titulo', a.titulo, 'cidade', a.cidade, 'bairro', a.bairro,
                 'status', a.status, 'expira_em', a.expira_em, 'criado_em', a.criado_em, 'descricao', a.descricao,
                 'pagamento_valor', a.pagamento_valor, 'beneficios', a.beneficios, 'beneficios_lista', a.beneficios_lista,
                 'beneficios_extras', a.beneficios_extras, 'horario', a.horario, 'jornada', a.jornada,
                 'horario_detalhe', a.horario_detalhe, 'escolaridade_minima', a.escolaridade_minima,
                 'experiencia', a.experiencia, 'cnh', a.cnh, 'perguntas', a.perguntas,
                 'visitas', coalesce((select v.total from public.anuncio_visitas v where v.anuncio_id = a.id), 0),
                 'da_area', (
                   select case when fv.cbo is null then null else (
                            select count(distinct l.perfil_id)
                              from privado.leituras_curriculo l
                              join public.perfis p on p.id = l.perfil_id
                             cross join jsonb_array_elements(
                               case when jsonb_typeof(l.funcoes) = 'array' then l.funcoes else '[]'::jsonb end) f
                             where left(f ->> 'cbo', 4) = left(fv.cbo, 4)
                               and lower(public.sem_acento(p.cidade)) = lower(public.sem_acento(a.cidade))) end
                     from (select (select x.cbo from privado.funcoes_das_vagas x where x.anuncio_id = a.id) as cbo) fv
                 )
               ) as v
          from public.anuncios a
          join public.perfis dono on dono.id = a.autor_id
          left join privado.vagas_paradas_avisadas pa on pa.anuncio_id = a.id
         where a.tipo = 'vaga' and a.status = 'ativo' and a.preenchida_em is null and a.expira_em > now()
           and a.criado_em < now() - interval '48 hours' and a.criado_em > now() - interval '30 days'
           and coalesce(a.candidatura, '') <> 'site'
           and (dono.suspenso_ate is null or dono.suspenso_ate < now())
           and not exists (select 1 from public.curtidas c where c.anuncio_id = a.id)
           and (pa.anuncio_id is null
                or (pa.email_em is null and pa.avisada_em < now() - interval '12 hours'
                    and a.criado_em < now() - interval '60 hours'))
         order by a.criado_em
         limit least(greatest(coalesce(p_limite, 20), 1), 50)
      ) x), '[]'::jsonb);
end
$$;

-- o aviso à empresa (uma vez por etapa; confere de novo que segue parada): 'sino' (o sino e o celular) ou 'email'
drop function if exists public.servidor_vaga_parada_avisar(text, uuid, text);
create or replace function public.servidor_vaga_parada_avisar(p_chave text, p_anuncio uuid, p_texto text,
                                                              p_etapa text default 'sino')
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  a public.anuncios;
begin
  perform privado.exigir_servidor(p_chave);
  select * into a from public.anuncios x
   where x.id = p_anuncio and x.tipo = 'vaga' and x.status = 'ativo' and x.preenchida_em is null
     and x.expira_em > now();
  if a.id is null or exists (select 1 from public.curtidas c where c.anuncio_id = p_anuncio)
     or coalesce(btrim(p_texto), '') = '' then
    return false;
  end if;
  if p_etapa = 'email' then
    update privado.vagas_paradas_avisadas set email_em = now()
     where anuncio_id = p_anuncio and email_em is null;
    if not found then
      return false;
    end if;
    perform privado.enfileirar_email(a.autor_id, 'vaga_parada', jsonb_build_object(
      'quem', 'Publike', 'titulo', a.titulo, 'motivo', left(btrim(p_texto), 300), 'depois', '',
      'caminho', '/painel/anuncio/' || p_anuncio));
    return true;
  end if;
  insert into privado.vagas_paradas_avisadas (anuncio_id) values (p_anuncio) on conflict do nothing;
  if not found then
    return false;
  end if;
  insert into public.notificacoes (destinatario_id, tipo, anuncio_id, texto, link)
  values (a.autor_id, 'vaga_parada', p_anuncio, left(btrim(p_texto), 300), '/painel/anuncio/' || p_anuncio);
  return true;
end
$$;

-- o modelo do e-mail (Admin › E-mails)
insert into public.modelos_email
  (chave, grupo, ordem, nome, descricao, variaveis, assunto, corpo, botao, assunto_padrao, corpo_padrao, botao_padrao)
select v.chave, v.grupo, v.ordem, v.nome, v.descricao, v.variaveis, v.assunto, v.corpo, v.botao, v.assunto, v.corpo, v.botao
  from (values
    ('vaga_parada', 'usuarios', 5, 'Vaga parada',
     'Para quem contrata: a vaga está no ar há 60 horas sem nenhuma curtida (o sino avisou com 48). Uma vez por vaga, com quantas vezes foi vista, o que mais falta nela e, com poucos currículos da área na cidade, o convite para divulgar nos grupos e no LinkedIn.',
     array['nome', 'motivo', 'link'],
     'Sua vaga ainda está sem candidato',
     E'Oi, {{nome}}.\n\n{{motivo}}',
     'Ver a vaga')
  ) as v(chave, grupo, ordem, nome, descricao, variaveis, assunto, corpo, botao)
on conflict (chave) do update
  set nome = excluded.nome, descricao = excluded.descricao, variaveis = excluded.variaveis,
      assunto = case when modelos_email.assunto = modelos_email.assunto_padrao then excluded.assunto
                     else modelos_email.assunto end,
      corpo = case when modelos_email.corpo = modelos_email.corpo_padrao then excluded.corpo
                   else modelos_email.corpo end,
      botao = case when modelos_email.botao = modelos_email.botao_padrao then excluded.botao
                   else modelos_email.botao end,
      assunto_padrao = excluded.assunto_padrao, corpo_padrao = excluded.corpo_padrao,
      botao_padrao = excluded.botao_padrao;

revoke execute on function public.servidor_vagas_paradas(text, integer),
  public.servidor_vaga_parada_avisar(text, uuid, text, text) from public;
grant execute on function public.servidor_vagas_paradas(text, integer),
  public.servidor_vaga_parada_avisar(text, uuid, text, text) to anon, authenticated, service_role;

-- o aviso novo no sino, no celular e nas preferências (o grupo "andamento", como o 'parados'), fora do gatilho do
-- e-mail
do $$
declare
  f text;
  antes text;
  t text;
begin
  select pg_get_constraintdef(c.oid) into t from pg_constraint c
   where c.conrelid = 'public.notificacoes'::regclass and c.conname = 'notificacoes_tipo_check';
  if strpos(t, '''vaga_parada''') = 0 then
    if strpos(t, '''desafio_resultado''::text') = 0 then
      raise exception 'notificacoes_tipo_check sem desafio_resultado: %', t;
    end if;
    t := replace(t, '''desafio_resultado''::text', '''desafio_resultado''::text, ''vaga_parada''::text');
    alter table public.notificacoes drop constraint notificacoes_tipo_check;
    execute 'alter table public.notificacoes add constraint notificacoes_tipo_check ' || t;
  end if;

  f := pg_get_functiondef('privado.grupo_do_aviso(text)'::regprocedure);
  if strpos(f, '''vaga_parada''') = 0 then
    antes := f;
    f := replace(f, '''vaga_encerrada'', ''chamar_empresa'') then ''andamento''',
                 '''vaga_encerrada'', ''chamar_empresa'', ''vaga_parada'') then ''andamento''');
    if f = antes then
      raise exception 'privado.grupo_do_aviso mudou: não achei a lista do andamento';
    end if;
    execute f;
  end if;

  -- o e-mail não sai pelo gatilho: sai às 60 horas, pela servidor_vaga_parada_avisar
  select pg_get_triggerdef(g.oid) into t from pg_trigger g
   where g.tgrelid = 'public.notificacoes'::regclass and g.tgname = 'notificacoes_por_email';
  if strpos(t, '''vaga_parada''') = 0 then
    if strpos(t, 'new.tipo <> ALL (ARRAY[''recado_no_ar''::text') = 0 then
      raise exception 'notificacoes_por_email mudou: %', t;
    end if;
    t := replace(t, 'new.tipo <> ALL (ARRAY[''recado_no_ar''::text',
                 'new.tipo <> ALL (ARRAY[''vaga_parada''::text, ''recado_no_ar''::text');
    drop trigger notificacoes_por_email on public.notificacoes;
    execute t;
  end if;

  select pg_get_triggerdef(g.oid) into t from pg_trigger g
   where g.tgrelid = 'public.notificacoes'::regclass and g.tgname = 'notificacoes_para_celular';
  if strpos(t, '''vaga_parada''') = 0 then
    if strpos(t, '''desafio_resultado''::text]') = 0 then
      raise exception 'notificacoes_para_celular mudou: %', t;
    end if;
    t := replace(t, '''desafio_resultado''::text]', '''desafio_resultado''::text, ''vaga_parada''::text]');
    drop trigger notificacoes_para_celular on public.notificacoes;
    execute t;
  end if;
end
$$;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271227120000_vaga_parada');
