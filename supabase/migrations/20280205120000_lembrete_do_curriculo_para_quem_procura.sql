-- O lembrete do currículo pelo WhatsApp para quem procura trabalho e não tem currículo (19/12/2026; Marcelo: "pode
-- executar a 1 e nesse mesmo, pedir o e-mail"). Em 7 dias, 149 pessoas receberam o lembrete do currículo, e 97 delas
-- só no sino do site: entraram pelo WhatsApp, sem e-mail. O lembrete da conversa (migração 20271116120000) ia só para
-- quem se candidatou por ela; agora vai também para quem falou com o robô procurando trabalho, de 2 a 20 horas depois
-- da última mensagem, sem currículo (com ou sem conta). Um por conversa, para sempre; de graça, dentro das 24 horas;
-- das 8h às 20h; sem interromper conversa que andou na última hora; nunca para quem disse PARAR ou fala com a equipe.
-- A função diz também se a conta está sem e-mail: o lembrete pede o e-mail (o "escrever seu e-mail aqui" de sempre).
-- Teto de 20 por dia para quem só procurou (a nota do número na Meta cai com bloqueio e denúncia; Marcelo: "Quero"):
-- os de quem se candidatou não contam e não param. Pode rodar de novo.

alter table privado.lembretes_de_curriculo add column if not exists procurou boolean not null default false;

drop function if exists public.servidor_lembretes_de_curriculo(text, integer, boolean);

create function public.servidor_lembretes_de_curriculo(p_chave text, p_limite integer default 20,
                                                       p_agora boolean default false)
returns table(conversa text, numero text, nome text, anuncio_id uuid, titulo text, candidatou boolean,
              sem_email boolean)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  cfg privado.config_whatsapp;
  hora integer := extract(hour from now() at time zone 'America/Sao_Paulo');
  -- quantos de quem só procurou ainda cabem hoje (o dia de Brasília)
  v_cabem integer;
begin
  perform privado.exigir_servidor(p_chave);
  select * into cfg from privado.config_whatsapp c where c.id;
  if not found or not cfg.ativo or 'lembrete_curriculo' = any (cfg.tipos_desligados) then
    return;
  end if;
  if not coalesce(p_agora, false) and (hora < 8 or hora >= 20) then
    return;
  end if;
  select greatest(0, 20 - count(*))::integer into v_cabem
    from privado.lembretes_de_curriculo l
   where l.procurou
     and l.criado_em >= (date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo');
  return query
  with paradas as materialized (
    select distinct privado.chave_do_numero(w.numero) as chave
      from privado.whatsapp_permissoes w where w.cancelado_em is not null
  ),
  -- a candidatura mais nova de cada conversa, feita de 2 a 20 horas atrás, de conta ainda sem currículo
  feitas as materialized (
    select distinct on (w.conversa) w.conversa, w.conta_id, w.anuncio_id
      from privado.whatsapp_candidaturas w
     where w.situacao = 'feita'
       and w.conta_id is not null
       and w.feita_em between now() - interval '20 hours' and now() - interval '2 hours'
       and not exists (select 1 from public.curriculos x where x.perfil_id = w.conta_id)
     order by w.conversa, w.feita_em desc
  ),
  -- quem falou com o robô procurando trabalho, de 2 a 20 horas atrás, sem currículo (com ou sem conta)
  procuraram as materialized (
    select cv.chave as conversa, privado.conta_do_celular(cv.numero) as conta_id
      from privado.whatsapp_conversas cv
     where cv.perfil = 'trabalho'
       and cv.ultima_da_pessoa_em between now() - interval '20 hours' and now() - interval '2 hours'
       and not exists (select 1 from feitas f where f.conversa = cv.chave)
  ),
  todas as materialized (
    select f.conversa, f.conta_id, f.anuncio_id, true as candidatou from feitas f
    union all
    select p.conversa, p.conta_id, null::uuid, false
      from procuraram p
     where p.conta_id is null
        or (exists (select 1 from public.perfis pe where pe.id = p.conta_id and pe.tipo = 'pessoa')
            and not exists (select 1 from public.curriculos x where x.perfil_id = p.conta_id))
  ),
  aptas as materialized (
    select t.conversa, cv.numero, cv.nome, t.conta_id, t.anuncio_id, a.titulo, t.candidatou,
           (t.conta_id is not null and privado.conta_sem_email(t.conta_id)) as sem_email,
           -- o teto do dia: os de quem só procurou entram até completar 20 (as conversas mais novas primeiro)
           row_number() over (partition by t.candidatou order by cv.ultima_da_pessoa_em desc) as ordem
      from todas t
      join privado.whatsapp_conversas cv on cv.chave = t.conversa
      left join public.anuncios a on a.id = t.anuncio_id
     where cv.avisos_parados_em is null
       and cv.situacao = 'robo'
       and cv.perfil is distinct from 'contratar'
       -- de graça: a janela de 24 horas da última mensagem da pessoa (com folga de 1 hora)
       and cv.ultima_da_pessoa_em > now() - interval '23 hours'
       -- a conversa que andou há pouco não é interrompida
       and cv.ultima_em < now() - interval '1 hour'
       and (cfg.para_todos or privado.chave_do_numero(cv.numero) = any (
              select privado.chave_do_numero(x) from unnest(cfg.numeros_teste) x))
       and not exists (select 1 from paradas pa where pa.chave = cv.chave)
       and not exists (select 1 from privado.lembretes_de_curriculo l where l.conversa = t.conversa)
  ),
  escolhidas as materialized (
    select ap.* from aptas ap
     where ap.candidatou or ap.ordem <= v_cabem
     order by ap.candidatou desc, ap.ordem
     limit greatest(1, least(coalesce(p_limite, 20), 50))
  ),
  reservadas as (
    insert into privado.lembretes_de_curriculo (conversa, conta_id, anuncio_id, procurou)
    select e.conversa, e.conta_id, e.anuncio_id, not e.candidatou from escolhidas e
    on conflict do nothing
    returning privado.lembretes_de_curriculo.conversa
  )
  select e.conversa, e.numero, e.nome, e.anuncio_id, e.titulo, e.candidatou, e.sem_email
    from escolhidas e
    join reservadas r on r.conversa = e.conversa;
end
$$;

revoke execute on function public.servidor_lembretes_de_curriculo(text, integer, boolean) from public;
grant execute on function public.servidor_lembretes_de_curriculo(text, integer, boolean)
  to anon, authenticated, service_role;

-- o e-mail de confirmar falava só dos candidatos: agora vale também para quem procura trabalho (só o texto de fábrica;
-- o que a equipe editou em Admin › E-mails fica)
update public.modelos_email
   set corpo = E'Oi, {{nome}}.\n\nVocê escreveu este e-mail ({{email}}) no WhatsApp do Publike. Toque no botão para confirmar: a partir daí, os avisos do Publike chegam também por aqui, e você pode entrar no Publike com este e-mail.\n\nSe não foi você, é só ignorar: nada muda na conta.'
 where chave = 'confirmar_email'
   and corpo = E'Oi, {{nome}}.\n\nVocê escreveu este e-mail ({{email}}) no WhatsApp do Publike. Toque no botão para confirmar: a partir daí, os avisos dos candidatos chegam também por aqui, e você pode entrar no Publike com este e-mail.\n\nSe não foi você, é só ignorar: nada muda na conta.';

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280205120000_lembrete_do_curriculo_para_quem_procura');
