-- O teto do mês do WhatsApp só nas respostas pagas (11/12/2026; Marcelo: "Mostrar todas grátis x paga e o limite pra
-- pagas"). O teto contava todas as respostas do mês, e cerca de 4 de cada 5 eram grátis: as das 72 horas depois de a
-- pessoa chegar por um anúncio de clique para o WhatsApp. Com 5.009 respostas (cerca de 900 pagas), o modo econômico
-- ligou no dia 11 e cortou a IA justo de quem chegava pelos anúncios.
--
-- Agora:
--   * cada resposta do robô e da equipe guarda se foi grátis (`whatsapp_conversa_mensagens.gratis`), na hora em que é
--     gravada: a conversa veio de um anúncio e a resposta cai nas 72 horas da janela grátis da Meta (a janela abre na
--     primeira resposta, que precisa sair nas 24 horas depois do clique; `gratis_ate` guarda essa primeira resposta mais
--     7 dias, então a janela vai de `gratis_ate - 7 dias` a `gratis_ate - 7 dias + 72 horas`);
--   * as respostas deste mês ganham a mesma conta pelo que ficou gravado (aproximada: quem voltou por outro anúncio fica
--     só com a janela mais nova, e as de antes contam como pagas);
--   * o teto, os lembretes e os convites contam só as pagas (`privado.whatsapp_respostas_do_mes`);
--   * o Admin e o e-mail mostram as duas: grátis e pagas;
--   * os e-mails de 80% e do teto deste mês valem de novo (o número mudou de sentido).
--
-- Pode rodar de novo.

alter table privado.whatsapp_conversa_mensagens add column if not exists gratis boolean not null default false;

-- a janela grátis da conversa (a Meta: 72 horas depois da primeira resposta a quem chegou por um anúncio)
create or replace function privado.whatsapp_resposta_gratis(p_conversa text, p_em timestamptz)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select case
             -- a janela já aberta (a primeira resposta mais 7 dias, veja 20270805120000)
             when c.gratis_ate is not null then p_em <= c.gratis_ate - interval '7 days' + interval '72 hours'
                                             and p_em >= c.gratis_ate - interval '7 days' - interval '1 minute'
             -- a primeira resposta, nas 24 horas depois do clique, abre a janela
             else c.origem_em is not null and p_em >= c.origem_em and p_em <= c.origem_em + interval '24 hours'
           end
      from privado.whatsapp_conversas c
     where c.chave = p_conversa), false)
$$;
revoke all on function privado.whatsapp_resposta_gratis(text, timestamptz) from public;

create or replace function privado.whatsapp_mensagem_gratis()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.de in ('robo', 'equipe') then
    new.gratis := privado.whatsapp_resposta_gratis(new.chave, coalesce(new.criado_em, now()));
  end if;
  return new;
end
$$;
revoke all on function privado.whatsapp_mensagem_gratis() from public;

drop trigger if exists whatsapp_mensagem_gratis on privado.whatsapp_conversa_mensagens;
create trigger whatsapp_mensagem_gratis before insert on privado.whatsapp_conversa_mensagens
  for each row execute function privado.whatsapp_mensagem_gratis();

-- as respostas deste mês, pelo que ficou gravado na conversa
update privado.whatsapp_conversa_mensagens m
   set gratis = privado.whatsapp_resposta_gratis(m.chave, m.criado_em)
 where m.de in ('robo', 'equipe')
   and m.criado_em >= (date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')
   and m.gratis is distinct from privado.whatsapp_resposta_gratis(m.chave, m.criado_em);

-- as pagas do mês (de Brasília): o teto, os lembretes e os convites contam estas
create or replace function privado.whatsapp_respostas_do_mes()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
    from privado.whatsapp_conversa_mensagens m
   where m.de in ('robo', 'equipe')
     and not m.gratis
     and m.criado_em >= (date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')
$$;
revoke all on function privado.whatsapp_respostas_do_mes() from public;

-- as grátis do mês (só para mostrar)
create or replace function privado.whatsapp_respostas_gratis_do_mes()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
    from privado.whatsapp_conversa_mensagens m
   where m.de in ('robo', 'equipe')
     and m.gratis
     and m.criado_em >= (date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')
$$;
revoke all on function privado.whatsapp_respostas_gratis_do_mes() from public;

-- o robô: igual a 20270808120000, com as grátis no e-mail
create or replace function public.servidor_whatsapp_teto(p_chave text, p_conversa text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c privado.config_whatsapp;
  v_enviadas integer := privado.whatsapp_respostas_do_mes();
  v_mes text := to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM');
  v_hoje timestamptz := ((now() at time zone 'America/Sao_Paulo')::date::timestamp at time zone 'America/Sao_Paulo');
begin
  perform privado.exigir_servidor(p_chave);
  select * into c from privado.config_whatsapp where id;
  if not found or c.atendimento_teto_mes = 0 then
    return jsonb_build_object('teto', 0, 'enviadas', v_enviadas, 'economico', false, 'respondida_hoje', false);
  end if;
  if v_enviadas >= c.atendimento_teto_mes and c.atendimento_teto_aviso100 is distinct from v_mes then
    update privado.config_whatsapp set atendimento_teto_aviso100 = v_mes, atendimento_teto_aviso80 = v_mes where id;
    perform privado.avisar_equipe('aviso_whatsapp_teto', jsonb_build_object(
      'enviadas', v_enviadas, 'teto', c.atendimento_teto_mes, 'gratis', privado.whatsapp_respostas_gratis_do_mes(),
      'situacao', 'Chegou ao teto: quem procura trabalho passa a receber uma mensagem só por dia, com o link das vagas, '
        || 'sem a IA. Quem contrata segue normal.',
      'caminho', '/admin/whatsapp?aba=conversas'));
  elsif v_enviadas >= c.atendimento_teto_mes * 0.8 and c.atendimento_teto_aviso80 is distinct from v_mes then
    update privado.config_whatsapp set atendimento_teto_aviso80 = v_mes where id;
    perform privado.avisar_equipe('aviso_whatsapp_teto', jsonb_build_object(
      'enviadas', v_enviadas, 'teto', c.atendimento_teto_mes, 'gratis', privado.whatsapp_respostas_gratis_do_mes(),
      'situacao', 'Passou de 80% do teto. No teto, quem procura trabalho passa a receber uma mensagem só por dia, com '
        || 'o link das vagas.',
      'caminho', '/admin/whatsapp?aba=conversas'));
  end if;
  return jsonb_build_object(
    'teto', c.atendimento_teto_mes,
    'enviadas', v_enviadas,
    'economico', v_enviadas >= c.atendimento_teto_mes,
    'respondida_hoje', exists (select 1 from privado.whatsapp_conversa_mensagens m
                                where m.chave = p_conversa and m.de = 'robo' and m.criado_em >= v_hoje));
end
$$;
revoke execute on function public.servidor_whatsapp_teto(text, text) from public;
grant execute on function public.servidor_whatsapp_teto(text, text) to anon, authenticated, service_role;

-- o Admin: as pagas (o teto) e as grátis
create or replace function public.admin_whatsapp_teto()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (privado.eh_admin() or privado.equipe_publike()) then
    raise exception 'Só a equipe do Publike.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'teto', coalesce((select c.atendimento_teto_mes from privado.config_whatsapp c where c.id), 5000),
    'enviadas', privado.whatsapp_respostas_do_mes(),
    'gratis', privado.whatsapp_respostas_gratis_do_mes());
end
$$;
revoke execute on function public.admin_whatsapp_teto() from public, anon;
grant execute on function public.admin_whatsapp_teto() to authenticated, service_role;

-- o e-mail com as duas contas; o texto em uso só muda se a equipe não mexeu nele
update public.modelos_email m
   set corpo = case when m.corpo = m.corpo_padrao then x.corpo else m.corpo end,
       assunto = case when m.assunto = m.assunto_padrao then x.assunto else m.assunto end,
       corpo_padrao = x.corpo,
       assunto_padrao = x.assunto,
       variaveis = array['enviadas', 'teto', 'gratis', 'situacao']
  from (select 'WhatsApp: {{enviadas}} de {{teto}} respostas pagas no mês' as assunto,
               E'O atendimento do WhatsApp já mandou {{enviadas}} respostas pagas das {{teto}} do teto deste mês, e mais '
               || E'{{gratis}} grátis (que não contam no teto).\n\n{{situacao}}\n\n'
               || 'Desde 1º/10/2026, a Meta cobra cada mensagem que o Publike manda (respostas e códigos de entrar), menos '
               || 'nas 72 horas depois de a pessoa chegar por um anúncio de clique para o WhatsApp. Para mudar o teto, vá '
               || 'em Admin › WhatsApp › Conversas.' as corpo) x
 where m.chave = 'aviso_whatsapp_teto';

-- o número mudou de sentido: os e-mails de 80% e do teto deste mês valem de novo
update privado.config_whatsapp set atendimento_teto_aviso80 = null, atendimento_teto_aviso100 = null where id;

select privado.migracao_aplicada('20280105120000_whatsapp_teto_so_pagas');
