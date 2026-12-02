-- O selo de verificado com base (02/12/2026). Marcelo: "o selo só pode ser concedido se o usuário acessar com o e-mail
-- corporativo ou conferir o CPF mas remover selo é complicado"; escolheu "Pedir, sem tirar" e "Domínio próprio + Admin
-- confere"; depois "Para os novos, aceita sem verificado, se quiser verificado, preenche..." (com "Equipe aprova no
-- Admin"), "quem tem selo vai perder, isso não poderia acontecer, pelo menos neste momento" e "a empresa que ficar sem
-- responder seus candidatos perde o selo também, se for reincidente.. passa pelo admin". O CNPJ mostra que a empresa
-- existe, não quem está por trás da conta: o selo novo pede também quem cuida dela.
--
-- 1. quem tem o selo hoje (privado.selos_antigos) continua com ele; se perder ao mudar o nome, o tipo ou o CNPJ (a
--    regra de sempre), a equipe devolve como antes
-- 2. a base do selo: o CPF conferido na Receita (privado.identidades) ou o e-mail de entrada de domínio próprio (não
--    gmail, hotmail...: privado.email_empresas_pessoal), confirmado, da conta ou de alguém da equipe dela
-- 3. a mensagem da equipe pelo sistema: no sino (com o link), em Mensagens da equipe e, se pedir, por e-mail
-- 4. as vagas suspensas por falta de resposta (a regra dos 5 + 3 dias, migração 20271008120000), guardadas: a primeira
--    em 90 dias de quem tem o selo avisa que a próxima pode tirar o selo. As de antes desta migração ficam guardadas
--    (a equipe vê na ficha), mas não contam: ninguém perde o selo por uma suspensão de antes de saber da regra
-- 5. o pedido do selo: a conta com CNPJ e com a base pede (pedir_selo) e a equipe aprova (admin_verificar) ou recusa
--    com o motivo (admin_recusar_selo); meu_selo mostra tudo à conta
-- 6. admin_verificar: o selo novo só para conta com CNPJ e com a base (ou para quem já tinha o selo); tirado pela
--    equipe, a conta deixa a lista de quem já tinha; dado, a conta recebe o aviso
-- 7. o Admin: os pedidos, as contas com selo e duas vagas suspensas em 90 dias (admin_tirar_selo, com o motivo, ou
--    admin_manter_selo, até a próxima suspensão), os selos sem base (admin_avisar_selos_sem_base: o pedido do CPF ou do
--    e-mail, sem tirar o selo, no máximo um a cada 30 dias) e a ficha da conta (admin_base_do_selo)
--
-- Pode rodar de novo.

-- 1. -------------------------------------------------------------------------------------------------------------------
create table if not exists privado.selos_antigos (
  perfil_id uuid primary key references public.perfis (id) on delete cascade,
  desde timestamptz not null default now()
);
alter table privado.selos_antigos enable row level security;
revoke all on table privado.selos_antigos from public, anon, authenticated;

-- a foto de hoje, só na primeira vez (rodando de novo, quem ganhou o selo depois já ganhou com a base)
insert into privado.selos_antigos (perfil_id)
select p.id
  from public.perfis p
 where p.verificado
   and not exists (select 1 from privado.migracoes_aplicadas m where m.nome = '20271123120000_selo_com_base')
on conflict (perfil_id) do nothing;

-- 2. -------------------------------------------------------------------------------------------------------------------
-- o e-mail pessoal (o provedor grátis), também o de mais alguns provedores
create or replace function privado.email_empresas_pessoal(p_email text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select lower(split_part(btrim(coalesce(p_email, '')), '@', 2)) in (
    'gmail.com', 'googlemail.com', 'hotmail.com', 'hotmail.com.br', 'outlook.com', 'outlook.com.br', 'live.com',
    'msn.com', 'yahoo.com', 'yahoo.com.br', 'ymail.com', 'icloud.com', 'me.com', 'mac.com', 'bol.com.br', 'uol.com.br',
    'terra.com.br', 'ig.com.br', 'superig.com.br', 'oi.com.br', 'globo.com', 'globomail.com', 'r7.com',
    'zipmail.com.br', 'protonmail.com', 'proton.me', 'pm.me', 'aol.com', 'gmx.com', 'gmx.net', 'mail.com',
    'email.com', 'zoho.com', 'zohomail.com', 'yandex.com', 'tutanota.com')
$$;
revoke all on function privado.email_empresas_pessoal(text) from public;

-- os e-mails de entrada de domínio próprio, confirmados, de quem age pela conta (ela e a equipe dela)
create or replace function privado.emails_do_selo(p_perfil uuid)
returns table (usuario_id uuid, email text, dominio text)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, lower(u.email::text), lower(split_part(u.email::text, '@', 2))
    from auth.users u
   where (u.id = p_perfil
          or u.id in (select e.membro_id from public.equipe_agencia e where e.agencia_id = p_perfil))
     and u.email_confirmed_at is not null
     and u.email::text ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
     and not privado.email_empresas_pessoal(u.email::text)
     and lower(split_part(u.email::text, '@', 2)) <> 'publike.org'
$$;
revoke all on function privado.emails_do_selo(uuid) from public, anon, authenticated;

create or replace function privado.tem_base_do_selo(p_perfil uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from privado.identidades i where i.conta_id = p_perfil)
      or exists (select 1 from privado.emails_do_selo(p_perfil))
$$;
revoke all on function privado.tem_base_do_selo(uuid) from public, anon, authenticated;

-- 3. -------------------------------------------------------------------------------------------------------------------
-- sem link, o sino leva a Mensagens da equipe, com o texto inteiro (src/lib/destino-aviso.ts)
create or replace function privado.mensagem_do_selo(p_conta uuid, p_assunto text, p_texto text, p_link text,
                                                    p_email boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_nome text;
  destino text;
begin
  select p.nome into v_nome from public.perfis p where p.id = p_conta;
  if v_nome is null then
    return;
  end if;
  if coalesce(p_email, false) then
    select coalesce(nullif(btrim(u.email::text), ''), nullif(btrim(c.email), '')) into destino
      from auth.users u left join public.contatos c on c.perfil_id = u.id
     where u.id = p_conta;
    if destino is null or destino !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
       or lower(destino) like '%@publike.org' then
      destino := null;
    end if;
  end if;

  insert into privado.mensagens_equipe (conta_id, assunto, texto, por_email, enviada_por)
  values (p_conta, left(p_assunto, 80), left(p_texto, 1500), destino is not null, (select auth.uid()));
  insert into public.notificacoes (destinatario_id, tipo, texto, link)
  values (p_conta, 'mensagem_equipe', left('Equipe Publike: ' || p_assunto, 300), p_link);
  if destino is not null then
    insert into privado.fila_emails (modelo, para, usuario_id, dados)
    values ('mensagem_equipe', lower(destino), p_conta,
            jsonb_build_object('nome', coalesce(privado.nome_para_email(p_conta), v_nome, ''),
                               'assunto', left(p_assunto, 80), 'mensagem', left(p_texto, 1500),
                               'caminho', coalesce(p_link, '/painel/mensagens-da-equipe')));
  end if;
end
$$;
revoke all on function privado.mensagem_do_selo(uuid, text, text, text, boolean) from public, anon, authenticated;

-- 4. -------------------------------------------------------------------------------------------------------------------
create table if not exists privado.demoras_suspensas (
  id bigint generated always as identity primary key,
  anuncio_id uuid not null references public.anuncios (id) on delete cascade,
  conta_id uuid not null references public.perfis (id) on delete cascade,
  suspensa_em timestamptz not null,
  esperando integer,
  -- de antes desta migração: fica na ficha, não conta para o selo
  antes_da_regra boolean not null default false,
  unique (anuncio_id, suspensa_em)
);
alter table privado.demoras_suspensas add column if not exists antes_da_regra boolean not null default false;
create index if not exists demoras_suspensas_conta on privado.demoras_suspensas (conta_id, suspensa_em desc);
alter table privado.demoras_suspensas enable row level security;
revoke all on table privado.demoras_suspensas from public, anon, authenticated;

-- o que já houve (a regra está no ar desde 26/11/2026), só na primeira vez e marcado como de antes da regra: a suspensão
-- de agora de cada vaga e os avisos de suspensão que ainda estão no sino
insert into privado.demoras_suspensas (anuncio_id, conta_id, suspensa_em, esperando, antes_da_regra)
select d.anuncio_id, a.autor_id, d.suspensa_em, d.esperando, true
  from privado.vagas_demora d
  join public.anuncios a on a.id = d.anuncio_id
 where d.suspensa_em is not null
   and not exists (select 1 from privado.migracoes_aplicadas m where m.nome = '20271123120000_selo_com_base')
on conflict (anuncio_id, suspensa_em) do nothing;
insert into privado.demoras_suspensas (anuncio_id, conta_id, suspensa_em, antes_da_regra)
select distinct on (n.anuncio_id, date_trunc('hour', n.criado_em)) n.anuncio_id, a.autor_id, n.criado_em, true
  from public.notificacoes n
  join public.anuncios a on a.id = n.anuncio_id
 where n.tipo = 'demora_suspensa'
   and not exists (select 1 from privado.migracoes_aplicadas m where m.nome = '20271123120000_selo_com_base')
   and not exists (select 1 from privado.demoras_suspensas x
                    where x.anuncio_id = n.anuncio_id
                      and x.suspensa_em between n.criado_em - interval '1 hour' and n.criado_em + interval '1 hour')
 order by n.anuncio_id, date_trunc('hour', n.criado_em), n.criado_em
on conflict (anuncio_id, suspensa_em) do nothing;

create or replace function privado.guardar_demora_suspensa()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_conta uuid;
  v_titulo text;
  v_antes integer;
  v_nova bigint;
begin
  select a.autor_id, a.titulo into v_conta, v_titulo from public.anuncios a where a.id = new.anuncio_id;
  if v_conta is null then
    return null;
  end if;
  select count(*) into v_antes
    from privado.demoras_suspensas d
   where d.conta_id = v_conta
     and not d.antes_da_regra
     and d.suspensa_em > new.suspensa_em - interval '90 days'
     and d.suspensa_em < new.suspensa_em;
  insert into privado.demoras_suspensas (anuncio_id, conta_id, suspensa_em, esperando)
  values (new.anuncio_id, v_conta, new.suspensa_em, new.esperando)
  on conflict (anuncio_id, suspensa_em) do nothing
  returning id into v_nova;
  -- a primeira em 90 dias de quem tem o selo: o aviso de que a próxima pode tirar o selo (a segunda vai para o Admin)
  if v_nova is not null and v_antes = 0
     and exists (select 1 from public.perfis p where p.id = v_conta and p.verificado) then
    perform privado.mensagem_do_selo(
      v_conta, 'O selo de verificado e os candidatos sem resposta',
      'A vaga “' || left(v_titulo, 80) || '” foi suspensa porque havia candidatos esperando a sua resposta. Sua conta '
        || 'tem o selo de verificado: se outra vaga (ou esta de novo) for suspensa por falta de resposta nos próximos '
        || '90 dias, a equipe do Publike pode tirar o selo.' || E'\n\n'
        || 'A vaga volta ao ar quando você responder quem está esperando.',
      '/painel/caixa?aba=responder&vaga=' || new.anuncio_id, false);
  end if;
  return null;
exception
  when others then
    -- nunca trava o robô da resposta no prazo
    raise warning 'Publike: não deu para guardar a vaga suspensa %: %', new.anuncio_id, sqlerrm;
    return null;
end
$$;
revoke all on function privado.guardar_demora_suspensa() from public, anon, authenticated;

drop trigger if exists vagas_demora_suspensa on privado.vagas_demora;
create trigger vagas_demora_suspensa
  after insert or update of suspensa_em on privado.vagas_demora
  for each row
  when (new.suspensa_em is not null)
  execute function privado.guardar_demora_suspensa();

-- quem a equipe decidiu manter com o selo, mesmo com as duas suspensões (sai da lista até a próxima)
create table if not exists privado.selos_mantidos (
  perfil_id uuid primary key references public.perfis (id) on delete cascade,
  mantido_em timestamptz not null default now(),
  mantido_por uuid references auth.users (id) on delete set null
);
alter table privado.selos_mantidos enable row level security;
revoke all on table privado.selos_mantidos from public, anon, authenticated;

-- o pedido do CPF ou do e-mail a quem tem o selo sem a base
create table if not exists privado.avisos_do_selo (
  perfil_id uuid primary key references public.perfis (id) on delete cascade,
  avisado_em timestamptz not null default now(),
  vezes integer not null default 1
);
alter table privado.avisos_do_selo enable row level security;
revoke all on table privado.avisos_do_selo from public, anon, authenticated;

-- 5. -------------------------------------------------------------------------------------------------------------------
create table if not exists privado.pedidos_de_selo (
  perfil_id uuid primary key references public.perfis (id) on delete cascade,
  pedido_por uuid references auth.users (id) on delete set null,
  pedido_em timestamptz not null default now(),
  estado text not null default 'pendente' check (estado in ('pendente', 'aprovado', 'recusado')),
  decidido_em timestamptz,
  decidido_por uuid references auth.users (id) on delete set null,
  motivo text check (motivo is null or char_length(motivo) <= 300)
);
create index if not exists pedidos_de_selo_pendentes on privado.pedidos_de_selo (pedido_em) where estado = 'pendente';
alter table privado.pedidos_de_selo enable row level security;
revoke all on table privado.pedidos_de_selo from public, anon, authenticated;

-- a conta (quem age por ela): o selo, a base, o pedido e as vagas suspensas por falta de resposta nos últimos 90 dias
create or replace function public.meu_selo()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
           'verificado', p.verificado,
           'tipo', p.tipo,
           'tem_cnpj', p.cnpj is not null,
           'cpf', exists (select 1 from privado.identidades i where i.conta_id = p.id),
           -- só o domínio (o e-mail pode ser de outra pessoa da equipe)
           'dominio', (select e.dominio from privado.emails_do_selo(p.id) e
                        order by (e.usuario_id = (select auth.uid())) desc, e.dominio
                        limit 1),
           'antigo', exists (select 1 from privado.selos_antigos a where a.perfil_id = p.id),
           'pedido', (select jsonb_build_object('estado', s.estado, 'pedido_em', s.pedido_em,
                                                'decidido_em', s.decidido_em, 'motivo', s.motivo)
                        from privado.pedidos_de_selo s where s.perfil_id = p.id),
           'suspensas', coalesce((select jsonb_agg(jsonb_build_object('titulo', a.titulo, 'quando', d.suspensa_em)
                                                   order by d.suspensa_em desc)
                                    from privado.demoras_suspensas d
                                    join public.anuncios a on a.id = d.anuncio_id
                                   where d.conta_id = p.id and not d.antes_da_regra
                                     and d.suspensa_em > now() - interval '90 days'),
                                 '[]'::jsonb),
           'pode_pedir', coalesce((select public.papel_na_conta()) in ('dono', 'admin'), false))
    from public.perfis p
   where p.id = (select public.conta_atual())
$$;
revoke execute on function public.meu_selo() from public, anon;
grant execute on function public.meu_selo() to authenticated, service_role;

create or replace function public.pedir_selo()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v public.perfis;
begin
  if (select auth.uid()) is null then
    raise exception 'Entre na sua conta para pedir o selo.' using errcode = '42501';
  end if;
  if coalesce((select public.papel_na_conta()), '') not in ('dono', 'admin') then
    return jsonb_build_object('ok', false, 'erro', 'Só quem administra a conta pede o selo.');
  end if;
  select * into v from public.perfis p where p.id = (select public.conta_atual());
  if v.id is null then
    return jsonb_build_object('ok', false, 'erro', 'Complete o perfil antes de pedir o selo.');
  end if;
  if v.verificado then
    return jsonb_build_object('ok', false, 'erro', 'Sua conta já tem o selo de verificado.');
  end if;
  if v.suspenso_ate is not null and v.suspenso_ate > now() then
    return jsonb_build_object('ok', false, 'erro', 'A conta está suspensa.');
  end if;
  if v.tipo = 'pessoa' or v.cnpj is null then
    return jsonb_build_object('ok', false,
                              'erro', 'O selo é para conta com CNPJ: ponha o CNPJ da empresa no perfil antes de pedir.');
  end if;
  if not privado.tem_base_do_selo(v.id) then
    return jsonb_build_object('ok', false,
                              'erro', 'Para pedir o selo, confirme o seu CPF ou entre com o e-mail da empresa.');
  end if;
  if exists (select 1 from privado.pedidos_de_selo s where s.perfil_id = v.id and s.estado = 'pendente') then
    return jsonb_build_object('ok', true, 'mensagem', 'O pedido já está com a equipe do Publike.');
  end if;
  insert into privado.pedidos_de_selo (perfil_id, pedido_por, pedido_em, estado)
  values (v.id, (select auth.uid()), now(), 'pendente')
  on conflict (perfil_id) do update
    set pedido_por = excluded.pedido_por, pedido_em = now(), estado = 'pendente', decidido_em = null,
        decidido_por = null, motivo = null;
  return jsonb_build_object('ok', true, 'mensagem', 'Pedido enviado. A equipe do Publike confere e avisa no sino.');
end
$$;
revoke execute on function public.pedir_selo() from public, anon;
grant execute on function public.pedir_selo() to authenticated, service_role;

create or replace function public.admin_recusar_selo(p_usuario uuid, p_motivo text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_motivo text := btrim(regexp_replace(coalesce(p_motivo, ''), '\s+', ' ', 'g'));
begin
  perform privado.exigir_admin();
  if char_length(v_motivo) < 5 or char_length(v_motivo) > 300 then
    raise exception 'Escreva o motivo, de 5 a 300 letras: a conta recebe.' using errcode = '22023', hint = 'motivo';
  end if;
  update privado.pedidos_de_selo s
     set estado = 'recusado', decidido_em = now(), decidido_por = (select auth.uid()), motivo = v_motivo
   where s.perfil_id = p_usuario and s.estado = 'pendente';
  if not found then
    raise exception 'Esta conta não tem pedido de selo esperando.' using errcode = 'P0001';
  end if;
  perform privado.mensagem_do_selo(
    p_usuario, 'O pedido do selo de verificado',
    'A equipe do Publike não liberou o selo de verificado agora. Motivo: ' || v_motivo || E'\n\n'
      || 'Dá para pedir de novo em Perfil › Conta › Selo de verificado.',
    '/perfil#selo', true);
  perform privado.registrar('recusar_selo', 'usuario', p_usuario::text,
                            (select p.nome from public.perfis p where p.id = p_usuario),
                            jsonb_build_object('motivo', v_motivo));
end
$$;

-- 6. -------------------------------------------------------------------------------------------------------------------
create or replace function public.admin_verificar(p_usuario uuid, p_verificado boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.perfis;
  v_dar boolean := coalesce(p_verificado, false);
  v_antigo boolean;
  v_base boolean;
begin
  perform privado.exigir_admin();
  select * into v from public.perfis p where p.id = p_usuario;
  if v.id is null then
    raise exception 'Essa conta ainda não tem perfil.' using errcode = 'P0001';
  end if;
  v_antigo := exists (select 1 from privado.selos_antigos a where a.perfil_id = p_usuario);
  v_base := privado.tem_base_do_selo(p_usuario);
  -- o selo novo: conta com CNPJ que mostrou quem cuida dela (quem já tinha o selo volta como antes)
  if v_dar and not v.verificado and not v_antigo then
    if v.cnpj is null then
      raise exception 'O selo é só para conta com CNPJ.' using errcode = 'P0001', hint = 'sem_cnpj';
    end if;
    if not v_base then
      raise exception 'Sem base para o selo: a conta precisa confirmar o CPF ou entrar com o e-mail da empresa.'
        using errcode = 'P0001', hint = 'sem_base';
    end if;
  end if;

  perform set_config('publike.sistema', 'on', true);
  update public.perfis set verificado = v_dar where id = p_usuario;
  perform set_config('publike.sistema', '', true);

  if v_dar and not v.verificado then
    update privado.pedidos_de_selo s
       set estado = 'aprovado', decidido_em = now(), decidido_por = (select auth.uid()), motivo = null
     where s.perfil_id = p_usuario and s.estado = 'pendente';
    perform privado.mensagem_do_selo(
      p_usuario,
      case when v_base then 'Sua conta ganhou o selo de verificado' else 'O selo de verificado voltou para a sua conta' end,
      case when v_base
           then 'A equipe do Publike conferiu o CNPJ e quem cuida da conta, e liberou o selo de verificado.'
           else 'A equipe do Publike devolveu o selo de verificado da sua conta.'
      end
        || ' Ele aparece ao lado do nome da conta, no perfil e nas vagas.' || E'\n\n'
        || 'Para manter o selo, responda quem se candidata: a conta que deixa candidatos sem resposta mais de uma vez '
        || 'pode perder o selo.',
      '/perfil#selo', true);
  elsif not v_dar and v.verificado then
    -- tirado pela equipe: para ter o selo de volta, a conta segue as regras novas
    delete from privado.selos_antigos a where a.perfil_id = p_usuario;
    delete from privado.selos_mantidos m where m.perfil_id = p_usuario;
  end if;
  perform privado.registrar(case when v_dar then 'verificar' else 'tirar_verificado' end,
                            'usuario', p_usuario::text, v.nome, '{}'::jsonb);
end
$$;

-- 7. -------------------------------------------------------------------------------------------------------------------
create or replace function public.admin_tirar_selo(p_usuario uuid, p_motivo text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_motivo text := btrim(regexp_replace(coalesce(p_motivo, ''), '\s+', ' ', 'g'));
  v public.perfis;
begin
  perform privado.exigir_admin();
  if char_length(v_motivo) < 5 or char_length(v_motivo) > 300 then
    raise exception 'Escreva o motivo, de 5 a 300 letras: a conta recebe.' using errcode = '22023', hint = 'motivo';
  end if;
  select * into v from public.perfis p where p.id = p_usuario;
  if v.id is null or not v.verificado then
    raise exception 'Esta conta não tem o selo.' using errcode = 'P0001';
  end if;
  perform set_config('publike.sistema', 'on', true);
  update public.perfis set verificado = false where id = p_usuario;
  perform set_config('publike.sistema', '', true);
  delete from privado.selos_antigos a where a.perfil_id = p_usuario;
  delete from privado.selos_mantidos m where m.perfil_id = p_usuario;
  perform privado.mensagem_do_selo(
    p_usuario, 'Sua conta perdeu o selo de verificado',
    'A equipe do Publike tirou o selo de verificado da sua conta. Motivo: ' || v_motivo || E'\n\n'
      || 'Suas vagas continuam no ar. Para pedir o selo de novo, vá em Perfil › Conta › Selo de verificado.',
    null, true);
  perform privado.registrar('tirar_verificado', 'usuario', p_usuario::text, v.nome,
                            jsonb_build_object('motivo', v_motivo));
end
$$;

create or replace function public.admin_manter_selo(p_usuario uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_nome text;
begin
  perform privado.exigir_admin();
  select p.nome into v_nome from public.perfis p where p.id = p_usuario and p.verificado;
  if v_nome is null then
    raise exception 'Esta conta não tem o selo.' using errcode = 'P0001';
  end if;
  insert into privado.selos_mantidos (perfil_id, mantido_em, mantido_por)
  values (p_usuario, now(), (select auth.uid()))
  on conflict (perfil_id) do update set mantido_em = now(), mantido_por = excluded.mantido_por;
  perform privado.registrar('manter_selo', 'usuario', p_usuario::text, v_nome, '{}'::jsonb);
end
$$;

-- a página Selos do Admin: os pedidos, as contas com selo e duas vagas suspensas em 90 dias depois da regra (sem a
-- decisão de manter depois da última) e os selos sem base de quem contrata
create or replace function public.admin_selos()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  return jsonb_build_object(
    'pedidos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', p.id, 'nome', p.nome, 'tipo', p.tipo, 'cnpj', p.cnpj, 'cidade', p.cidade,
               'pedido_em', s.pedido_em,
               'cpf', (select jsonb_build_object('nome', i.nome, 'final', i.cpf_final)
                         from privado.identidades i where i.conta_id = p.id),
               'emails', (select coalesce(jsonb_agg(e.email order by e.email), '[]'::jsonb)
                            from privado.emails_do_selo(p.id) e),
               'suspensas', (select count(*) from privado.demoras_suspensas d
                              where d.conta_id = p.id and d.suspensa_em > now() - interval '90 days'))
             order by s.pedido_em)
        from privado.pedidos_de_selo s
        join public.perfis p on p.id = s.perfil_id
       where s.estado = 'pendente' and not p.verificado), '[]'::jsonb),
    'reincidentes', coalesce((
      select jsonb_agg(r.linha order by r.ultima desc)
        from (select jsonb_build_object(
                       'id', p.id, 'nome', p.nome, 'tipo', p.tipo, 'mantido_em', m.mantido_em,
                       'vagas', (select jsonb_agg(jsonb_build_object('id', d.anuncio_id, 'titulo', a.titulo,
                                                                     'quando', d.suspensa_em,
                                                                     'esperando', d.esperando)
                                                  order by d.suspensa_em desc)
                                   from privado.demoras_suspensas d
                                   join public.anuncios a on a.id = d.anuncio_id
                                  where d.conta_id = p.id and not d.antes_da_regra
                                    and d.suspensa_em > now() - interval '90 days')) as linha,
                     (select max(d.suspensa_em) from privado.demoras_suspensas d
                       where d.conta_id = p.id and not d.antes_da_regra) as ultima
                from public.perfis p
                left join privado.selos_mantidos m on m.perfil_id = p.id
               where p.verificado
                 and (select count(*) from privado.demoras_suspensas d
                       where d.conta_id = p.id and not d.antes_da_regra
                         and d.suspensa_em > now() - interval '90 days') >= 2
                 and (m.mantido_em is null
                      or exists (select 1 from privado.demoras_suspensas d
                                  where d.conta_id = p.id and not d.antes_da_regra
                                    and d.suspensa_em > m.mantido_em))) r), '[]'::jsonb),
    'sem_base', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'tipo', p.tipo, 'cnpj', p.cnpj,
                                          'avisado_em', a.avisado_em, 'vezes', a.vezes)
             order by a.avisado_em nulls first, p.nome)
        from public.perfis p
        left join privado.avisos_do_selo a on a.perfil_id = p.id
       where p.verificado and p.tipo <> 'pessoa' and not privado.tem_base_do_selo(p.id)), '[]'::jsonb),
    -- pessoa física com o selo (de antes da regra "selo só com CNPJ"): continua com ele, fora do pedido
    'pessoas', (select count(*) from public.perfis p where p.verificado and p.tipo = 'pessoa'),
    'com_base', (select count(*) from public.perfis p where p.verificado and privado.tem_base_do_selo(p.id)),
    -- quem tinha o selo e já mostrou quem cuida da conta
    'antigos_com_base', (select count(*) from privado.selos_antigos s
                          join public.perfis p on p.id = s.perfil_id
                         where p.verificado and p.tipo <> 'pessoa' and privado.tem_base_do_selo(p.id)),
    'antigos', (select count(*) from privado.selos_antigos s join public.perfis p on p.id = s.perfil_id
                 where p.verificado and p.tipo <> 'pessoa'));
end
$$;

-- o pedido a quem tem o selo sem a base: o selo continua, no máximo um aviso a cada 30 dias
create or replace function public.admin_avisar_selos_sem_base()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  r record;
  n integer := 0;
begin
  perform privado.exigir_admin();
  for r in
    select p.id
      from public.perfis p
     where p.verificado
       and p.tipo <> 'pessoa'
       and not privado.tem_base_do_selo(p.id)
       and (p.suspenso_ate is null or p.suspenso_ate < now())
       and not exists (select 1 from privado.avisos_do_selo a
                        where a.perfil_id = p.id and a.avisado_em > now() - interval '30 days')
  loop
    perform privado.mensagem_do_selo(
      r.id, 'Selo de verificado: mostre quem cuida da conta',
      'O selo de verificado agora mostra também quem cuida da conta, e não só o CNPJ: o CNPJ mostra que a empresa '
        || 'existe, mas não quem está por trás da conta. Sua conta continua com o selo.' || E'\n\n'
        || 'Para deixar o selo completo, confirme o CPF de quem cuida da conta (leva 1 minuto e o número nunca '
        || 'aparece) ou entre com o e-mail da empresa, em Perfil › Conta › Selo de verificado.',
      '/perfil#selo', true);
    insert into privado.avisos_do_selo (perfil_id) values (r.id)
    on conflict (perfil_id) do update set avisado_em = now(), vezes = privado.avisos_do_selo.vezes + 1;
    n := n + 1;
  end loop;
  if n > 0 then
    perform privado.registrar('avisar_selos', 'config', null, 'Selo de verificado', jsonb_build_object('avisadas', n));
  end if;
  return jsonb_build_object('ok', true, 'avisadas', n);
end
$$;

-- a ficha da conta no Admin: a base do selo, o pedido, as vagas suspensas e o último aviso
create or replace function public.admin_base_do_selo(p_usuario uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  return jsonb_build_object(
    'cpf', (select jsonb_build_object('nome', i.nome, 'final', i.cpf_final, 'conferido_em', i.conferido_em)
              from privado.identidades i where i.conta_id = p_usuario),
    'emails', (select coalesce(jsonb_agg(jsonb_build_object('email', e.email, 'da_conta', e.usuario_id = p_usuario)
                                         order by e.email), '[]'::jsonb)
                 from privado.emails_do_selo(p_usuario) e),
    'antigo', exists (select 1 from privado.selos_antigos a where a.perfil_id = p_usuario),
    'pedido', (select jsonb_build_object('estado', s.estado, 'pedido_em', s.pedido_em, 'decidido_em', s.decidido_em,
                                         'motivo', s.motivo)
                 from privado.pedidos_de_selo s where s.perfil_id = p_usuario),
    'suspensas', (select coalesce(jsonb_agg(jsonb_build_object('titulo', a.titulo, 'quando', d.suspensa_em,
                                                               'antes_da_regra', d.antes_da_regra)
                                            order by d.suspensa_em desc), '[]'::jsonb)
                    from privado.demoras_suspensas d
                    join public.anuncios a on a.id = d.anuncio_id
                   where d.conta_id = p_usuario and d.suspensa_em > now() - interval '90 days'),
    'avisado_em', (select a.avisado_em from privado.avisos_do_selo a where a.perfil_id = p_usuario),
    'mantido_em', (select m.mantido_em from privado.selos_mantidos m where m.perfil_id = p_usuario));
end
$$;

-- Funções do admin: só com a chave secreta (papel service_role).
revoke execute on function
  public.admin_verificar(uuid, boolean),
  public.admin_recusar_selo(uuid, text),
  public.admin_tirar_selo(uuid, text),
  public.admin_manter_selo(uuid),
  public.admin_selos(),
  public.admin_avisar_selos_sem_base(),
  public.admin_base_do_selo(uuid)
from public, anon, authenticated;
grant execute on function
  public.admin_verificar(uuid, boolean),
  public.admin_recusar_selo(uuid, text),
  public.admin_tirar_selo(uuid, text),
  public.admin_manter_selo(uuid),
  public.admin_selos(),
  public.admin_avisar_selos_sem_base(),
  public.admin_base_do_selo(uuid)
to service_role;

select privado.migracao_aplicada('20271123120000_selo_com_base');
