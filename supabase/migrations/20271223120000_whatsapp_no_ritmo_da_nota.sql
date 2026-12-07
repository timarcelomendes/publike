-- O número do Publike na Meta (07/12/2026, Marcelo, com o e-mail "O aviso de vaga nova pelo WhatsApp parou sozinho": a
-- nota do número ficou amarela às 13h22). O aviso de vaga nova já parava sozinho. Agora, também:
-- 1. Os convites às empresas pelo WhatsApp (marketing para quem nunca falou com o Publike, uns 20 por dia) só saem com a
--    nota verde: fora do verde pausam, avisam a equipe uma vez e voltam sozinhos no verde. O Admin › Convites mostra.
-- 2. "A empresa te respondeu?" e "Deu certo?" saem no máximo uma a cada 3 dias por pessoa, somando as duas (antes, uma
--    de cada por dia: nos 7 dias até 07/12, 435 perguntas para 176 pessoas, 7 delas com 8 ou mais, e quem recebeu 5
--    ou mais respondeu só 1 em 4). Quem deixou as 2 últimas sem resposta fica 14 dias sem pergunta pelo WhatsApp.
-- As funções são as de produção (conferidas pelo md5 em 07/12), com só estas mudanças.

alter table privado.config_convites_whatsapp add column if not exists pausado_em timestamptz;

-- 1. Os convites, só no verde --------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.servidor_convites_para_whatsapp(p_chave text, p_limite integer DEFAULT 20,
                                                                  p_agora boolean DEFAULT false)
 RETURNS TABLE(id uuid, nome text, vaga text, numero text, token text, motivo text, grupo text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  cfg privado.config_convites_whatsapp;
  hora integer := extract(hour from now() at time zone 'America/Sao_Paulo');
  dia integer := extract(isodow from now() at time zone 'America/Sao_Paulo');
  hoje timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
  v_nota text;
  v_convites integer;
  v_novos integer;
  v_cabem integer;
  v_cabem_novos integer;
begin
  perform privado.exigir_servidor(p_chave);
  select * into cfg from privado.config_convites_whatsapp x where x.id;
  if not found or not cfg.ligado then
    return;
  end if;
  -- só com a nota do número verde na Meta (07/12/2026): o convite é marketing para quem nunca falou com o Publike, o
  -- que mais tira a nota do verde. Fora do verde, pausa (também o "Mandar agora"), avisa a equipe uma vez e volta
  -- sozinho quando a nota ficar verde
  select w.numero_qualidade into v_nota from privado.config_whatsapp w where w.id;
  if coalesce(v_nota, 'GREEN') <> 'GREEN' then
    update privado.config_convites_whatsapp x set pausado_em = now() where x.id and x.pausado_em is null;
    if found then
      perform privado.avisar_equipe('aviso_sistema', jsonb_build_object(
        'titulo', 'Os convites às empresas pelo WhatsApp pausaram sozinhos',
        'detalhe', 'A nota do número do Publike na Meta saiu do verde (ficou '
                   || case v_nota when 'YELLOW' then 'amarela' when 'RED' then 'vermelha' else lower(v_nota) end
                   || '). O convite vai para quem nunca falou com o Publike: pausou para proteger os avisos de candidatura'
                   || ' e o atendimento. Ele volta sozinho quando a nota ficar verde.',
        'caminho', '/admin/convites'));
    end if;
    return;
  end if;
  update privado.config_convites_whatsapp x set pausado_em = null where x.id and x.pausado_em is not null;
  -- das 9h às 18h, de segunda a sábado (horário de quem contrata)
  if not coalesce(p_agora, false) and (hora < 9 or hora >= 18 or dia = 7) then
    return;
  end if;
  select count(*) filter (where e.motivo <> 'novo_contato'), count(*) filter (where e.motivo = 'novo_contato')
    into v_convites, v_novos
    from privado.convites_whatsapp_envios e where e.criado_em >= hoje;
  v_cabem := greatest(cfg.por_dia - v_convites, 0);
  v_cabem_novos := case when cfg.novo_contato then greatest(cfg.novo_contato_por_dia - v_novos, 0) else 0 end;
  if v_cabem = 0 and v_cabem_novos = 0 then
    return;
  end if;
  -- um a cada 10 minutos (a rajada é o que a Meta mais vigia)
  if not coalesce(p_agora, false)
     and exists (select 1 from privado.convites_whatsapp_envios e where e.criado_em > now() - interval '10 minutes') then
    return;
  end if;
  return query
  with numerados as (
    select e.*, case e.motivo when 'convite' then 1 when 'reenvio' then 2 else 3 end as prioridade,
           row_number() over (partition by (e.motivo = 'novo_contato')
                              order by case e.motivo when 'convite' then 1 when 'reenvio' then 2 else 3 end,
                                       e.com_vaga_nova desc,
                                       case when e.motivo = 'novo_contato' then e.ultimo end asc nulls last,
                                       e.criado_em desc) as n
      from privado.convites_whatsapp_elegiveis() e
  )
  select y.id, y.nome, y.vaga, y.numero, y.token, y.motivo, privado.grupo_do_convite(y.id)
    from numerados y
   where y.n <= case when y.motivo = 'novo_contato' then v_cabem_novos else v_cabem end
   order by y.prioridade, y.com_vaga_nova desc, case when y.motivo = 'novo_contato' then y.ultimo end asc nulls last,
            y.criado_em desc
   limit case when coalesce(p_agora, false) then least(greatest(coalesce(p_limite, 20), 1), v_cabem + v_cabem_novos)
              else 1 end;
end
$function$;

-- O Admin › Convites, com a nota e a pausa ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_convites_whatsapp(p_ligado boolean DEFAULT NULL::boolean,
                                                          p_por_dia integer DEFAULT NULL::integer,
                                                          p_novo_contato boolean DEFAULT NULL::boolean,
                                                          p_novo_contato_por_dia integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  cfg privado.config_convites_whatsapp;
  hoje timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
begin
  perform privado.exigir_admin();
  if p_ligado is not null or p_por_dia is not null then
    update privado.config_convites_whatsapp x
       set ligado = coalesce(p_ligado, x.ligado),
           por_dia = coalesce(least(greatest(p_por_dia, 1), 2000), x.por_dia),
           atualizado_em = now()
     where x.id;
    perform privado.registrar('convites_whatsapp', 'config', 'convites_whatsapp',
                              case when p_ligado then 'ligou' when p_ligado = false then 'desligou' else 'teto' end,
                              jsonb_build_object('ligado', p_ligado, 'por_dia', p_por_dia));
  end if;
  if p_novo_contato is not null or p_novo_contato_por_dia is not null then
    update privado.config_convites_whatsapp x
       set novo_contato = coalesce(p_novo_contato, x.novo_contato),
           novo_contato_por_dia = coalesce(least(greatest(p_novo_contato_por_dia, 0), 2000), x.novo_contato_por_dia),
           atualizado_em = now()
     where x.id;
    perform privado.registrar('convites_whatsapp', 'config', 'convites_whatsapp',
                              case when p_novo_contato then 'ligou o novo contato'
                                   when p_novo_contato = false then 'desligou o novo contato'
                                   else 'teto do novo contato' end,
                              jsonb_build_object('novo_contato', p_novo_contato, 'novo_contato_por_dia', p_novo_contato_por_dia));
  end if;
  select * into cfg from privado.config_convites_whatsapp x where x.id;
  return jsonb_build_object(
    'ligado', cfg.ligado,
    'por_dia', cfg.por_dia,
    -- a nota do número na Meta (GREEN, YELLOW, RED) e desde quando os convites estão pausados por ela (migração
    -- 20271223120000)
    'nota', (select w.numero_qualidade from privado.config_whatsapp w where w.id),
    'pausado_em', cfg.pausado_em,
    'hoje', (select count(*) from privado.convites_whatsapp_envios e
              where e.falhou is null and e.motivo <> 'novo_contato' and e.criado_em >= hoje),
    'total', (select count(*) from privado.convites_whatsapp_envios e where e.falhou is null),
    'contas', (select count(distinct c.id) from privado.convites_whatsapp_envios e join public.convites c on c.id = e.convite_id
                where e.falhou is null and c.usuario_id is not null),
    'prontos', (select count(*) from privado.convites_whatsapp_elegiveis() x where x.motivo <> 'novo_contato'),
    'indicados', (select count(*) from public.convites c where c.origem = 'indicacao'),
    'indicados_semana', (select count(*) from public.convites c where c.origem = 'indicacao'
                          and c.criado_em > now() - interval '7 days'),
    -- o modelo na Meta (APPROVED, PENDING, REJECTED...; null: ainda não foi cadastrado)
    'modelo', (select w.modelos -> 'publike_convite_vaga_pronta' ->> 'status' from privado.config_whatsapp w limit 1),
    -- o horário: das 9h às 18h, de segunda a sábado (o mesmo de servidor_convites_para_whatsapp)
    'no_horario', extract(isodow from now() at time zone 'America/Sao_Paulo') <> 7
                  and extract(hour from now() at time zone 'America/Sao_Paulo') between 9 and 17,
    -- o novo contato (migração 20271110120000) e o teste com e sem os números
    'novo_contato', jsonb_build_object(
      'ligado', cfg.novo_contato,
      'por_dia', cfg.novo_contato_por_dia,
      'dias', cfg.novo_contato_dias,
      'dias_vaga_nova', cfg.novo_contato_dias_vaga_nova,
      'maximo', cfg.novo_contato_maximo,
      'hoje', (select count(*) from privado.convites_whatsapp_envios e
                where e.falhou is null and e.motivo = 'novo_contato' and e.criado_em >= hoje),
      'prontos', (select count(*) from privado.convites_whatsapp_elegiveis() x where x.motivo = 'novo_contato'),
      'com_vaga_nova', (select count(*) from privado.convites_whatsapp_elegiveis() x
                         where x.motivo = 'novo_contato' and x.com_vaga_nova),
      'modelo', (select w.modelos -> 'publike_convite_com_numeros' ->> 'status' from privado.config_whatsapp w limit 1),
      'teste', (select coalesce(jsonb_agg(t order by t.ordem), '[]'::jsonb) from (
                  select case when e.com_numeros then 'com_numeros'
                              when e.numeros ->> 'frase' is not null then 'sem_numeros'
                              else 'sem_numeros_para_mostrar' end as grupo,
                         min(case when e.com_numeros then 1 when e.numeros ->> 'frase' is not null then 2 else 3 end) as ordem,
                         count(*) as enviados,
                         count(*) filter (where exists (
                           select 1 from privado.whatsapp_conversas w
                             join privado.whatsapp_conversa_mensagens m on m.chave = w.chave
                            where right(w.numero, 8) = right(e.numero, 8) and m.de = 'pessoa' and m.criado_em > e.criado_em))
                           as responderam,
                         count(*) filter (where c.usuario_id is not null) as viraram_conta
                    from privado.convites_whatsapp_envios e
                    join public.convites c on c.id = e.convite_id
                   where e.falhou is null and e.numeros is not null
                   group by 1) t)),
    -- as mudanças do envio (ligou, desligou, o teto), as 10 últimas
    'mudancas', (select coalesce(jsonb_agg(x order by x.em desc), '[]'::jsonb) from (
                   select r.criado_em as em, r.rotulo as acao, r.detalhes as dados
                     from public.registro_equipe r
                    where r.acao = 'convites_whatsapp'
                    order by r.criado_em desc limit 10) x),
    -- os últimos envios, com o que a Meta disse da mensagem
    'ultimos', (select coalesce(jsonb_agg(x order by x.em desc), '[]'::jsonb) from (
                  select e.criado_em as em, c.id as convite, c.nome, c.usuario_id is not null as virou_conta,
                         coalesce(nullif(btrim(c.rascunho ->> 'titulo'), ''), c.vagas[1]) as vaga,
                         right(e.numero, 4) as final, e.falhou, e.motivo, e.com_numeros,
                         e.numeros ->> 'frase' as frase,
                         m.status, m.status_em, m.status_erro
                    from privado.convites_whatsapp_envios e
                    join public.convites c on c.id = e.convite_id
                    left join lateral (select y.status, y.status_em, y.status_erro
                                         from privado.whatsapp_conversa_mensagens y
                                        where e.wamid is not null and y.wamid = e.wamid limit 1) m on true
                   order by e.criado_em desc limit 30) x));
end
$function$;

-- 2. As perguntas de retorno, espaçadas -------------------------------------------------------------------------------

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
  v_folga := least(v_folga, greatest(cfg.limite_mes - v_saidas, 0));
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

select privado.migracao_aplicada('20271223120000_whatsapp_no_ritmo_da_nota');
