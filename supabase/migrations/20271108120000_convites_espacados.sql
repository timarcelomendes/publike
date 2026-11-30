-- Os convites às empresas pelo WhatsApp oficial, espaçados (30/11/2026). Às 17h37 de 30/11, 5 dos 8 convites voltaram
-- da Meta com o 131048 ("restrictions on how many messages can be sent from this phone number"): tinham saído 9 no
-- mesmo minuto às 17h24 e 8 às 17h37, e duas empresas receberam dois convites seguidos. O Marcelo escolhe as empresas
-- que publicaram vaga no Instagram no dia (9 de 37 responderam, nenhuma pediu PARAR); o que muda é como sai ("se é
-- melhor, OK"). Pode rodar de novo.
--
--   * um convite a cada 10 minutos (o /api/filas roda a cada 5; sai no máximo um por rodada);
--   * um convite por número por dia: o segundo convite da mesma empresa fica para o dia seguinte;
--   * o convite que a Meta recusou pelo limite (131048) volta uma vez, 12 horas depois ou mais, e só com a nota do número
--     verde.

create or replace function public.servidor_convites_para_whatsapp(p_chave text, p_limite integer default 20,
                                                                   p_agora boolean default false)
returns table (id uuid, nome text, vaga text, numero text, token text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  cfg privado.config_convites_whatsapp;
  hora integer := extract(hour from now() at time zone 'America/Sao_Paulo');
  dia integer := extract(isodow from now() at time zone 'America/Sao_Paulo');
  hoje timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
  v_feitos integer;
  v_verde boolean;
begin
  perform privado.exigir_servidor(p_chave);
  select * into cfg from privado.config_convites_whatsapp where config_convites_whatsapp.id;
  if not found or not cfg.ligado then
    return;
  end if;
  -- das 9h às 18h, de segunda a sábado (horário de quem contrata)
  if not coalesce(p_agora, false) and (hora < 9 or hora >= 18 or dia = 7) then
    return;
  end if;
  select count(*) into v_feitos from privado.convites_whatsapp_envios e where e.criado_em >= hoje;
  if v_feitos >= cfg.por_dia then
    return;
  end if;
  -- um a cada 10 minutos (a rajada é o que a Meta mais vigia)
  if not coalesce(p_agora, false)
     and exists (select 1 from privado.convites_whatsapp_envios e where e.criado_em > now() - interval '10 minutes') then
    return;
  end if;
  select coalesce(w.numero_qualidade, 'GREEN') = 'GREEN' into v_verde from privado.config_whatsapp w where w.id;
  return query
    select x.id, x.nome, x.vaga, x.numero, x.token
      from (
    -- um por número também dentro da mesma rodada (o "mandar agora" do Admin)
    select distinct on (right(c.whatsapp[1], 8))
           c.id, c.nome,
           coalesce(nullif(btrim(c.rascunho->>'titulo'), ''), c.vagas[1]) as vaga,
           '55' || c.whatsapp[1] as numero,
           c.token, (c.status = 'a_enviar') as novo, c.criado_em
      from public.convites c
     where c.usuario_id is null and c.tipo in ('empresa', 'agencia')
       and coalesce(c.origem, '') in ('imagem', 'arquivo', 'indicacao')
       and cardinality(c.whatsapp) > 0 and c.rascunho is not null
       and coalesce(nullif(btrim(c.rascunho->>'titulo'), ''), c.vagas[1]) is not null
       and (
         -- o convite novo: uma vez
         (c.status = 'a_enviar'
          and not exists (select 1 from privado.convites_whatsapp_envios e where e.convite_id = c.id))
         -- o que a Meta recusou pelo limite do número: mais uma vez, 12 horas depois, com a nota verde
         or (coalesce(v_verde, false) and c.status = 'enviada'
             and (select count(*) from privado.convites_whatsapp_envios e where e.convite_id = c.id) = 1
             and exists (select 1 from privado.convites_whatsapp_envios e
                           join privado.whatsapp_conversa_mensagens m on m.wamid = e.wamid
                          where e.convite_id = c.id and e.criado_em < now() - interval '12 hours'
                            and m.status = 'falhou' and m.status_erro like '%131048%'))
       )
       -- um por número por dia
       and not exists (select 1 from privado.convites_whatsapp_envios e
                        where e.criado_em >= hoje and right(regexp_replace(e.numero, '\D', '', 'g'), 8) = right(c.whatsapp[1], 8))
       -- o número que pediu PARAR, ou que já é de uma conversa com a equipe
       and not exists (select 1 from privado.whatsapp_conversas w
                        where w.numero in ('55' || c.whatsapp[1], '55' || regexp_replace(c.whatsapp[1], '^([0-9]{2})9', '\1'))
                          and (w.avisos_parados_em is not null or w.situacao = 'equipe'))
     order by right(c.whatsapp[1], 8), (c.status = 'a_enviar') desc, c.criado_em desc
      ) x
     order by x.novo desc, x.criado_em desc
     limit case when coalesce(p_agora, false) then least(greatest(coalesce(p_limite, 20), 1), cfg.por_dia - v_feitos)
                else 1 end;
end
$$;

select privado.migracao_aplicada('20271108120000_convites_espacados');
