-- "Ainda contratando?" (16/12/2026; claude/achado-vagas-novas-e-o-cpf.md). As vagas novas caíram de 39 para 17 por
-- semana, e o Marcelo aprovou chamar quem publicou e parou ("Ok", "Maravilha" e "Adicione o link do app também"):
-- - pelo WhatsApp dele, com a mensagem pronta (o número do Publike fica de fora: a nota está Média, a Meta só deixa
--   mandar a quem aceitou e, fora das 24 horas, só por modelo). A mensagem leva o link que abre a conversa com o
--   WhatsApp do Publike: quem começa é a empresa, e o robô responde de graça, com os botões;
-- - uma vez por conta, o sino e o e-mail com o "Publicar parecida" (a última vaga, preenchida).
-- Pode rodar de novo.
--
-- 1. privado.ainda_contratando: por conta, quando a equipe chamou no WhatsApp e quando saíram o sino e o e-mail
-- 2. privado.ainda_contratando_contas(): a lista (quem parou de publicar e quem já foi chamado ou avisado)
-- 3. o e-mail: o grupo "Convites do Publike" (quem desligou não recebe) e o modelo (Admin › E-mails › Textos)
-- 4. o que a tela usa: equipe_ainda_contratando, equipe_ainda_contratando_chamei e equipe_ainda_contratando_avisar
-- 5. a tela no site no ar (Admin › Quem vê cada tela), só para a equipe publike.org

-- 1. ----------------------------------------------------------------------------------------------------------------
create table if not exists privado.ainda_contratando (
  conta_id uuid primary key references public.perfis (id) on delete cascade,
  chamado_em timestamptz,
  chamado_por uuid references auth.users (id) on delete set null,
  avisado_em timestamptz
);
alter table privado.ainda_contratando enable row level security;
revoke all on table privado.ainda_contratando from public, anon, authenticated;

-- 2. ----------------------------------------------------------------------------------------------------------------
-- Entra na lista (na_lista) quem publicou vaga nos últimos 75 dias e nenhuma nos últimos 14, já entrou no site ao
-- menos uma vez (a conta que a equipe criou para publicar não entra), não está suspenso e não é da equipe. Quem já foi
-- chamado ou avisado continua, para a tela mostrar quem voltou a publicar (voltou_em: a primeira vaga depois).
create or replace function privado.ainda_contratando_contas()
returns table (
  conta_id uuid,
  nome text,
  tipo text,
  whatsapp text,
  ultima_id uuid,
  ultima_titulo text,
  ultima_em timestamptz,
  vagas integer,
  no_ar integer,
  ultimo_acesso timestamptz,
  chamado_em timestamptz,
  avisado_em timestamptz,
  voltou_em timestamptz,
  na_lista boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select l.conta_id, l.nome, l.tipo, l.whatsapp, l.ultima_id, l.ultima_titulo, l.ultima_em, l.vagas, l.no_ar,
         l.ultimo_acesso, l.chamado_em, l.avisado_em, l.voltou_em, l.na_lista
    from (
      select p.id, p.nome, p.tipo,
             case when c.whatsapp ~ '^55[1-9][0-9][0-9]{8,9}$' then c.whatsapp end,
             u.id, u.titulo, u.criado_em, v.vagas, v.no_ar,
             greatest(au.last_sign_in_at,
                      (select max(r.criado_em) from privado.registros_de_acesso r where r.conta_id = p.id)),
             t.chamado_em, t.avisado_em,
             (select min(a.criado_em) from public.anuncios a
               where a.autor_id = p.id and a.tipo = 'vaga' and a.criado_em > least(t.chamado_em, t.avisado_em)),
             (v.ultima_em < now() - interval '14 days' and v.ultima_em > now() - interval '75 days'
              and au.last_sign_in_at is not null
              and (p.suspenso_ate is null or p.suspenso_ate < now())
              and coalesce(au.email, '') !~* '@publike\.org$') as na_lista,
             t.conta_id is not null as feito
        from (select a.autor_id, count(*)::integer as vagas,
                     count(*) filter (where a.status = 'ativo' and a.expira_em > now())::integer as no_ar,
                     max(a.criado_em) as ultima_em
                from public.anuncios a
               where a.tipo = 'vaga'
               group by a.autor_id) v
        join public.perfis p on p.id = v.autor_id
        join auth.users au on au.id = p.id
        left join public.contatos c on c.perfil_id = p.id
        left join privado.ainda_contratando t on t.conta_id = p.id
        cross join lateral (select a.id, a.titulo, a.criado_em from public.anuncios a
                             where a.autor_id = p.id and a.tipo = 'vaga'
                             order by a.criado_em desc limit 1) u
    ) l (conta_id, nome, tipo, whatsapp, ultima_id, ultima_titulo, ultima_em, vagas, no_ar, ultimo_acesso,
         chamado_em, avisado_em, voltou_em, na_lista, feito)
   where l.na_lista or l.feito
$$;
revoke all on function privado.ainda_contratando_contas() from public, anon, authenticated;

-- o texto do sino (o mesmo na prévia da tela)
create or replace function privado.ainda_contratando_texto(p_titulo text, p_em timestamptz)
returns text
language sql
stable
set search_path = ''
as $$
  select 'Ainda contratando? Sua última vaga no Publike foi “' || p_titulo || '”, em '
         || to_char(p_em at time zone 'America/Sao_Paulo', 'DD/MM')
         || '. Se abriu vaga nova, toque para publicar parecida: a vaga abre preenchida, é só conferir.'
$$;
revoke all on function privado.ainda_contratando_texto(text, timestamptz) from public, anon, authenticated;

-- 3. ----------------------------------------------------------------------------------------------------------------
-- o e-mail entra em "Convites do Publike" (Preferências › Avisos): quem desligou os convites não recebe
do $$
declare
  v_def text := pg_get_functiondef('privado.grupo_do_aviso(text)'::regprocedure);
  v_novo text;
begin
  if v_def like '%''ainda_contratando''%' then
    return;
  end if;
  v_novo := replace(v_def, '''completar_curriculo'') then ''convites''',
                    '''completar_curriculo'', ''ainda_contratando'') then ''convites''');
  if v_novo = v_def then
    raise exception 'privado.grupo_do_aviso mudou: não achei o grupo dos convites';
  end if;
  execute v_novo;
end
$$;

insert into public.modelos_email
  (chave, grupo, ordem, nome, descricao, variaveis, assunto, corpo, botao, assunto_padrao, corpo_padrao, botao_padrao)
select v.chave, v.grupo, v.ordem, v.nome, v.descricao, v.variaveis, v.assunto, v.corpo, v.botao,
       v.assunto, v.corpo, v.botao
  from (values
    ('ainda_contratando', 'usuarios', 62, 'Ainda contratando?',
     'Para quem publicou vaga nos últimos 75 dias e está há mais de 14 sem publicar: a última vaga e o botão do '
       || 'Publicar parecida. Sai uma vez por conta, quando a equipe toca em "Mandar" em Admin › Ainda contratando?.',
     array['nome', 'vaga', 'data', 'link'],
     'Ainda contratando?',
     E'Oi, {{nome}}.\n\nSua última vaga no Publike foi “{{vaga}}”, em {{data}}. Se abriu vaga nova, toque em '
       || E'Publicar parecida: a vaga abre preenchida, é só conferir e publicar.\n\nGrátis e sem limite de candidatos.',
     'Publicar parecida')
  ) as v(chave, grupo, ordem, nome, descricao, variaveis, assunto, corpo, botao)
on conflict (chave) do update
  set nome = excluded.nome, descricao = excluded.descricao, variaveis = excluded.variaveis,
      assunto = case when modelos_email.assunto = modelos_email.assunto_padrao then excluded.assunto
                     else modelos_email.assunto end,
      corpo = case when modelos_email.corpo = modelos_email.corpo_padrao then excluded.corpo
                   else modelos_email.corpo end,
      botao = case when modelos_email.botao = modelos_email.botao_padrao then excluded.botao
                   else modelos_email.botao end,
      assunto_padrao = excluded.assunto_padrao, corpo_padrao = excluded.corpo_padrao,
      botao_padrao = excluded.botao_padrao;

-- 4. ----------------------------------------------------------------------------------------------------------------
-- a tela: a lista (quem ainda não foi chamado primeiro, quem entrou no site há menos tempo antes), os números e a
-- prévia do sino e do e-mail. O número do WhatsApp vem só para o link; a tela não mostra.
create or replace function public.equipe_ainda_contratando()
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
    with l as (select * from privado.ainda_contratando_contas())
    select jsonb_build_object(
      'dias_sem_vaga', 14,
      'dias_desde', 75,
      'na_lista', (select count(*) from l where l.na_lista),
      'para_avisar', (select count(*) from l where l.na_lista and l.avisado_em is null),
      'chamadas', (select count(*) from l where l.chamado_em is not null),
      'avisadas', (select count(*) from l where l.avisado_em is not null),
      'voltaram', (select count(*) from l where l.voltou_em is not null),
      'sino', privado.ainda_contratando_texto('Auxiliar de cozinha', now() - interval '20 days'),
      'email', (select jsonb_build_object('assunto', m.assunto, 'corpo', m.corpo, 'botao', m.botao)
                  from public.modelos_email m where m.chave = 'ainda_contratando'),
      'contas', coalesce((select jsonb_agg(jsonb_build_object(
                                   'conta', l.conta_id, 'nome', l.nome, 'tipo', l.tipo, 'whatsapp', l.whatsapp,
                                   'ultima', jsonb_build_object('id', l.ultima_id, 'titulo', l.ultima_titulo,
                                                                'em', l.ultima_em),
                                   'vagas', l.vagas, 'no_ar', l.no_ar, 'ultimo_acesso', l.ultimo_acesso,
                                   'chamado_em', l.chamado_em, 'avisado_em', l.avisado_em,
                                   'voltou_em', l.voltou_em, 'na_lista', l.na_lista)
                                 order by (l.chamado_em is not null), l.chamado_em desc,
                                          l.ultimo_acesso desc nulls last, l.vagas desc, l.nome)
                            from l), '[]'::jsonb))
  );
end
$$;
revoke execute on function public.equipe_ainda_contratando() from public, anon;
grant execute on function public.equipe_ainda_contratando() to authenticated, service_role;

-- a equipe abriu o WhatsApp para a conta: a hora fica guardada, para ninguém chamar de novo sem querer
create or replace function public.equipe_ainda_contratando_chamei(p_conta uuid)
returns timestamptz
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_quando timestamptz;
begin
  if not (privado.eh_admin() or privado.equipe_publike()) then
    raise exception 'Só a equipe do Publike.' using errcode = '42501';
  end if;
  if not exists (select 1 from privado.ainda_contratando_contas() l where l.conta_id = p_conta) then
    raise exception 'Esta conta não está na lista. Atualize a página.' using errcode = '22023';
  end if;
  insert into privado.ainda_contratando as t (conta_id, chamado_em, chamado_por)
  values (p_conta, now(), auth.uid())
  on conflict (conta_id) do update set chamado_em = excluded.chamado_em, chamado_por = excluded.chamado_por
  returning t.chamado_em into v_quando;
  return v_quando;
end
$$;
revoke execute on function public.equipe_ainda_contratando_chamei(uuid) from public, anon;
grant execute on function public.equipe_ainda_contratando_chamei(uuid) to authenticated, service_role;

-- o "Mandar": para cada conta da lista que ainda não recebeu, o sino e o e-mail (uma vez por conta), com a última
-- vaga no Publicar parecida. Sem WhatsApp e sem celular: o 'comunicado' não vai para nenhum dos dois.
create or replace function public.equipe_ainda_contratando_avisar()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  r record;
  v_caminho text;
  v_n integer := 0;
begin
  if not (privado.eh_admin() or privado.equipe_publike()) then
    raise exception 'Só a equipe do Publike.' using errcode = '42501';
  end if;
  for r in select * from privado.ainda_contratando_contas() l where l.na_lista and l.avisado_em is null loop
    insert into privado.ainda_contratando as t (conta_id, avisado_em) values (r.conta_id, now())
    on conflict (conta_id) do update set avisado_em = excluded.avisado_em where t.avisado_em is null;
    if not found then
      continue;
    end if;
    v_caminho := '/publicar?copiar=' || r.ultima_id;
    insert into public.notificacoes (destinatario_id, tipo, texto, link)
    values (r.conta_id, 'comunicado', privado.ainda_contratando_texto(r.ultima_titulo, r.ultima_em), v_caminho);
    perform privado.enfileirar_email(r.conta_id, 'ainda_contratando', jsonb_build_object(
      'caminho', v_caminho,
      'vaga', r.ultima_titulo,
      'data', to_char(r.ultima_em at time zone 'America/Sao_Paulo', 'DD/MM')));
    v_n := v_n + 1;
  end loop;
  perform privado.registrar('ainda_contratando_avisar', 'config', null, 'Aviso "Ainda contratando?"',
                            jsonb_build_object('contas', v_n));
  return v_n;
end
$$;
revoke execute on function public.equipe_ainda_contratando_avisar() from public, anon;
grant execute on function public.equipe_ainda_contratando_avisar() to authenticated, service_role;

-- 5. ----------------------------------------------------------------------------------------------------------------
insert into privado.telas_do_admin (rota, somente_publike) values ('/admin/ainda-contratando', true)
on conflict (rota) do nothing;

select privado.migracao_aplicada('20280120120000_ainda_contratando');
