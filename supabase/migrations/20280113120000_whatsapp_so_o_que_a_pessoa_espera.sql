-- O que baixava a nota do número do Publike na Meta, cortado (14/12/2026, com a nota vermelha; Marcelo: "tudo que
-- estiver baixando a nota, pode cortar"). A Meta recusou com o erro 131048 ("muitas mensagens bloqueadas ou marcadas
-- como spam") os convites às empresas (30/11) e os avisos de vaga nova (04/12). Os dois pararam em 07/12, e a nota
-- seguiu caindo com o que continuou saindo sem a pessoa pedir. Agora:
-- 1. Os convites às empresas desligam de vez: antes, voltavam sozinhos com a nota verde. Só voltam se a equipe ligar em
--    Admin › Convites.
-- 2. Os lembretes do robô que quase ninguém responde param. Nos 14 dias até 14/12, saíram depois de a pessoa parar de
--    responder, e poucos responderam em 24 horas:
--    * o convite do Instagram: 416, 17% responderam (desliga aqui; o código e o Admin deixam de ter ele);
--    * a dica do fim das 24 horas ("Uma dica: sempre que quiser ver vagas"): 217, 13% (sai de
--      public.servidor_whatsapp_lembretes, que fica só com a pergunta);
--    * o currículo pela metade: 33, 12% (o código deixa de mandar).
--    Ficam os que as pessoas respondem: o "Ainda procurando trabalho?" (44%) e o currículo depois da candidatura (36%).
-- 3. Os avisos de marketing para quem contrata saem do WhatsApp: "Quem você contratou?", "A vaga continua aberta?" e
--    "Procuraram e não acharam vaga". Continuam no sino e no e-mail. Os que estavam na fila são descartados.
-- 4. A fila (public.servidor_whatsapp_pegar):
--    * "A empresa te respondeu?", "Deu certo?" e "Fulano ainda aguarda o retorno" saem uma vez por candidatura. Em 30
--      dias até 14/12, repetiram em 196, 90 e 18 candidaturas;
--    * no máximo 3 avisos por número a cada 7 dias, somando todos. Passam do teto só os que a pessoa espera (o
--      aceite, a entrevista, a mensagem nova, a resposta da equipe) e o "Candidato novo" de quem respondeu algum
--      candidato nos últimos 7 dias (14 das 17 empresas que mais recebiam). As perguntas de retorno esperam a vez e
--      valem 7 dias; os outros ficam no sino e no e-mail;
--    * o aviso desligado no Admin também sai da fila. Antes, ele só deixava de entrar.
-- A função é a de produção (md5 45a97d7a… conferido em 14/12), com só estas mudanças.
--
-- Pode rodar de novo.

-- 1. Os convites às empresas ----------------------------------------------------------------------------------------

update privado.config_convites_whatsapp x set ligado = false, novo_contato = false, atualizado_em = now() where x.id;

-- 2. Os lembretes do robô -------------------------------------------------------------------------------------------

update privado.config_whatsapp c set instagram_convite = false, atualizado_em = now() where c.id;

-- a dica do fim das 24 horas sai do lembrete. O código novo não manda mais a marca dela; o de antes, até subir,
-- recebe o erro de função que não existe e não manda nenhum dos dois. A função é a de 20270813120000 (md5 182df5d7…
-- conferido em 14/12), sem a parte da dica.
drop function if exists public.servidor_whatsapp_lembretes(text, text, text);
create or replace function public.servidor_whatsapp_lembretes(p_chave text, p_marca_pergunta text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_hora integer := extract(hour from now() at time zone 'America/Sao_Paulo')::integer;
  v_teto integer := coalesce((select c.atendimento_teto_mes from privado.config_whatsapp c where c.id), 0);
begin
  perform privado.exigir_servidor(p_chave);
  if v_hora < 8 or v_hora >= 21 or coalesce(p_marca_pergunta, '') = '' then
    return '[]'::jsonb;
  end if;
  -- no teto do mês, sem lembrete
  if v_teto > 0 and privado.whatsapp_respostas_do_mes() >= v_teto then
    return '[]'::jsonb;
  end if;
  -- parou na pergunta "me conta o que você faz e o bairro", há mais de 2 horas: a pergunta de novo, uma vez
  return coalesce((
    select jsonb_agg(jsonb_build_object('chave', x.chave, 'numero', x.numero))
      from (
        select c.chave, c.numero
          from privado.whatsapp_conversas c
          join lateral (select m.de, m.texto, m.criado_em from privado.whatsapp_conversa_mensagens m
                         where m.chave = c.chave order by m.criado_em desc limit 1) u on true
         where c.situacao = 'robo'
           and c.ultima_da_pessoa_em > now() - interval '22 hours'
           and u.de = 'robo'
           and u.texto ilike '%o que você faz e o bairro%'
           and u.texto not ilike p_marca_pergunta || '%'
           and u.criado_em < now() - interval '2 hours'
           and not exists (select 1 from privado.whatsapp_conversa_mensagens m
                            where m.chave = c.chave and m.de = 'robo' and m.texto ilike p_marca_pergunta || '%'
                              and m.criado_em > c.ultima_da_pessoa_em)
         limit 30
      ) x), '[]'::jsonb);
end
$$;
revoke execute on function public.servidor_whatsapp_lembretes(text, text) from public;
grant execute on function public.servidor_whatsapp_lembretes(text, text) to anon, authenticated, service_role;

-- 3. Os avisos de marketing para quem contrata ----------------------------------------------------------------------

update privado.config_whatsapp c
   set tipos_desligados = array(select distinct t from unnest(c.tipos_desligados
                                  || array['quem_contratou', 'vaga_continua', 'procura_na_regiao']) t order by t),
       atualizado_em = now()
 where c.id;

update privado.fila_whatsapp f
   set situacao = 'descartada', motivo = 'aviso desligado no WhatsApp'
 where f.situacao = 'pendente' and f.tipo in ('quem_contratou', 'vaga_continua', 'procura_na_regiao');

-- 4. A fila ----------------------------------------------------------------------------------------------------------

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

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280113120000_whatsapp_so_o_que_a_pessoa_espera');
