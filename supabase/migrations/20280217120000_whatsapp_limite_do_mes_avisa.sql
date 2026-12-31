-- O limite do mês do WhatsApp não some mais com aviso importante (31/12/2026). As 2.000 mensagens de dezembro acabaram às
-- 9h04 do dia 31: a fila parou sem avisar ninguém, uma entrevista e quatro matches ficaram esperando, e o e-mail à equipe
-- dizia só "parado na fila". Pode rodar de novo.
--
--   1. entrevista, lembrete de entrevista e match continuam saindo com o limite do mês cheio, até 10% a mais (com 2.000,
--      mais 200: US$ 1,36). O limite em 0 continua sendo nada; o limite do dia continua valendo para todos.
--   2. a equipe recebe um e-mail em 80% e outro em 100% do limite, uma vez de cada por mês e por limite (mudou o limite,
--      valem de novo).
--   3. o e-mail do aviso parado diz o motivo.
--
-- public.servidor_whatsapp_pegar e public.servidor_alertar_avisos_criticos são as de antes, com só estas mudanças.

-- o mês e o limite do último e-mail ("2026-12:2000")
alter table privado.config_whatsapp add column if not exists limite_mes_aviso80 text;
alter table privado.config_whatsapp add column if not exists limite_mes_aviso100 text;

create or replace function privado.whatsapp_reserva_do_mes(p_limite integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select ceil(greatest(coalesce(p_limite, 0), 0) * 0.1)::integer
$$;
revoke all on function privado.whatsapp_reserva_do_mes(integer) from public, anon, authenticated;

create or replace function privado.whatsapp_enviadas_no_mes()
returns integer
language sql
stable
set search_path = ''
as $$
  select count(*)::integer from privado.fila_whatsapp f where f.enviada_em >= privado.whatsapp_inicio_do_mes()
$$;
revoke all on function privado.whatsapp_enviadas_no_mes() from public, anon, authenticated;

insert into public.modelos_email
  (chave, grupo, ordem, nome, descricao, variaveis, assunto, corpo, botao, assunto_padrao, corpo_padrao, botao_padrao)
select v.chave, v.grupo, v.ordem, v.nome, v.descricao, v.variaveis, v.assunto, v.corpo, v.botao, v.assunto, v.corpo, v.botao
  from (values
    ('aviso_whatsapp_limite', 'equipe', 64, 'Limite do mês dos avisos do WhatsApp',
     'Aviso para a equipe quando os avisos do WhatsApp (candidato novo, match, entrevista) chegam a 80% do limite do mês e '
       || 'quando chegam ao limite. Uma vez de cada por mês.',
     array['enviadas', 'limite', 'situacao'],
     'WhatsApp: {{enviadas}} de {{limite}} avisos do mês',
     E'O WhatsApp do Publike já mandou {{enviadas}} dos {{limite}} avisos do limite deste mês.\n\n{{situacao}}\n\n'
       || 'Para mudar o limite, vá em Admin › WhatsApp › Parâmetros, no campo "Por mês". A conta zera no dia 1º.',
     null::text)
  ) as v(chave, grupo, ordem, nome, descricao, variaveis, assunto, corpo, botao)
on conflict (chave) do nothing;

create or replace function privado.avisar_limite_do_mes()
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  c privado.config_whatsapp;
  v_enviadas integer;
  v_reserva integer;
  v_marca text;
begin
  select * into c from privado.config_whatsapp where id;
  if not found or not c.ativo or c.limite_mes <= 0 then
    return;
  end if;
  v_marca := to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM') || ':' || c.limite_mes;
  if c.limite_mes_aviso100 is not distinct from v_marca then
    return;
  end if;
  v_enviadas := privado.whatsapp_enviadas_no_mes();
  v_reserva := privado.whatsapp_reserva_do_mes(c.limite_mes);
  if v_enviadas >= c.limite_mes then
    update privado.config_whatsapp set limite_mes_aviso100 = v_marca, limite_mes_aviso80 = v_marca where id;
    perform privado.avisar_equipe('aviso_whatsapp_limite', jsonb_build_object(
      'enviadas', v_enviadas, 'limite', c.limite_mes,
      'situacao', 'Chegou ao limite: agora só saem entrevista e match, até ' || v_reserva || ' a mais. Os outros avisos '
        || 'ficam no sino do site e, para quem tem e-mail, no e-mail.',
      'caminho', '/admin/whatsapp?aba=parametros'));
  elsif v_enviadas >= c.limite_mes * 0.8 and c.limite_mes_aviso80 is distinct from v_marca then
    update privado.config_whatsapp set limite_mes_aviso80 = v_marca where id;
    perform privado.avisar_equipe('aviso_whatsapp_limite', jsonb_build_object(
      'enviadas', v_enviadas, 'limite', c.limite_mes,
      'situacao', 'Passou de 80%. No limite, só saem entrevista e match, até ' || v_reserva || ' a mais, até o dia 1º.',
      'caminho', '/admin/whatsapp?aba=parametros'));
  end if;
end
$$;
revoke all on function privado.avisar_limite_do_mes() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.servidor_whatsapp_pegar(p_chave text, p_limite integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  cfg privado.config_whatsapp;
  v_hora integer := extract(hour from now() at time zone 'America/Sao_Paulo');
  v_saidas integer;
  v_folga integer;
  v_so_urgentes boolean := false;
  v_teste text[];
  v_limite_conta integer;
  v_pessoa boolean;
  v_plano boolean;
  v_limite_mes integer;
  r record;
  v_itens jsonb := '[]'::jsonb;
  v_n integer := 0;
  v_ultima timestamptz;
  v_enviando boolean;
  v_na_conta integer;
  v_primeira timestamptz;
  v_na_semana integer;
  v_primeira_da_semana timestamptz;
begin
  perform privado.exigir_servidor(p_chave);
  select * into cfg from privado.config_whatsapp where id;
  if not found or not cfg.ativo then
    return jsonb_build_object('ativo', false, 'itens', '[]'::jsonb);
  end if;

  -- o que ficou "enviando" (o robô caiu no meio): não manda de novo, para não repetir
  update privado.fila_whatsapp f set situacao = 'falhou', motivo = 'sem confirmação do envio'
   where f.situacao = 'enviando' and f.enviando_em < now() - interval '15 minutes';
  -- o aviso que esperou demais já não serve (um dia, se o Admin não mudou); as perguntas de retorno esperam a vez
  -- (uma de cada por pessoa por dia) e valem 7 dias
  update privado.fila_whatsapp f
     set situacao = 'descartada',
         motivo = case when f.tipo in ('te_respondeu', 'conquista_pergunta') then 'venceu (mais de 7 dias esperando a vez)'
                       when cfg.validade_horas = 24 then 'venceu (mais de um dia na fila)'
                       else format('venceu (mais de %s horas na fila)', cfg.validade_horas) end
   where f.situacao = 'pendente'
     and f.criado_em < now() - case when f.tipo in ('te_respondeu', 'conquista_pergunta') then interval '7 days'
                                    else make_interval(hours => cfg.validade_horas) end;
  -- a fila guarda 90 dias (os números do Admin usam 30); a resposta automática, 2 dias
  delete from privado.fila_whatsapp f where f.criado_em < now() - interval '90 days';
  delete from privado.whatsapp_respostas_auto ra where ra.em < now() - interval '2 days';

  -- só no horário do Admin (das 8h às 21h, se ninguém mudou; hora de Goiânia)
  if v_hora < cfg.hora_inicio or v_hora >= cfg.hora_fim then
    return jsonb_build_object('ativo', true, 'fora_do_horario', true, 'itens', '[]'::jsonb);
  end if;

  select count(*) into v_saidas from privado.fila_whatsapp f
   where f.enviada_em > now() - interval '24 hours';
  v_folga := greatest(cfg.limite_dia - v_saidas, 0);
  if v_folga = 0 then
    return jsonb_build_object('ativo', true, 'limite_do_dia', true, 'itens', '[]'::jsonb);
  end if;
  -- o limite do mês (o teto do gasto): conta do dia 1 deste mês, no horário de Goiânia
  select count(*) into v_saidas from privado.fila_whatsapp f
   where f.enviada_em >= privado.whatsapp_inicio_do_mes();
  -- no limite do mês, entrevista e match ainda saem, pela reserva de 10% (31/12/2026)
  if v_saidas >= cfg.limite_mes then
    v_so_urgentes := true;
    v_folga := least(v_folga, greatest(cfg.limite_mes + privado.whatsapp_reserva_do_mes(cfg.limite_mes) - v_saidas, 0));
  else
    v_folga := least(v_folga, cfg.limite_mes - v_saidas);
  end if;
  if v_folga = 0 then
    return jsonb_build_object('ativo', true, 'limite_do_mes', true, 'itens', '[]'::jsonb);
  end if;
  select coalesce(array_agg(privado.chave_do_numero(n)), '{}') into v_teste from unnest(cfg.numeros_teste) n;

  -- o mais importante primeiro (quando a conta chega no limite do dia, o que fica de fora é o de menos); no empate,
  -- o mais antigo (as perguntas que esperam a vez voltam juntas no dia seguinte)
  for r in
    select f.*
      from privado.fila_whatsapp f
     where f.situacao = 'pendente' and f.enviar_depois_de <= now()
       and (not v_so_urgentes or f.tipo in ('entrevista', 'entrevista_lembrete', 'match'))
     order by case when f.tipo in ('entrevista_lembrete', 'entrevista', 'match') then 1
                   when f.tipo in ('lembrete_curtida', 'dispensada', 'mensagem') then 3
                   else 2 end,
              f.enviar_depois_de, f.criado_em, f.id
     limit least(greatest(coalesce(p_limite, 30), 1), 100)
     for update skip locked
  loop
    -- o modo de teste: só os números da lista
    if not cfg.para_todos and not (privado.chave_do_numero(r.numero) = any (v_teste)) then
      update privado.fila_whatsapp set situacao = 'descartada', motivo = 'modo de teste' where id = r.id;
      continue;
    end if;
    -- parou depois de entrar na fila
    if privado.numero_do_whatsapp(r.conta_id) is null then
      update privado.fila_whatsapp set situacao = 'descartada', motivo = 'parou de receber' where id = r.id;
      continue;
    end if;
    -- desligou este aviso depois de ele entrar na fila
    if exists (select 1 from privado.whatsapp_permissoes w where w.conta_id = r.conta_id and r.tipo = any (w.tipos_desligados)) then
      update privado.fila_whatsapp set situacao = 'descartada', motivo = 'desligou este aviso' where id = r.id;
      continue;
    end if;
    -- o aviso desligado em Admin › WhatsApp depois de ele entrar na fila (14/12/2026)
    if r.tipo = any (cfg.tipos_desligados) then
      update privado.fila_whatsapp set situacao = 'descartada', motivo = 'aviso desligado no WhatsApp' where id = r.id;
      continue;
    end if;
    -- já viu no Publike (ou o aviso saiu do sino): não precisa do WhatsApp
    if r.tipo = 'curtida' then
      if not exists (select 1 from public.notificacoes n
                      where n.destinatario_id = r.conta_id and n.tipo = 'curtida' and n.anuncio_id = r.anuncio_id
                        and not n.lida and n.criado_em >= r.criado_em - interval '1 minute') then
        update privado.fila_whatsapp set situacao = 'descartada', motivo = 'já viu no Publike' where id = r.id;
        continue;
      end if;
    elsif r.tipo = 'match' and r.quantos > 1 then
      -- os aceites juntos: só não sai se a pessoa viu todos no Publike
      if not exists (select 1 from public.notificacoes n
                      where n.destinatario_id = r.conta_id and n.tipo = 'match'
                        and not n.lida and n.criado_em >= r.criado_em - interval '1 minute') then
        update privado.fila_whatsapp set situacao = 'descartada', motivo = 'já viu no Publike' where id = r.id;
        continue;
      end if;
    elsif r.notificacao_id is not null
          and not exists (select 1 from public.notificacoes n where n.id = r.notificacao_id and not n.lida) then
      -- lido no Publike, ou apagado do sino (trocado por um mais novo, como a pergunta repetida)
      update privado.fila_whatsapp
         set situacao = 'descartada',
             motivo = case when exists (select 1 from public.notificacoes n where n.id = r.notificacao_id)
                           then 'já viu no Publike' else 'saiu do sino' end
       where id = r.id;
      continue;
    end if;
    v_pessoa := exists (select 1 from public.perfis p where p.id = r.conta_id and p.tipo = 'pessoa');
    -- quem contrata: o limite do mês, o do grátis ou o do plano (30 e 300, se o Admin não mudou)
    if not v_pessoa then
      v_plano := privado.whatsapp_com_plano(r.conta_id);
      v_limite_mes := case when v_plano then cfg.limite_mes_plano else cfg.limite_mes_gratis end;
      if privado.whatsapp_usadas_no_mes(r.conta_id) >= v_limite_mes then
        update privado.fila_whatsapp
           set situacao = 'descartada',
               motivo = case when v_plano then 'limite do mês do plano' else 'limite do mês do grátis' end
         where id = r.id;
        perform privado.avisar_limite_do_whatsapp(r.conta_id, v_plano, v_limite_mes);
        continue;
      end if;
    end if;
    -- uma vez por candidatura (14/12/2026, com a nota do número vermelha na Meta): "A empresa te respondeu?" e "Deu
    -- certo?" não se repetem na mesma vaga, nem o "Fulano ainda aguarda o retorno" da mesma pessoa na mesma vaga
    if r.tipo in ('te_respondeu', 'conquista_pergunta', 'ainda_espera')
       and exists (select 1 from privado.fila_whatsapp f
                    where f.conta_id = r.conta_id and f.tipo = r.tipo and f.id <> r.id
                      and f.anuncio_id is not distinct from r.anuncio_id
                      and (r.tipo <> 'ainda_espera' or f.ator_id is not distinct from r.ator_id)
                      and (f.enviada_em is not null or f.situacao = 'enviando')) then
      update privado.fila_whatsapp set situacao = 'descartada', motivo = 'já foi nesta candidatura' where id = r.id;
      continue;
    end if;
    -- as perguntas de retorno ("A empresa te respondeu?", "Deu certo?"; 07/12/2026, com a nota do número amarela na
    -- Meta): no máximo uma a cada 3 dias por pessoa, somando as duas, a mais antiga primeiro (a ordem da fila); as outras
    -- esperam a vez, com os mesmos botões (valem 7 dias). Quem deixou as 2 últimas sem resposta (nem pelo WhatsApp nem
    -- no site) fica 14 dias sem pergunta pelo WhatsApp: a pergunta continua no sino
    if r.tipo in ('te_respondeu', 'conquista_pergunta') then
      select max(f.enviada_em), coalesce(bool_or(f.situacao = 'enviando'), false) into v_ultima, v_enviando
        from privado.fila_whatsapp f
       where f.conta_id = r.conta_id and f.tipo in ('te_respondeu', 'conquista_pergunta') and f.id <> r.id
         and (f.enviada_em > now() - interval '3 days' or f.situacao = 'enviando');
      if v_ultima is not null or v_enviando then
        update privado.fila_whatsapp
           set enviar_depois_de = greatest(coalesce(v_ultima, now()) + interval '3 days', now() + interval '1 minute'),
               motivo = 'espera a vez (uma pergunta a cada 3 dias)'
         where id = r.id;
        continue;
      end if;
      if (select count(*) from (
            select f.id from privado.fila_whatsapp f
             where f.conta_id = r.conta_id and f.tipo in ('te_respondeu', 'conquista_pergunta')
               and f.enviada_em > now() - interval '14 days'
               and f.respondida_em is null
               and not exists (select 1 from public.notificacoes n where n.id = f.notificacao_id and n.lida)
               and f.id in (select g.id from privado.fila_whatsapp g
                             where g.conta_id = r.conta_id and g.tipo in ('te_respondeu', 'conquista_pergunta')
                               and g.enviada_em > now() - interval '14 days'
                             order by g.enviada_em desc limit 2)) sem_resposta) = 2 then
        update privado.fila_whatsapp set situacao = 'descartada', motivo = 'deixou as 2 últimas perguntas sem resposta'
         where id = r.id;
        continue;
      end if;
    end if;
    -- o teto da semana (14/12/2026, com a nota do número vermelha na Meta): no máximo 3 avisos por número a cada 7
    -- dias, somando todos. Passam do teto só os que a pessoa espera (o aceite, a entrevista, a mensagem nova, a
    -- resposta da equipe) e o "Candidato novo" de quem respondeu algum candidato nos últimos 7 dias. As perguntas de
    -- retorno esperam a vez (valem 7 dias); os outros ficam no sino e no e-mail
    if not (r.tipo in ('match', 'entrevista', 'entrevista_lembrete', 'mensagem', 'equipe_respondeu')
            or (r.tipo = 'curtida'
                and exists (select 1 from public.curtidas c join public.anuncios a on a.id = c.anuncio_id
                             where a.autor_id = r.conta_id and c.respondida_em > now() - interval '7 days'))) then
      select count(*), min(f.enviada_em) into v_na_semana, v_primeira_da_semana
        from privado.fila_whatsapp f
       where (f.conta_id = r.conta_id or f.numero = r.numero) and f.id <> r.id
         and (f.enviada_em > now() - interval '7 days' or f.situacao = 'enviando');
      if v_na_semana >= 3 then
        if r.tipo in ('te_respondeu', 'conquista_pergunta') then
          update privado.fila_whatsapp
             set enviar_depois_de = greatest(coalesce(v_primeira_da_semana, now()) + interval '7 days',
                                             now() + interval '1 minute'),
                 motivo = 'espera a vez (3 avisos por semana)'
           where id = r.id;
        else
          update privado.fila_whatsapp set situacao = 'descartada', motivo = 'teto da semana (3 avisos por número)'
           where id = r.id;
        end if;
        continue;
      end if;
    end if;
    -- até N por conta por dia (quem contrata tem o próprio limite, maior: os candidatos de várias vagas); a pergunta de
    -- retorno não cai: espera a vez que abre no limite
    v_limite_conta := case when v_pessoa then cfg.por_conta_dia else cfg.por_conta_dia_empresa end;
    select count(*), min(f.enviada_em) into v_na_conta, v_primeira
      from privado.fila_whatsapp f
     where f.conta_id = r.conta_id
       and (f.enviada_em > now() - interval '24 hours' or f.situacao = 'enviando');
    if v_na_conta >= v_limite_conta then
      if r.tipo in ('te_respondeu', 'conquista_pergunta') then
        update privado.fila_whatsapp
           set enviar_depois_de = greatest(coalesce(v_primeira, now()) + interval '24 hours', now() + interval '1 minute'),
               motivo = 'espera a vez (limite do dia da conta)'
         where id = r.id;
      else
        update privado.fila_whatsapp set situacao = 'descartada', motivo = 'limite do dia da conta' where id = r.id;
      end if;
      continue;
    end if;
    exit when v_n >= v_folga;

    update privado.fila_whatsapp
       set situacao = 'enviando', enviando_em = now(), tentativas = tentativas + 1
     where id = r.id;
    v_n := v_n + 1;
    v_itens := v_itens || jsonb_build_object(
      'id', r.id,
      'tipo', r.tipo,
      'conta_id', r.conta_id,
      'numero', r.numero,
      'quantos', r.quantos,
      'anuncio_id', r.anuncio_id,
      'ator_id', r.ator_id,
      'tentativas', r.tentativas + 1,
      'aviso', (select jsonb_build_object('tipo', n.tipo, 'link', n.link, 'recado_id', n.recado_id, 'texto', n.texto)
                  from public.notificacoes n where n.id = r.notificacao_id),
      'dados', (
        select jsonb_build_object(
          'nome', privado.nome_para_email(r.conta_id),
          'conta_tipo', pc.tipo,
          'vaga', a.titulo,
          'anuncio_tipo', a.tipo,
          'empresa', case when a.id is null then null
                          when a.contratante_confidencial then 'A empresa'
                          else coalesce(nullif(btrim(a.contratante), ''), pa.nome, 'A empresa') end,
          'ator', privado.nome_da_conquista(pt.nome),
          'esperando', case when r.tipo = 'lembrete_curtida' then
                         (select count(*) from public.curtidas c
                           where c.anuncio_id = r.anuncio_id and c.status = 'pendente' and c.aceita_em is null) end,
          'entrevista', case when r.tipo in ('entrevista', 'entrevista_lembrete') then
                          (select jsonb_build_object('quando', e.quando, 'formato', e.formato, 'local', e.local,
                                                     'situacao', e.situacao)
                             from public.entrevistas e
                            where e.anuncio_id = r.anuncio_id and e.perfil_id = r.conta_id
                            order by e.atualizado_em desc limit 1) end)
          from public.perfis pc
          left join public.anuncios a on a.id = r.anuncio_id
          left join public.perfis pa on pa.id = a.autor_id
          left join public.perfis pt on pt.id = r.ator_id
         where pc.id = r.conta_id));
  end loop;
  return jsonb_build_object('ativo', true, 'itens', v_itens);
end
$function$;

CREATE OR REPLACE FUNCTION public.servidor_alertar_avisos_criticos(p_chave text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_ids bigint[];
  v_lista text;
  n integer;
  cfg privado.config_whatsapp;
  v_parado text;
begin
  perform privado.exigir_servidor(p_chave);
  -- 80% e 100% do limite do mês: o e-mail à equipe, na mesma volta (de 5 em 5 minutos)
  perform privado.avisar_limite_do_mes();
  select array_agg(f.id order by f.criado_em) into v_ids
    from privado.fila_whatsapp f
   where f.tipo in ('entrevista', 'entrevista_lembrete', 'match', 'convite')
     and f.criado_em > now() - interval '2 days'
     and f.alerta_em is null
     and (f.situacao = 'falhou'
          or (f.situacao = 'descartada'
              and coalesce(f.motivo, '') not in ('entrevista cancelada', 'o lembrete é só para o candidato',
                                                 'já viu no Publike'))
          or (f.situacao = 'pendente' and f.criado_em < now() - interval '3 hours'
              and privado.whatsapp_tempo_no_horario(f.criado_em, now()) >= interval '3 hours'));
  n := coalesce(cardinality(v_ids), 0);
  if n = 0 then
    return 0;
  end if;
  update privado.fila_whatsapp f set alerta_em = now() where f.id = any (v_ids);
  -- por que a fila não anda (31/12/2026: o e-mail dizia só "parado na fila", e era o limite do mês)
  select * into cfg from privado.config_whatsapp where id;
  v_parado := 'parado na fila: ' || case
    when not coalesce(cfg.ativo, false) then 'o envio está desligado em Admin › WhatsApp'
    when privado.whatsapp_enviadas_no_mes() >= cfg.limite_mes
      then 'limite do mês atingido (' || privado.whatsapp_enviadas_no_mes() || ' de ' || cfg.limite_mes || ')'
    when (select count(*) from privado.fila_whatsapp f where f.enviada_em > now() - interval '24 hours') >= cfg.limite_dia
      then 'limite do dia atingido (' || cfg.limite_dia || ' em 24 horas)'
    else 'não é o limite; o envio pode ter parado' end;
  select left(string_agg(
           case f.tipo when 'entrevista' then 'Entrevista' when 'entrevista_lembrete' then 'Lembrete de entrevista'
                       when 'match' then 'Match' else 'Convite para a vaga' end
           || ': ' || coalesce(split_part(btrim(pp.nome), ' ', 1), 'candidato') || ' (final ' || right(f.numero, 4) || ')'
           || coalesce(', vaga ' || a.titulo, '') || coalesce(', de ' || pa.nome, '')
           || ', ' || to_char(f.criado_em at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI')
           || '. ' || case f.situacao when 'pendente' then coalesce(v_parado, 'parado na fila') else coalesce(f.motivo, f.situacao) end,
           E'\n' order by f.criado_em), 3800)
    into v_lista
    from privado.fila_whatsapp f
    left join public.perfis pp on pp.id = f.conta_id
    left join public.anuncios a on a.id = f.anuncio_id
    left join public.perfis pa on pa.id = f.ator_id
   where f.id = any (v_ids);
  perform privado.avisar_equipe('aviso_whatsapp_critico', jsonb_build_object(
    'quantos', case when n = 1 then '1 aviso importante não chegou' else n || ' avisos importantes não chegaram' end,
    'lista', coalesce(v_lista, ''),
    'caminho', '/admin/whatsapp?aba=erros'));
  return n;
end
$function$;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280217120000_whatsapp_limite_do_mes_avisa');
