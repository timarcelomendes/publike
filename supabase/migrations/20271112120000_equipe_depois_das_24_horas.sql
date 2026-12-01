-- A equipe e a janela de 24 horas do WhatsApp (01/12/2026). Pode rodar de novo.
--
-- No domingo (29/11), 3 conversas passaram para a equipe e ficaram sem resposta até a janela de 24 horas fechar; depois
-- dela, a Meta só deixa mandar modelo aprovado, e a equipe não tinha como responder (Marcelo: "já passou 24h, não
-- consigo responder"). Agora:
--   1. Faltando 4 horas para a janela fechar sem resposta da equipe, a equipe recebe o aviso de novo
--      (public.servidor_lembrar_equipe_janela, pelo robô das filas).
--   2. Com a janela fechada, a resposta da equipe fica guardada (public.admin_whatsapp_resposta_guardar) e sai o modelo
--      publike_equipe_respondeu ("a equipe do Publike te respondeu", botão "Ver a resposta"). Quando a pessoa toca ou
--      escreve, a janela abre e as respostas guardadas saem na hora (public.servidor_whatsapp_respostas_guardadas).

-- 1. O aviso antes de a janela fechar ----------------------------------------------------------------------------------

alter table privado.whatsapp_conversas add column if not exists equipe_lembrada_em timestamptz;

create or replace function public.servidor_lembrar_equipe_janela(p_chave text)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  cv record;
  n integer := 0;
  v_conversa text;
begin
  perform privado.exigir_servidor(p_chave);
  for cv in
    select c.chave, c.nome, c.numero, c.ultima_da_pessoa_em
      from privado.whatsapp_conversas c
     where c.situacao = 'equipe'
       -- faltam de 0 a 4 horas para fechar
       and c.ultima_da_pessoa_em between now() - interval '24 hours' and now() - interval '20 hours'
       and (c.equipe_lembrada_em is null or c.equipe_lembrada_em < c.ultima_da_pessoa_em)
       and not exists (select 1 from privado.whatsapp_conversa_mensagens m
                        where m.chave = c.chave and m.de = 'equipe' and m.criado_em > c.ultima_da_pessoa_em)
     order by c.ultima_da_pessoa_em
     limit 20
  loop
    update privado.whatsapp_conversas c set equipe_lembrada_em = now() where c.chave = cv.chave;
    select left(string_agg(
             case x.de when 'pessoa' then coalesce(cv.nome, 'Pessoa') when 'equipe' then 'Equipe' else 'Publike' end
             || ': ' || left(regexp_replace(x.texto, '\s*\[Bot(ão|ões):[^\]]*\]\s*$', ''), 600),
             E'\n\n' order by x.criado_em, x.id), 4000)
      into v_conversa
      from (select m.id, m.de, m.texto, m.criado_em from privado.whatsapp_conversa_mensagens m
             where m.chave = cv.chave order by m.criado_em desc, m.id desc limit 6) x;
    perform privado.avisar_equipe('aviso_whatsapp_conversa', jsonb_build_object(
      'quem', coalesce(cv.nome, 'Uma pessoa') || ' (final ' || right(cv.numero, 4) || ')',
      'motivo', 'ninguém da equipe respondeu, e a janela de 24 horas fecha às '
                || to_char((cv.ultima_da_pessoa_em + interval '24 hours') at time zone 'America/Sao_Paulo', 'HH24"h"MI')
                || '. Depois disso, a resposta sai pelo modelo "a equipe te respondeu"',
      'mensagem', coalesce(v_conversa, '(sem texto)'),
      'caminho', '/admin/whatsapp?aba=conversas&c=' || cv.chave));
    n := n + 1;
  end loop;
  return n;
end
$$;

revoke execute on function public.servidor_lembrar_equipe_janela(text) from public;
grant execute on function public.servidor_lembrar_equipe_janela(text) to anon, authenticated, service_role;

-- 2. A resposta guardada ---------------------------------------------------------------------------------------------

create table if not exists privado.whatsapp_respostas_guardadas (
  id bigint generated always as identity primary key,
  chave text not null,
  texto text not null check (char_length(texto) between 1 and 4000),
  criado_por uuid,
  criado_em timestamptz not null default now(),
  entregue_em timestamptz
);
create index if not exists whatsapp_respostas_guardadas_chave on privado.whatsapp_respostas_guardadas (chave, id)
  where entregue_em is null;
alter table privado.whatsapp_respostas_guardadas enable row level security;
revoke all on table privado.whatsapp_respostas_guardadas from public, anon, authenticated;

-- A equipe guarda a resposta (o site manda o modelo e registra na conversa com admin_whatsapp_conversa_registrar).
create or replace function public.admin_whatsapp_resposta_guardar(p_conversa text, p_texto text)
returns bigint
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id bigint;
begin
  if not (privado.eh_admin() or privado.equipe_publike()) then
    raise exception 'Só a equipe do Publike.' using errcode = '42501';
  end if;
  if not exists (select 1 from privado.whatsapp_conversas c where c.chave = p_conversa) then
    raise exception 'Não achamos essa conversa.' using errcode = 'P0001';
  end if;
  insert into privado.whatsapp_respostas_guardadas (chave, texto, criado_por)
  values (p_conversa, left(btrim(p_texto), 4000), auth.uid())
  returning id into v_id;
  return v_id;
end
$$;

revoke execute on function public.admin_whatsapp_resposta_guardar(text, text) from public, anon;
grant execute on function public.admin_whatsapp_resposta_guardar(text, text) to authenticated, service_role;

-- A pessoa voltou (a janela abriu): as respostas guardadas nos últimos 30 dias, na ordem, já marcadas como entregues.
create or replace function public.servidor_whatsapp_respostas_guardadas(p_chave text, p_conversa text)
returns table (id bigint, texto text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  return query
  update privado.whatsapp_respostas_guardadas r
     set entregue_em = now()
   where r.chave = p_conversa and r.entregue_em is null and r.criado_em > now() - interval '30 days'
  returning r.id, r.texto;
end
$$;

-- A resposta guardada que saiu entra na conversa, como da equipe.
create or replace function public.servidor_whatsapp_resposta_entregue(p_chave text, p_conversa text, p_texto text,
                                                                      p_wamid text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  insert into privado.whatsapp_conversa_mensagens (chave, de, texto, wamid)
  values (p_conversa, 'equipe', left(btrim(p_texto), 4000), nullif(left(p_wamid, 200), ''));
  update privado.whatsapp_conversas c set ultima_em = now() where c.chave = p_conversa;
end
$$;

revoke execute on function public.servidor_whatsapp_respostas_guardadas(text, text),
  public.servidor_whatsapp_resposta_entregue(text, text, text, text) from public;
grant execute on function public.servidor_whatsapp_respostas_guardadas(text, text),
  public.servidor_whatsapp_resposta_entregue(text, text, text, text) to anon, authenticated, service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271112120000_equipe_depois_das_24_horas');
