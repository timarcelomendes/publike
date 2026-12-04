-- O lembrete para completar o currículo curto (04/12/2026, claude/plano-redesenho-para-o-publico.md, item 1.5). O
-- currículo em três toques (o quadro da vaga, depois da candidatura) salva só a função, o tempo de experiência e o
-- bairro; o lembrete de antes (lembrar_curriculos) só olha quem está sem currículo, e essa pessoa saía da lista.
-- Agora, um dia depois de salvar um currículo curto, um aviso só (o sino e o e-mail 'completar_curriculo', no grupo
-- dos convites, com o "parar de receber"): falta onde trabalhou, o que sabe fazer e até onde estudou.
-- Curto: sem escolaridade, sem habilidades, sem cursos, sem estudos, sem PDF, sem resumo e sem nenhuma experiência
-- com o lugar. Pode rodar de novo.

create table if not exists privado.lembretes_completar (
  perfil_id uuid primary key references public.perfis (id) on delete cascade,
  enviado_em timestamptz not null default now(),
  anuncio_id uuid
);
revoke all on privado.lembretes_completar from public, anon, authenticated;

-- o e-mail, no grupo dos convites do Publike (quem desligou não recebe)
do $$
declare
  f text;
  antes text;
begin
  f := pg_get_functiondef('privado.grupo_do_aviso(text)'::regprocedure);
  if strpos(f, '''completar_curriculo''') = 0 then
    antes := f;
    f := replace(f, '''lembrete_curriculo'', ''novidade_contrata'') then ''convites''',
                 '''lembrete_curriculo'', ''novidade_contrata'', ''completar_curriculo'') then ''convites''');
    if f = antes then
      raise exception 'privado.grupo_do_aviso mudou: não achei a lista dos convites';
    end if;
    execute f;
  end if;
end
$$;

insert into public.modelos_email
  (chave, grupo, ordem, nome, descricao, variaveis, assunto, corpo, botao, assunto_padrao, corpo_padrao, botao_padrao)
select v.chave, v.grupo, v.ordem, v.nome, v.descricao, v.variaveis, v.assunto, v.corpo, v.botao, v.assunto, v.corpo, v.botao
  from (values
    ('completar_curriculo', 'usuarios', 24, 'Lembrete: completar o currículo curto',
     'Uma vez, um dia depois de salvar um currículo curto (o de três toques, na vaga): falta onde trabalhou, o que sabe fazer e até onde estudou.',
     array['nome', 'quem', 'titulo', 'motivo', 'link'],
     'Complete o seu currículo no Publike',
     E'Oi, {{nome}}.\n\n{{motivo}}\n\n'
     || E'Com mais um pouco, quem contrata entende melhor o que você já fez:\n\n'
     || E'• Onde você trabalhou e por quanto tempo.\n'
     || E'• O que você sabe fazer.\n'
     || E'• Até onde você estudou.\n\n'
     || E'Leva uns 2 minutos. Dá para contar falando, que o Publike preenche.',
     'Completar meu currículo')
  ) as v(chave, grupo, ordem, nome, descricao, variaveis, assunto, corpo, botao)
on conflict (chave) do nothing;

create or replace function privado.lembrar_completar_curriculos(p_agora timestamptz default now(), p_limite integer default 100)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hora integer := extract(hour from p_agora at time zone 'America/Sao_Paulo');
  c record;
  v_anuncio uuid;
  v_titulo text;
  v_empresa text;
  v_motivo text;
  v_aviso text;
  n integer := 0;
begin
  -- de madrugada e à noite, nada (fica para a próxima rodada das 8h)
  if v_hora < 8 or v_hora >= 20 then
    return 0;
  end if;

  for c in
    select p.id
      from public.perfis p
      join public.curriculos cv on cv.perfil_id = p.id
      left join privado.modos_da_conta m on m.conta_id = p.id
     where p.tipo = 'pessoa'
       and (p.suspenso_ate is null or p.suspenso_ate <= p_agora)
       and (m.modos is null or 'trabalhar' = any (m.modos))
       -- um dia depois de salvar (só os da última semana), uma vez por pessoa
       and cv.atualizado_em between p_agora - interval '7 days' and p_agora - interval '1 day'
       and not exists (select 1 from privado.lembretes_completar lc where lc.perfil_id = p.id)
       -- o currículo curto
       and cv.escolaridade is null and cv.resumo is null and cv.arquivo is null
       and cardinality(cv.habilidades) = 0 and cardinality(cv.cursos) = 0 and jsonb_array_length(cv.estudos) = 0
       and not exists (select 1 from jsonb_array_elements(cv.experiencias) e
                        where nullif(btrim(e ->> 'onde'), '') is not null)
       -- a equipe fica de fora
       and not exists (select 1 from public.moderadores mo where mo.perfil_id = p.id)
       and not exists (select 1 from privado.painel_no_site ps where ps.usuario_id = p.id)
     order by cv.atualizado_em
     limit least(greatest(coalesce(p_limite, 100), 1), 500)
  loop
    -- a vaga mais recente da candidatura que ainda espera a resposta (ou já deu match)
    v_anuncio := null;
    v_titulo := null;
    v_empresa := null;
    select a.id, a.titulo,
           case when a.contratante_confidencial then 'a empresa'
                else coalesce(nullif(btrim(a.contratante), ''), pa.nome, 'a empresa') end
      into v_anuncio, v_titulo, v_empresa
      from public.curtidas cu
      join public.anuncios a on a.id = cu.anuncio_id and a.tipo = 'vaga'
      left join public.perfis pa on pa.id = a.autor_id
     where cu.perfil_id = c.id and cu.status in ('pendente', 'match')
     order by cu.criado_em desc
     limit 1;

    if v_anuncio is not null then
      v_motivo := 'Você se candidatou a “' || v_titulo || '” com o currículo curto: ' || v_empresa
                  || ' vê só a função e o tempo de experiência.';
      v_aviso := 'Seu currículo está curto: ' || v_empresa || ' vê só a função em “' || v_titulo
                 || '”. Complete em uns 2 minutos.';
    else
      v_motivo := 'O seu currículo no Publike ainda está curto: tem só a função e o tempo de experiência.';
      v_aviso := 'Seu currículo está curto: complete com onde você trabalhou e o que sabe fazer.';
    end if;

    -- no sino, um convite do currículo de cada vez: o novo tira o anterior
    delete from public.notificacoes nt where nt.destinatario_id = c.id and nt.tipo = 'convite_curriculo';
    insert into public.notificacoes (destinatario_id, tipo, anuncio_id, texto, link)
    values (c.id, 'convite_curriculo', v_anuncio, v_aviso, '/perfil/curriculo');
    perform privado.enfileirar_email(c.id, 'completar_curriculo', jsonb_build_object(
      'motivo', v_motivo,
      'titulo', coalesce(v_titulo, ''),
      'quem', coalesce(v_empresa, ''),
      'caminho', '/perfil/curriculo'));

    insert into privado.lembretes_completar (perfil_id, enviado_em, anuncio_id)
    values (c.id, p_agora, v_anuncio)
    on conflict (perfil_id) do nothing;
    n := n + 1;
  end loop;
  return n;
end
$$;
revoke execute on function privado.lembrar_completar_curriculos(timestamptz, integer) from public, anon, authenticated;

-- a rodada dos lembretes do currículo (filas.ts) faz os dois
create or replace function public.servidor_lembrar_curriculos(p_chave text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  return privado.lembrar_curriculos() + privado.lembrar_completar_curriculos();
end
$$;

select privado.migracao_aplicada('20271210120000_completar_o_curriculo_curto');
