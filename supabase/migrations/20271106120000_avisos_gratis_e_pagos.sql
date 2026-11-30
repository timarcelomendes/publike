-- O que foi grátis e o que foi pago no aviso de vaga nova (30/11/2026; Marcelo, sobre o Admin › Procuradas › Aviso de
-- vaga nova: "tem como deixar claro no indicador, o que foi gratuito e o que foi pago?"). Pode rodar de novo.
--
-- privado.whatsapp_avisos_de_vaga guarda também o convite para quem está pronto que saiu pela conversa (migração
-- 20271104120000, sempre grátis), e ele entrava na conta do aviso (o "Hoje 30 de 20") e no teto do dia do aviso. Agora
-- cada linha diz de onde veio (origem), o teto do aviso conta só o aviso, e o Admin mostra, hoje e em 7 dias, os grátis
-- (dentro das 24 horas), os pagos (pelo modelo, com o custo) e os convites à parte.

alter table privado.whatsapp_avisos_de_vaga add column if not exists origem text not null default 'aviso';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'whatsapp_avisos_de_vaga_origem_check') then
    alter table privado.whatsapp_avisos_de_vaga add constraint whatsapp_avisos_de_vaga_origem_check
      check (origem in ('aviso', 'convite_pronto'));
  end if;
end
$$;
-- os convites que já saíram pela conversa
update privado.whatsapp_avisos_de_vaga a set origem = 'convite_pronto'
  from privado.convites_prontos c
 where c.canal = 'whatsapp' and c.conversa = a.conversa and c.anuncio_id = a.anuncio_id and a.origem = 'aviso'
   and not a.pelo_modelo and a.mandado_em >= c.criado_em;

-- o convite anota a origem
create or replace function public.servidor_convite_pronto_mandado(p_chave text, p_perfil uuid, p_anuncio uuid,
                                                                  p_ok boolean, p_wamid text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  x privado.convites_prontos;
  a public.anuncios;
begin
  perform privado.exigir_servidor(p_chave);
  select * into x from privado.convites_prontos c where c.perfil_id = p_perfil and c.anuncio_id = p_anuncio;
  if not found or x.canal <> 'whatsapp' then
    return;
  end if;
  if coalesce(p_ok, false) then
    insert into privado.whatsapp_avisos_de_vaga as w (conversa, anuncio_id, pelo_modelo, wamid, origem)
    values (x.conversa, p_anuncio, false, left(p_wamid, 200), 'convite_pronto')
    on conflict (conversa, anuncio_id) do update
      set pelo_modelo = false, wamid = excluded.wamid, falhou = null, mandado_em = now()
      where w.falhou is not null;
    return;
  end if;
  select * into a from public.anuncios an where an.id = p_anuncio;
  update privado.convites_prontos c set canal = 'site'
   where c.perfil_id = p_perfil and c.anuncio_id = p_anuncio;
  insert into public.notificacoes (destinatario_id, tipo, anuncio_id, ator_id, texto, link)
  values (p_perfil, 'vaga_combina', p_anuncio, a.autor_id,
          privado.texto_do_convite_pronto(a.titulo, a.bairro, a.cidade, x.km), '/anuncio/' || p_anuncio);
end
$$;


-- o teto do dia do aviso conta só o aviso (o convite tem o teto dele)
do $$
declare
  f text;
  antes text;
begin
  f := pg_get_functiondef('public.servidor_avisos_de_vaga_para_mandar(text, integer, boolean)'::regprocedure);
  if strpos(f, 'a.origem = ''aviso''') = 0 then
    antes := f;
    f := replace(f,
      '  select count(*) into v_hoje from privado.whatsapp_avisos_de_vaga a' || chr(10) || '   where a.falhou is null' || chr(10),
      '  select count(*) into v_hoje from privado.whatsapp_avisos_de_vaga a' || chr(10)
      || '   where a.falhou is null and a.origem = ''aviso''' || chr(10));
    if f = antes then
      raise exception 'servidor_avisos_de_vaga_para_mandar mudou: não achei a conta do dia';
    end if;
    execute f;
  end if;
end
$$;

-- os números do Admin
create or replace function public.admin_avisos_de_vaga_whatsapp()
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
  return (
    select jsonb_build_object(
      'ligado', not ('aviso_de_vaga' = any (c.tipos_desligados)),
      'por_dia', c.avisos_vaga_por_dia,
      'whatsapp_ativo', c.ativo,
      -- só o aviso de vaga nova (o convite para quem está pronto tem os números dele, em 'convites'); grátis é o de
      -- dentro das 24 horas, pago é o do modelo (marketing)
      'hoje', (select count(*) from privado.whatsapp_avisos_de_vaga a
                where a.falhou is null and a.origem = 'aviso'
                  and a.mandado_em >= ((now() at time zone 'America/Sao_Paulo')::date)::timestamp at time zone 'America/Sao_Paulo'),
      'hoje_modelo', (select count(*) from privado.whatsapp_avisos_de_vaga a
                       where a.falhou is null and a.origem = 'aviso' and a.pelo_modelo
                         and a.mandado_em >= ((now() at time zone 'America/Sao_Paulo')::date)::timestamp at time zone 'America/Sao_Paulo'),
      'semana', (select count(*) from privado.whatsapp_avisos_de_vaga a
                  where a.mandado_em > now() - interval '7 days' and a.falhou is null and a.origem = 'aviso'),
      'semana_modelo', (select count(*) from privado.whatsapp_avisos_de_vaga a
                         where a.mandado_em > now() - interval '7 days' and a.pelo_modelo and a.falhou is null
                           and a.origem = 'aviso'),
      'semana_falhas', (select count(*) from privado.whatsapp_avisos_de_vaga a
                         where a.mandado_em > now() - interval '7 days' and a.falhou is not null and a.origem = 'aviso'),
      -- o convite para quem está pronto pela conversa (sempre grátis, migração 20271104120000)
      'convites_hoje', (select count(*) from privado.whatsapp_avisos_de_vaga a
                         where a.falhou is null and a.origem = 'convite_pronto'
                           and a.mandado_em >= ((now() at time zone 'America/Sao_Paulo')::date)::timestamp at time zone 'America/Sao_Paulo'),
      'convites_semana', (select count(*) from privado.whatsapp_avisos_de_vaga a
                           where a.mandado_em > now() - interval '7 days' and a.falhou is null
                             and a.origem = 'convite_pronto'),
      -- quem se candidatou depois do aviso (a conta do número curtiu a vaga do aviso)
      'semana_candidaturas', (select count(*) from privado.whatsapp_avisos_de_vaga a
                               join privado.whatsapp_conversas cv on cv.chave = a.conversa
                               join auth.users u on u.phone = privado.telefone_do_login(cv.numero)
                               join public.curtidas cu on cu.perfil_id = u.id and cu.anuncio_id = a.anuncio_id
                                                      and cu.criado_em >= a.mandado_em
                              where a.mandado_em > now() - interval '7 days' and a.falhou is null and a.origem = 'aviso'),
      'pessoas', (select count(distinct p.conversa) from privado.whatsapp_procuras p
                   join privado.whatsapp_conversas cv on cv.chave = p.conversa
                  where p.procurada_em > now() - interval '30 days' and cv.avisos_parados_em is null),
      'pararam', (select count(*) from privado.whatsapp_conversas cv where cv.avisos_parados_em is not null),
      'freio', privado.freio_dos_avisos_de_vaga())
      from privado.config_whatsapp c where c.id);
end
$$;


notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271106120000_avisos_gratis_e_pagos');
