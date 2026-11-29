-- Denunciar nas conversas (29/11/2026, pedido do Marcelo: "deixar um botão, opção para denunciar, mas precisa deixar
-- claro que deve ser usado para situações reais", no WhatsApp do Publike e nas conversas do site). Pode rodar de novo.
--
-- 1. privado.denuncias_conversa: a denúncia de uma pessoa (pela conversa do site) ou pelo WhatsApp do Publike
-- 2. public.denunciar_conversa: a do site. Só quem tem conversa com a pessoa; até 10 por dia (o mesmo limite das
--    denúncias de anúncio). Quando a pessoa denunciada publicou a vaga da conversa, a vaga recebe a denúncia também
--    (public.denuncias): é o que tira a vaga do ar quando várias pessoas denunciam.
-- 3. public.servidor_whatsapp_denuncia: a do WhatsApp. A conversa passa para a equipe e o aviso sai sempre (sem a
--    espera de 6 horas do aviso comum).
-- 4. Admin › Denúncias: a lista e a resposta da equipe
-- 5. O e-mail 'aviso_denuncia_conversa' para os "Avisos para a equipe"
-- E a equipe no WhatsApp (o mesmo pedido: "quando o publike assumir uma conversa com a equipe, o usuario precisa saber"
-- e "melhore as interacoes do chat"; nos últimos 30 dias, 19 de 23 pessoas a quem o automático disse "vou pedir para
-- alguém da equipe te responder" não tiveram resposta):
-- 6. public.servidor_whatsapp_espera_da_equipe: o que a conversa recebeu desde que passou para a equipe (o automático
--    avisa uma vez quem escreve esperando, e fica quieto quando a equipe já respondeu)
-- 7. public.servidor_whatsapp_voltar_ao_automatico: o "Voltar ao automático" de quem pediu a equipe
-- 8. admin_whatsapp_conversa_numero com o nome e a situação (o aviso de que a equipe assumiu)
-- 9. Admin › WhatsApp › Conversas: a busca por nome ou número, quem está esperando a equipe (e desde quando) e as
--    denúncias
-- 10. public.admin_whatsapp_contexto: a pessoa da conversa (a conta, as candidaturas, as entrevistas, as vagas e as
--     denúncias), ao lado da conversa

-- 1. -------------------------------------------------------------------------------------------------------------------
create table if not exists privado.denuncias_conversa (
  id bigint generated always as identity primary key,
  canal text not null check (canal in ('site', 'whatsapp')),
  denunciante uuid references public.perfis(id) on delete set null,
  whatsapp_conversa text,
  denunciado uuid references public.perfis(id) on delete set null,
  anuncio_id uuid references public.anuncios(id) on delete set null,
  motivo text not null check (motivo in ('cobra_dinheiro', 'pede_dados', 'golpe', 'assedio', 'outro')),
  detalhes text check (detalhes is null or char_length(detalhes) <= 2000),
  status text not null default 'aberta' check (status in ('aberta', 'procedente', 'improcedente')),
  nota text check (nota is null or char_length(nota) <= 500),
  criado_em timestamptz not null default now(),
  analisada_em timestamptz
);
create index if not exists denuncias_conversa_abertas_idx on privado.denuncias_conversa (criado_em desc)
  where status = 'aberta';
create index if not exists denuncias_conversa_denunciado_idx on privado.denuncias_conversa (denunciado);
alter table privado.denuncias_conversa enable row level security;
revoke all on privado.denuncias_conversa from public, anon, authenticated;

-- 2. -------------------------------------------------------------------------------------------------------------------
create or replace function privado.motivo_da_denuncia_conversa(p_motivo text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_motivo
           when 'cobra_dinheiro' then 'pediu dinheiro'
           when 'pede_dados' then 'pediu documento, senha ou dados'
           when 'golpe' then 'vaga falsa ou golpe'
           when 'assedio' then 'assédio, ofensa ou ameaça'
           else 'outro' end
$$;

create or replace function public.denunciar_conversa(p_outro uuid, p_motivo text, p_detalhes text default null,
                                                     p_anuncio uuid default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_eu uuid := public.conta_atual();
  v_detalhes text := nullif(btrim(left(coalesce(p_detalhes, ''), 2000)), '');
  v_anuncio uuid;
  v_contexto uuid;
  v_id bigint;
  v_nome_eu text;
  v_nome_outro text;
  v_na_vaga integer := 0;
begin
  if v_eu is null then
    raise exception 'Entre na sua conta para denunciar.' using errcode = '42501';
  end if;
  if p_outro is null or p_outro = v_eu then
    raise exception 'Não achamos essa conversa.' using errcode = 'P0001';
  end if;
  if p_motivo is null or p_motivo not in ('cobra_dinheiro', 'pede_dados', 'golpe', 'assedio', 'outro') then
    raise exception 'Escolha o que aconteceu.' using errcode = '22023', hint = 'motivo';
  end if;
  if p_motivo = 'outro' and coalesce(char_length(v_detalhes), 0) < 10 then
    raise exception 'Conte o que aconteceu, em poucas palavras.' using errcode = '22023', hint = 'detalhes';
  end if;
  -- só quem conversou com a pessoa denuncia por aqui
  if not exists (select 1 from public.conversas c
                  where (c.conta_a = v_eu and c.conta_b = p_outro) or (c.conta_a = p_outro and c.conta_b = v_eu))
     and not exists (select 1 from public.mensagens m join public.anuncios a on a.id = m.anuncio_id
                      where (m.perfil_id = v_eu and a.autor_id = p_outro) or (m.perfil_id = p_outro and a.autor_id = v_eu)) then
    raise exception 'Não achamos essa conversa.' using errcode = 'P0001';
  end if;
  perform privado.exigir_conta_ativa();
  -- a vaga da conversa, quando é da pessoa denunciada (recebe a denúncia também); a de quem denuncia fica só de contexto
  select a.id into v_anuncio from public.anuncios a
   where a.id = p_anuncio and a.autor_id = p_outro and a.tipo = 'vaga';
  select a.id into v_contexto from public.anuncios a
   where a.id = p_anuncio and a.autor_id in (v_eu, p_outro);
  -- o limite do dia (com a vaga, quem conta é a denúncia da vaga, logo abaixo)
  if v_anuncio is null then
    perform privado.conferir_limite('denuncia', 10,
      'Você já enviou muitas denúncias hoje. A equipe vai analisar as que chegaram.');
  end if;

  insert into privado.denuncias_conversa (canal, denunciante, denunciado, anuncio_id, motivo, detalhes)
  values ('site', v_eu, p_outro, coalesce(v_anuncio, v_contexto), p_motivo, v_detalhes)
  returning id into v_id;

  -- a vaga recebe a denúncia também (a mesma regra das denúncias da página da vaga), uma vez por pessoa; essa já avisa
  -- a equipe ('aviso_denuncia'), e o aviso desta fica só para quando ela não entrou
  if v_anuncio is not null then
    insert into public.denuncias (anuncio_id, motivo, detalhes)
    values (v_anuncio,
            case p_motivo when 'cobra_dinheiro' then 'cobra_taxa' when 'pede_dados' then 'golpe'
                          when 'golpe' then 'golpe' when 'assedio' then 'ofensivo' else 'outro' end,
            left(coalesce('Pela conversa: ' || v_detalhes, 'Pela conversa.'), 1000))
    on conflict (anuncio_id, autor_id) do nothing;
    get diagnostics v_na_vaga = row_count;
  end if;
  if v_na_vaga > 0 then
    return jsonb_build_object('ok', true, 'id', v_id, 'na_vaga', true);
  end if;

  select p.nome into v_nome_eu from public.perfis p where p.id = v_eu;
  select p.nome into v_nome_outro from public.perfis p where p.id = p_outro;
  perform privado.avisar_equipe('aviso_denuncia_conversa', jsonb_build_object(
    'quem', coalesce(v_nome_eu, 'Uma pessoa'),
    'denunciado', coalesce(v_nome_outro, 'outra pessoa'),
    'canal', 'conversa do site',
    'motivo', privado.motivo_da_denuncia_conversa(p_motivo),
    'mensagem', coalesce(v_detalhes, '(sem detalhes)'),
    'caminho', '/admin/denuncias#conversas'));
  return jsonb_build_object('ok', true, 'id', v_id, 'na_vaga', false);
end
$$;


revoke execute on function public.denunciar_conversa(uuid, text, text, uuid), privado.motivo_da_denuncia_conversa(text)
  from public, anon;
grant execute on function public.denunciar_conversa(uuid, text, text, uuid) to authenticated, service_role;

-- 3. -------------------------------------------------------------------------------------------------------------------
create or replace function public.servidor_whatsapp_denuncia(p_chave text, p_conversa text, p_detalhes text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  cv privado.whatsapp_conversas;
  v_detalhes text := nullif(btrim(left(coalesce(p_detalhes, ''), 2000)), '');
  v_perfil uuid;
  v_id bigint;
begin
  perform privado.exigir_servidor(p_chave);
  select * into cv from privado.whatsapp_conversas c where c.chave = p_conversa;
  if not found then
    return jsonb_build_object('ok', false);
  end if;
  -- quem denuncia: a conta do número (o WhatsApp do perfil, como no resto do atendimento, ou o login pelo WhatsApp)
  select coalesce(
           (select k.id from privado.conta_do_numero_whatsapp(p_conversa) k),
           (select u.id from auth.users u
             where coalesce(u.phone, '') <> '' and privado.chave_do_numero(u.phone) = p_conversa
             limit 1))
    into v_perfil;
  -- uma por conversa a cada hora: quem manda a história em várias mensagens não abre várias denúncias
  select d.id into v_id from privado.denuncias_conversa d
   where d.whatsapp_conversa = p_conversa and d.status = 'aberta' and d.criado_em > now() - interval '1 hour'
   order by d.criado_em desc limit 1;
  if v_id is not null then
    update privado.denuncias_conversa d
       set detalhes = left(concat_ws(E'\n', d.detalhes, v_detalhes), 2000)
     where d.id = v_id;
    return jsonb_build_object('ok', true, 'id', v_id, 'nova', false);
  end if;

  insert into privado.denuncias_conversa (canal, denunciante, whatsapp_conversa, motivo, detalhes)
  values ('whatsapp', v_perfil, p_conversa, 'outro', v_detalhes)
  returning id into v_id;

  -- a conversa vai para a equipe (o automático fica quieto)
  update privado.whatsapp_conversas c
     set situacao = 'equipe',
         equipe_desde = case when c.situacao <> 'equipe' then now() else c.equipe_desde end,
         equipe_avisada_em = now(),
         ultima_em = now()
   where c.chave = p_conversa;

  perform privado.avisar_equipe('aviso_denuncia_conversa', jsonb_build_object(
    'quem', coalesce(cv.nome, 'Uma pessoa') || ' (final ' || right(cv.numero, 4) || ')',
    'denunciado', '(conta no relato)',
    'canal', 'WhatsApp do Publike',
    'motivo', 'denúncia pelo WhatsApp',
    'mensagem', coalesce(v_detalhes, '(sem texto)'),
    'caminho', '/admin/whatsapp?aba=conversas&c=' || p_conversa));
  return jsonb_build_object('ok', true, 'id', v_id, 'nova', true);
end
$$;
revoke execute on function public.servidor_whatsapp_denuncia(text, text, text) from public;
grant execute on function public.servidor_whatsapp_denuncia(text, text, text) to anon, authenticated, service_role;

-- 4. -------------------------------------------------------------------------------------------------------------------
create or replace function public.admin_denuncias_conversa(p_status text default 'aberta')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (privado.eh_admin() or public.eh_moderador() or privado.equipe_publike()) then
    raise exception 'Só a moderação do Publike.' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', d.id, 'canal', d.canal, 'motivo', d.motivo,
             'motivo_nome', privado.motivo_da_denuncia_conversa(d.motivo),
             'detalhes', d.detalhes, 'status', d.status, 'nota', d.nota,
             'criado_em', d.criado_em, 'analisada_em', d.analisada_em,
             'denunciante', d.denunciante, 'denunciante_nome', (select p.nome from public.perfis p where p.id = d.denunciante),
             'denunciado', d.denunciado, 'denunciado_nome', (select p.nome from public.perfis p where p.id = d.denunciado),
             'anuncio_id', d.anuncio_id, 'anuncio_titulo', (select a.titulo from public.anuncios a where a.id = d.anuncio_id),
             'whatsapp_conversa', d.whatsapp_conversa,
             'whatsapp_nome', (select w.nome from privado.whatsapp_conversas w where w.chave = d.whatsapp_conversa),
             -- quantas vezes a mesma pessoa já foi denunciada pelas conversas
             'outras', (select count(*) from privado.denuncias_conversa x
                         where d.denunciado is not null and x.denunciado = d.denunciado and x.id <> d.id))
           order by d.criado_em desc)
      from (select * from privado.denuncias_conversa y
             where p_status = 'todas' or y.status = p_status
             order by y.criado_em desc limit 100) d), '[]'::jsonb);
end
$$;

create or replace function public.admin_resolver_denuncia_conversa(p_id bigint, p_status text, p_nota text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not (privado.eh_admin() or public.eh_moderador() or privado.equipe_publike()) then
    raise exception 'Só a moderação do Publike.' using errcode = '42501';
  end if;
  if p_status not in ('aberta', 'procedente', 'improcedente') then
    raise exception 'Escolha o resultado.' using errcode = '22023';
  end if;
  update privado.denuncias_conversa d
     set status = p_status,
         nota = nullif(btrim(left(coalesce(p_nota, ''), 500)), ''),
         analisada_em = case when p_status = 'aberta' then null else now() end
   where d.id = p_id;
  if not found then
    raise exception 'Denúncia não encontrada.' using errcode = 'P0002';
  end if;
end
$$;

revoke execute on function public.admin_denuncias_conversa(text), public.admin_resolver_denuncia_conversa(bigint, text, text)
  from public, anon;
grant execute on function public.admin_denuncias_conversa(text), public.admin_resolver_denuncia_conversa(bigint, text, text)
  to authenticated, service_role;

-- 5. -------------------------------------------------------------------------------------------------------------------
insert into public.modelos_email
  (chave, grupo, ordem, nome, descricao, variaveis, assunto, corpo, botao, assunto_padrao, corpo_padrao, botao_padrao)
select v.chave, v.grupo, v.ordem, v.nome, v.descricao, v.variaveis, v.assunto, v.corpo, v.botao, v.assunto, v.corpo, v.botao
  from (values
    ('aviso_denuncia_conversa', 'equipe', 63, 'Denúncia numa conversa',
     'Aviso para a equipe quando alguém denuncia uma pessoa pela conversa do site ou pelo WhatsApp do Publike. Sai '
       || 'sempre, na hora.',
     array['quem', 'denunciado', 'canal', 'motivo', 'mensagem'],
     'Denúncia: {{quem}} denunciou {{denunciado}}',
     E'{{quem}} denunciou {{denunciado}} pela {{canal}} ({{motivo}}).\n\nO que a pessoa contou:\n\n{{mensagem}}\n\n'
       || 'Veja em Admin › Denúncias (as do WhatsApp também estão em Admin › WhatsApp › Conversas, com a equipe).',
     null::text)
  ) as v(chave, grupo, ordem, nome, descricao, variaveis, assunto, corpo, botao)
on conflict (chave) do nothing;

-- 6. -------------------------------------------------------------------------------------------------------------------
-- O que a conversa recebeu desde que passou para a equipe (as mensagens do automático e da equipe, sem as da pessoa):
-- com a equipe já respondendo, o automático fica quieto; sem nada, a equipe assumiu sem conseguir avisar (a janela de
-- 24 horas estava fechada) e o automático avisa quem escreve; com o aviso da passagem, avisa uma vez quem escreve
-- esperando. Fora da equipe, null.
create or replace function public.servidor_whatsapp_espera_da_equipe(p_chave text, p_conversa text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  cv privado.whatsapp_conversas;
begin
  perform privado.exigir_servidor(p_chave);
  select * into cv from privado.whatsapp_conversas c where c.chave = p_conversa;
  if not found or cv.situacao <> 'equipe' then
    return null;
  end if;
  return jsonb_build_object(
    'desde', cv.equipe_desde,
    'mensagens', coalesce((select jsonb_agg(jsonb_build_object('de', x.de, 'texto', left(x.texto, 600)) order by x.criado_em, x.id)
                             from (select m.id, m.de, m.texto, m.criado_em from privado.whatsapp_conversa_mensagens m
                                    where m.chave = p_conversa and m.de <> 'pessoa'
                                      and m.criado_em >= coalesce(cv.equipe_desde, now())
                                    order by m.criado_em desc, m.id desc limit 20) x), '[]'::jsonb));
end
$$;
revoke execute on function public.servidor_whatsapp_espera_da_equipe(text, text) from public;
grant execute on function public.servidor_whatsapp_espera_da_equipe(text, text) to anon, authenticated, service_role;

-- 7. -------------------------------------------------------------------------------------------------------------------
-- O toque em "Voltar ao automático": quem pediu a equipe (ou estava esperando) volta ao atendimento automático. A
-- escolha é da pessoa, mesmo com a equipe na conversa (a tela da equipe mostra que voltou).
create or replace function public.servidor_whatsapp_voltar_ao_automatico(p_chave text, p_conversa text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  update privado.whatsapp_conversas c
     set situacao = 'robo', equipe_desde = null, ultima_em = now()
   where c.chave = p_conversa and c.situacao = 'equipe';
  return found;
end
$$;
revoke execute on function public.servidor_whatsapp_voltar_ao_automatico(text, text) from public;
grant execute on function public.servidor_whatsapp_voltar_ao_automatico(text, text) to anon, authenticated, service_role;

-- 8. -------------------------------------------------------------------------------------------------------------------
-- O número, a janela de 24 horas e agora o nome e a situação: a equipe que pega a conversa avisa a pessoa pelo nome, e
-- a primeira resposta da equipe numa conversa do automático vem com o aviso de que agora é a equipe
create or replace function public.admin_whatsapp_conversa_numero(p_conversa text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  cv privado.whatsapp_conversas;
begin
  if not (privado.eh_admin() or privado.equipe_publike()) then
    raise exception 'Só a equipe do Publike.' using errcode = '42501';
  end if;
  select * into cv from privado.whatsapp_conversas c where c.chave = p_conversa;
  if not found then
    raise exception 'Não achamos essa conversa.' using errcode = 'P0002';
  end if;
  return jsonb_build_object('numero', cv.numero,
                            'janela_aberta', cv.ultima_da_pessoa_em > now() - interval '24 hours',
                            'nome', cv.nome,
                            'situacao', cv.situacao);
end
$$;

-- 9. -------------------------------------------------------------------------------------------------------------------
-- Desde quando a pessoa espera a equipe: a primeira mensagem dela sem resposta da equipe depois (contando um pouco antes
-- da passagem, que é a mensagem que pediu a equipe). Sem mensagem esperando, null.
create or replace function privado.whatsapp_esperando_desde(c privado.whatsapp_conversas)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select min(m.criado_em)
    from privado.whatsapp_conversa_mensagens m
   where m.chave = c.chave and m.de = 'pessoa'
     and m.criado_em > greatest(
           coalesce((select max(q.criado_em) from privado.whatsapp_conversa_mensagens q
                      where q.chave = c.chave and q.de = 'equipe'), '-infinity'::timestamptz),
           coalesce(c.equipe_desde, now()) - interval '10 minutes')
$$;
revoke execute on function privado.whatsapp_esperando_desde(privado.whatsapp_conversas) from public;

-- (a mesma função de 20270805120000, com a busca, quem espera a equipe e as denúncias)
drop function if exists public.admin_whatsapp_conversas(text);
create or replace function public.admin_whatsapp_conversas(p_filtro text default 'todas', p_busca text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_busca text := nullif(btrim(left(coalesce(p_busca, ''), 60)), '');
  v_digitos text := regexp_replace(coalesce(p_busca, ''), '\D', '', 'g');
  v_parecido text;
begin
  if not (privado.eh_admin() or privado.equipe_publike()) then
    raise exception 'Só a equipe do Publike.' using errcode = '42501';
  end if;
  v_parecido := '%' || replace(replace(replace(coalesce(v_busca, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return jsonb_build_object(
    'ligado', coalesce((select c.atendimento_ligado from privado.config_whatsapp c where c.id), false),
    'por_dia', coalesce((select c.atendimento_por_dia from privado.config_whatsapp c where c.id), 30),
    'resumo', (select jsonb_build_object(
                 'conversas_7_dias', count(*) filter (where c.criado_em > now() - interval '7 days'),
                 'de_anuncio_7_dias', count(*) filter (where c.criado_em > now() - interval '7 days'
                                                         and c.origem is not null),
                 'com_a_equipe', count(*) filter (where c.situacao = 'equipe'),
                 -- com a equipe e a última palavra é da pessoa (sem resposta da equipe depois dela)
                 'esperando', count(*) filter (where c.situacao = 'equipe' and privado.whatsapp_esperando_desde(c) is not null),
                 'denuncias', (select count(*) from privado.denuncias_conversa d
                                where d.canal = 'whatsapp' and d.status = 'aberta'),
                 'trabalho', count(*) filter (where c.perfil = 'trabalho'),
                 'contratar', count(*) filter (where c.perfil = 'contratar'),
                 'respostas_robo_7_dias', (select count(*) from privado.whatsapp_conversa_mensagens m
                                            where m.de = 'robo' and m.criado_em > now() - interval '7 days'),
                 'gratis_agora', count(*) filter (where c.gratis_ate > now()),
                 -- as contas criadas depois de abrir um link do atendimento (utm_source=whatsapp, utm_campaign=atendimento)
                 'contas_7_dias', (select count(*) from privado.origens o
                                    where o.origem like 'whatsapp:atendimento%'
                                      and o.criado_em > now() - interval '7 days'),
                 'contas_30_dias', (select count(*) from privado.origens o
                                     where o.origem like 'whatsapp:atendimento%'
                                       and o.criado_em > now() - interval '30 days'))
                 from privado.whatsapp_conversas c),
    'lista', coalesce((
      select jsonb_agg(x order by x->>'ultima_em' desc)
        from (select jsonb_build_object(
                       'chave', c.chave,
                       'nome', c.nome,
                       'final', right(c.numero, 4),
                       'perfil', c.perfil,
                       'situacao', c.situacao,
                       'origem', c.origem,
                       'gratis_ate', c.gratis_ate,
                       'janela_aberta', c.ultima_da_pessoa_em > now() - interval '24 hours',
                       'ultima_em', c.ultima_em,
                       'nao_vista', c.vista_em is null,
                       'esperando_desde', case when c.situacao = 'equipe' then privado.whatsapp_esperando_desde(c) end,
                       'denuncia', exists (select 1 from privado.denuncias_conversa d
                                            where d.whatsapp_conversa = c.chave and d.status = 'aberta'),
                       'conta', (select jsonb_build_object('id', k.id, 'nome', k.nome, 'tipo', k.tipo)
                                   from privado.conta_do_numero_whatsapp(c.chave) k),
                       -- a última mensagem, sem os botões entre colchetes do fim
                       'ultima', (select jsonb_build_object('de', m.de, 'texto', left(regexp_replace(m.texto,
                                           '\s*\[Bot(ão|ões):[^\]]*\]\s*$', ''), 160))
                                    from privado.whatsapp_conversa_mensagens m
                                   where m.chave = c.chave order by m.criado_em desc, m.id desc limit 1)) as x
                from privado.whatsapp_conversas c
               where case coalesce(p_filtro, 'todas')
                       when 'equipe' then c.situacao = 'equipe'
                       when 'esperando' then c.situacao = 'equipe' and privado.whatsapp_esperando_desde(c) is not null
                       when 'denuncia' then exists (select 1 from privado.denuncias_conversa d
                                                     where d.whatsapp_conversa = c.chave and d.status = 'aberta')
                       when 'anuncio' then c.origem is not null
                       when 'trabalho' then c.perfil = 'trabalho'
                       when 'contratar' then c.perfil = 'contratar'
                       else true end
                 and (v_busca is null
                      or (length(v_digitos) >= 4 and c.numero like '%' || v_digitos || '%')
                      or c.nome ilike v_parecido)
               order by c.ultima_em desc
               limit 100) l), '[]'::jsonb));
end
$$;
revoke execute on function public.admin_whatsapp_conversas(text, text) from public, anon;
grant execute on function public.admin_whatsapp_conversas(text, text) to authenticated, service_role;

-- 10. ------------------------------------------------------------------------------------------------------------------
-- A pessoa da conversa, para a equipe responder sem procurar: a conta do número, as últimas candidaturas (com a etapa),
-- as próximas entrevistas, as vagas no ar de quem contrata e as denúncias (da conversa, de quem denunciou ou contra ela)
create or replace function public.admin_whatsapp_contexto(p_conversa text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_conta uuid;
begin
  if not (privado.eh_admin() or privado.equipe_publike()) then
    raise exception 'Só a equipe do Publike.' using errcode = '42501';
  end if;
  select k.id into v_conta from privado.conta_do_numero_whatsapp(p_conversa) k;
  return jsonb_build_object(
    'conta', (select jsonb_build_object('id', p.id, 'nome', p.nome, 'tipo', p.tipo, 'criado_em', p.criado_em,
                                        'curriculo', exists (select 1 from public.curriculos cu where cu.perfil_id = p.id))
                from public.perfis p where p.id = v_conta),
    'candidaturas', coalesce((select jsonb_agg(jsonb_build_object(
                                       'anuncio_id', x.anuncio_id, 'titulo', x.titulo, 'status', x.status,
                                       'vaga_status', x.vaga_status, 'quem', x.quem, 'em', x.criado_em)
                                     order by x.criado_em desc)
                                from (select c.anuncio_id, a.titulo, c.status, a.status as vaga_status, c.criado_em,
                                             (select q.nome from public.perfis q where q.id = a.autor_id) as quem
                                        from public.curtidas c join public.anuncios a on a.id = c.anuncio_id
                                       where v_conta is not null and c.perfil_id = v_conta
                                       order by c.criado_em desc limit 5) x), '[]'::jsonb),
    'entrevistas', coalesce((select jsonb_agg(jsonb_build_object(
                                      'anuncio_id', x.anuncio_id, 'titulo', x.titulo, 'quando', x.quando,
                                      'situacao', x.situacao, 'formato', x.formato, 'sou', x.sou)
                                    order by x.quando)
                               from (select e.anuncio_id, a.titulo, e.quando, e.situacao, e.formato,
                                            case when e.perfil_id = v_conta then 'candidato' else 'empresa' end as sou
                                       from public.entrevistas e join public.anuncios a on a.id = e.anuncio_id
                                      where v_conta is not null and (e.perfil_id = v_conta or a.autor_id = v_conta)
                                        and e.situacao in ('marcada', 'confirmada', 'remarcar', 'escolher')
                                        and e.quando > now() - interval '12 hours'
                                      order by e.quando limit 5) x), '[]'::jsonb),
    'vagas', coalesce((select jsonb_agg(jsonb_build_object(
                                'anuncio_id', x.id, 'titulo', x.titulo, 'status', x.status, 'candidatos', x.candidatos)
                              order by x.criado_em desc)
                         from (select a.id, a.titulo, a.status, a.criado_em,
                                      (select count(*) from public.curtidas c where c.anuncio_id = a.id) as candidatos
                                 from public.anuncios a
                                where v_conta is not null and a.autor_id = v_conta and a.tipo = 'vaga'
                                  and a.status in ('ativo', 'em_analise', 'pausado')
                                order by a.criado_em desc limit 5) x), '[]'::jsonb),
    'denuncias', coalesce((select jsonb_agg(jsonb_build_object(
                                    'id', d.id, 'canal', d.canal, 'status', d.status, 'em', d.criado_em,
                                    'motivo', privado.motivo_da_denuncia_conversa(d.motivo),
                                    'contra', v_conta is not null and d.denunciado = v_conta)
                                  order by d.criado_em desc)
                             from (select * from privado.denuncias_conversa y
                                    where y.whatsapp_conversa = p_conversa
                                       or (v_conta is not null and (y.denunciante = v_conta or y.denunciado = v_conta))
                                    order by y.criado_em desc limit 5) d), '[]'::jsonb));
end
$$;
revoke execute on function public.admin_whatsapp_contexto(text) from public, anon;
grant execute on function public.admin_whatsapp_contexto(text) to authenticated, service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271102120000_denuncias_nas_conversas');
