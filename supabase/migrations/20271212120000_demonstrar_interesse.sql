-- Demonstrar interesse: quem não tem currículo numa vaga que pede currículo (04/12/2026; o plano em
-- claude/plano-tenho-interesse.md). Marcelo: "preciso garantir que o candidato tenha ciência que a vaga exige o
-- currículo e a empresa pode não manifestar interesse [...] a empresa decide se contacta ou não a pessoa". Escolhas
-- dele: o nome "Demonstrar interesse"; "Chamar" abre o contato mesmo sem currículo; dos aceitos parados em vagas no
-- ar, os que a empresa aceitou viram conversa e os que entraram sozinhos pelo contato direto viram interesse.
-- Pode rodar de novo.
--
-- O que muda:
--   - a candidatura sem currículo numa vaga que pede currículo é um interesse (curtidas.interesse_em; o status continua
--     "pendente"): não conta como alguém esperando a empresa, nem no prazo do retorno ("Responde devagar"), nem na
--     reputação, nem nos lembretes para a empresa; o contato direto não libera o contato sem o currículo;
--   - o currículo chegou: o interesse vira candidatura (no contato direto, o contato abre), e os 5 dias do retorno
--     contam desse momento (curtidas.vale_desde);
--   - aceitar (responder_curtida 'match') sempre abre o contato: acaba o "aceito, esperando o currículo";
--   - quem aceitou o convite da empresa (candidato de fora) não vira interesse: a empresa chamou.

-- 0. As marcas da candidatura -----------------------------------------------------------------------------------------

alter table public.curtidas add column if not exists interesse_em timestamptz;
alter table public.curtidas add column if not exists vale_desde timestamptz;
comment on column public.curtidas.interesse_em is
  'Interesse sem currículo numa vaga que pede currículo (o status continua pendente): ainda não é candidatura. '
  'Sai quando o currículo chega ou quando a empresa chama.';
comment on column public.curtidas.vale_desde is
  'Desde quando a candidatura vale para o prazo do retorno (o interesse que virou candidatura ou que a empresa '
  'chamou); null: desde a curtida.';
create index if not exists curtidas_interesse_idx on public.curtidas (anuncio_id) where interesse_em is not null;

-- 1. A marca na hora da curtida (e quando ela volta a ficar pendente); o match tira a marca --------------------------

create or replace function privado.curtida_sem_curriculo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- chamou (a empresa, o currículo que chegou, qualquer caminho): é conversa, e o prazo do retorno conta daqui
  if new.status = 'match' then
    if new.interesse_em is not null then
      new.interesse_em := null;
      new.vale_desde := coalesce(new.vale_desde, now());
    end if;
    return new;
  end if;
  if new.status <> 'pendente' or new.aceita_em is not null or new.interesse_em is not null then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status = 'pendente' then
    return new;
  end if;
  if exists (select 1 from public.anuncios a where a.id = new.anuncio_id and a.tipo = 'vaga' and a.pede_curriculo)
     and not exists (select 1 from public.curriculos cv where cv.perfil_id = new.perfil_id)
     -- quem aceitou o convite da empresa: a empresa chamou, não é interesse
     and not exists (select 1 from public.convites_candidato k
                      where k.anuncio_id = new.anuncio_id and k.perfil_id = new.perfil_id and k.aceito_em is not null)
  then
    new.interesse_em := now();
  end if;
  return new;
end
$$;

drop trigger if exists curtidas_zz_interesse on public.curtidas;
create trigger curtidas_zz_interesse
  before insert or update of status on public.curtidas
  for each row execute function privado.curtida_sem_curriculo();

-- 2. O aviso à empresa: "demonstrou interesse, sem currículo" ---------------------------------------------------------

create or replace function public.notificar_curtida()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  dono uuid;
  v_titulo text;
  v_tipo text;
  v_direto boolean;
  quem text;
  v_convite boolean;
begin
  -- quem entra na reserva da vaga sempre aberta não avisa um por um: a empresa vê a fila e chama quando precisa
  if new.status = 'reserva' then
    return null;
  end if;
  select a.autor_id, a.titulo, a.tipo, a.contato_direto and a.status = 'ativo'
    into dono, v_titulo, v_tipo, v_direto
    from public.anuncios a where a.id = new.anuncio_id;
  select p.nome into quem from public.perfis p where p.id = new.perfil_id;
  v_convite := exists (
    select 1 from public.convites_candidato k
     where k.anuncio_id = new.anuncio_id and k.perfil_id = new.perfil_id and k.aceito_em is not null);
  -- curtir, descurtir e curtir de novo não enche o sino de avisos
  if not exists (
    select 1 from public.notificacoes n
     where n.destinatario_id = dono and n.anuncio_id = new.anuncio_id and n.ator_id = new.perfil_id
       and n.tipo = 'curtida' and n.criado_em > now() - interval '24 hours'
  ) then
    insert into public.notificacoes (destinatario_id, tipo, anuncio_id, ator_id, texto)
    values (dono, 'curtida', new.anuncio_id, new.perfil_id,
            left(case when v_convite
                      then coalesce(quem, 'Alguém') || ' aceitou seu convite para “' || v_titulo || '”.'
                           || case when exists (select 1 from public.curriculos cv where cv.perfil_id = new.perfil_id)
                                   then ' Deu match: o contato de vocês está liberado.'
                                   else ' Falta conferir o currículo: avisamos quando chegar.' end
                      when v_tipo = 'servico'
                      then coalesce(quem, 'Alguém') || ' quer contratar você: “' || v_titulo || '”.'
                      -- sem currículo numa vaga que pede: não é candidatura, e a empresa não precisa responder
                      when new.interesse_em is not null
                      then coalesce(quem, 'Alguém') || ' demonstrou interesse em “' || v_titulo
                           || '”, sem currículo. Chame se quiser conversar.'
                      else coalesce(quem, 'Alguém') || ' curtiu “' || v_titulo || '”.'
                 end
                 || case when v_direto and not v_convite and new.interesse_em is null
                         then ' O contato de vocês já está liberado (contato direto).' else '' end, 300));
  end if;
  return null;
end
$$;

-- 3. O contato direto não libera o contato sem o currículo ------------------------------------------------------------

create or replace function privado.curtida_com_contato_direto()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.anuncios;
begin
  if new.status <> 'pendente' or new.aceita_em is not null then
    return null;
  end if;
  if tg_op = 'UPDATE' and old.status is distinct from 'desfeito' then
    return null;
  end if;
  -- o interesse sem currículo: a empresa decide se chama; com o currículo, o contato abre (curriculo_libera_aceites)
  if new.interesse_em is not null then
    return null;
  end if;
  select * into a from public.anuncios where id = new.anuncio_id;
  if a.id is null or not a.contato_direto or a.status <> 'ativo' then
    return null;
  end if;
  if exists (select 1 from public.perfis p where p.id = a.autor_id and p.suspenso_ate > now())
     or privado.ha_bloqueio(a.autor_id, new.perfil_id) then
    return null;
  end if;
  -- a curtida sem currículo que não ganhou a marca (o convite aceito): espera o currículo, como antes
  if a.tipo = 'vaga' and a.pede_curriculo
     and not exists (select 1 from public.curriculos cv where cv.perfil_id = new.perfil_id) then
    return null;
  end if;

  update public.curtidas set status = 'match', respondida_em = now()
   where anuncio_id = new.anuncio_id and perfil_id = new.perfil_id;
  return null;
end
$$;

-- 4. Responder: aceitar sempre abre o contato -------------------------------------------------------------------------

create or replace function public.responder_curtida(p_anuncio uuid, p_perfil uuid, p_decisao text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  atual text;
  situacao text;
  nome text;
begin
  perform privado.exigir_conta_ativa();
  if p_decisao not in ('match', 'dispensada', 'pendente') then
    raise exception 'Resposta inválida.' using errcode = '22023';
  end if;
  if exists (select 1 from public.perfis p where p.id = p_perfil and p.suspenso_ate > now()) then
    raise exception 'Essa pessoa está com a conta suspensa.' using errcode = 'P0001';
  end if;
  select c.status, a.status
    into atual, situacao
    from public.curtidas c
    join public.anuncios a on a.id = c.anuncio_id
   where c.anuncio_id = p_anuncio
     and c.perfil_id = p_perfil
     and a.autor_id = (select public.conta_atual())
     for update of c;
  if not found then
    raise exception 'Curtida não encontrada.' using errcode = 'P0002';
  end if;
  if situacao in ('em_analise', 'removido') then
    raise exception 'Este anúncio está com a moderação. Responda depois que ele for liberado.'
      using errcode = 'P0001', hint = 'com_moderacao';
  end if;
  if atual = 'match' then
    raise exception 'Este match já aconteceu. Para desistir, use “Desfazer match”.' using errcode = 'P0001', hint = 'match_feito';
  end if;
  if p_decisao = 'match' and privado.bloqueado_com(p_perfil) then
    select split_part(p.nome, ' ', 1) into nome from public.perfis p where p.id = p_perfil;
    raise exception '% preferiu não negociar de novo com você.', coalesce(nome, 'Essa pessoa')
      using errcode = 'P0001', hint = 'bloqueado';
  end if;
  if atual = 'desfeito' and p_decisao <> 'match' then
    raise exception 'Este match foi desfeito. Dá para dar match de novo ou deixar como está.'
      using errcode = 'P0001', hint = 'match_desfeito';
  end if;

  -- (até 04/12/2026, aceitar quem não tinha currículo numa vaga que pede guardava o aceite e esperava o currículo;
  -- quase ninguém mandava. Agora a empresa decide: aceitar é chamar, e o contato abre na hora. O gatilho
  -- curtidas_zz_interesse tira a marca do interesse e começa o prazo do retorno.)

  -- o motivo, se a conta pede (migração 20270315120000); voltar ou aceitar limpa o motivo
  if p_decisao = 'dispensada' then
    perform privado.conferir_motivo_saida(p_anuncio, p_perfil);
  end if;
  update public.curtidas
     set status = p_decisao,
         aceita_em = null,
         motivo_saida = case when p_decisao = 'dispensada' then motivo_saida end,
         respondida_em = case when p_decisao = 'pendente' then null else now() end,
         desfeito_por = null, desfeito_motivo = null, desfeito_em = null, desfeito_futuro = null
   where anuncio_id = p_anuncio and perfil_id = p_perfil;
  -- quem dá match de novo desfaz o próprio bloqueio
  if p_decisao = 'match' then
    delete from public.bloqueios b where b.perfil_id = (select public.conta_atual()) and b.bloqueado_id = p_perfil;
  end if;
  return p_decisao;
end
$$;

revoke execute on function public.responder_curtida(uuid, uuid, text) from public, anon;
grant execute on function public.responder_curtida(uuid, uuid, text) to authenticated;

-- 5. O currículo chegou: o aceite de antes dá match, e o interesse vira candidatura -----------------------------------

create or replace function privado.curriculo_libera_aceites()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_nome text;
begin
  select p.nome into v_nome from public.perfis p where p.id = new.perfil_id;
  -- o aceite que esperava o currículo (o convite da empresa e os de antes de 04/12/2026): dá match
  for r in
    update public.curtidas c
       set status = 'match',
           respondida_em = now(),
           aceita_em = null
      from public.anuncios a
     where a.id = c.anuncio_id
       and c.perfil_id = new.perfil_id
       and c.status = 'pendente'
       and c.aceita_em is not null
       and a.status not in ('em_analise', 'removido')
       and not exists (select 1 from public.perfis dono where dono.id = a.autor_id and dono.suspenso_ate > now())
       and not exists (
         select 1 from public.bloqueios b
          where (b.perfil_id = a.autor_id and b.bloqueado_id = new.perfil_id)
             or (b.perfil_id = new.perfil_id and b.bloqueado_id = a.autor_id))
    returning c.anuncio_id, a.autor_id, a.titulo
  loop
    insert into public.notificacoes (destinatario_id, tipo, anuncio_id, ator_id, texto)
    values (r.autor_id, 'curriculo_recebido', r.anuncio_id, new.perfil_id,
            left(coalesce(v_nome, 'A pessoa') || ' mandou o currículo para “' || r.titulo
                 || '”. Deu match: o contato de vocês está liberado.', 300));
  end loop;

  -- o interesse vira candidatura: os 5 dias do retorno contam de agora
  for r in
    update public.curtidas c
       set interesse_em = null,
           vale_desde = now()
      from public.anuncios a
     where a.id = c.anuncio_id
       and c.perfil_id = new.perfil_id
       and c.status = 'pendente'
       and c.interesse_em is not null
    returning c.anuncio_id, a.autor_id, a.titulo,
              a.contato_direto and a.status = 'ativo'
                and not exists (select 1 from public.perfis dono
                                 where dono.id = a.autor_id and dono.suspenso_ate > now())
                and not privado.ha_bloqueio(a.autor_id, new.perfil_id) as direto
  loop
    if r.direto then
      -- o contato direto: com o currículo, o contato abre (o "Deu match!" sai pelo gatilho do match)
      update public.curtidas set status = 'match', respondida_em = now()
       where anuncio_id = r.anuncio_id and perfil_id = new.perfil_id and status = 'pendente';
    end if;
    insert into public.notificacoes (destinatario_id, tipo, anuncio_id, ator_id, texto)
    values (r.autor_id, 'curriculo_recebido', r.anuncio_id, new.perfil_id,
            left(coalesce(v_nome, 'A pessoa') || ' mandou o currículo para “' || r.titulo
                 || case when r.direto then '”. O contato de vocês está liberado (contato direto).'
                         else '” e agora é candidatura. Veja e responda em Candidatos.' end, 300));
  end loop;
  return null;
end
$$;

-- 6. A regra do retorno e quem espera a empresa: sem o interesse, e o prazo de quando passou a valer ------------------

create or replace function privado.esperando_retorno(p_anuncio uuid)
returns table (perfil_id uuid, desde timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  -- os 5 dias contam da candidatura (ou de quando o interesse virou candidatura ou conversa): aceitar não zera
  select c.perfil_id, coalesce(c.vale_desde, c.criado_em)
    from public.curtidas c
    join public.anuncios a on a.id = c.anuncio_id
   where c.anuncio_id = p_anuncio
     and coalesce(c.vale_desde, c.criado_em) < now() - interval '5 days'
     and (
       -- a candidatura sem resposta (o interesse sem currículo e a aceita que espera o currículo esperam a pessoa)
       (c.status = 'pendente' and c.aceita_em is null and c.interesse_em is null)
       or (c.status = 'match'
           and (not a.contato_direto
                or exists (select 1 from privado.te_respondeu tr
                            where tr.anuncio_id = c.anuncio_id and tr.perfil_id = c.perfil_id
                              and tr.resposta = 'ainda_nao'))
           and not privado.empresa_deu_retorno(c.anuncio_id, a.autor_id, c.perfil_id,
                                               coalesce(c.vale_desde, c.criado_em)))
     )
$$;

create or replace function public.quem_espera_a_conta()
returns table (anuncio_id uuid, perfil_id uuid, motivo text, desde timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with minhas as (
    select a.id, a.status, a.preenchida_em, a.expira_em
      from public.anuncios a
     where a.autor_id = (select public.conta_atual())
       and a.tipo = 'vaga'
       and not (select public.minha_conta_suspensa())
  ),
  resposta as (
    select c.anuncio_id, c.perfil_id, 'resposta'::text as motivo, coalesce(c.vale_desde, c.criado_em) as desde
      from public.curtidas c
      join minhas a on a.id = c.anuncio_id
      join public.perfis p on p.id = c.perfil_id
     where c.status = 'pendente' and c.aceita_em is null and c.interesse_em is null
       and (p.suspenso_ate is null or p.suspenso_ate <= now())
  ),
  -- as vagas em que a regra do retorno vale: no ar (como o robô do alerta) e as suspensas de antes
  na_regra as (
    select m.id
      from minhas m
     where (m.status = 'ativo' and m.preenchida_em is null and m.expira_em > now())
        or exists (select 1 from privado.vagas_demora d
                    where d.anuncio_id = m.id and d.suspensa_em is not null and d.religada_em is null
                      and d.resolvida_em is null)
  ),
  retorno as (
    select a.id as anuncio_id, e.perfil_id, 'retorno'::text as motivo, e.desde
      from na_regra a
      cross join lateral privado.esperando_retorno(a.id) e
      join public.perfis p on p.id = e.perfil_id
     where (p.suspenso_ate is null or p.suspenso_ate <= now())
       and not exists (select 1 from resposta r where r.anuncio_id = a.id and r.perfil_id = e.perfil_id)
  )
  select x.anuncio_id, x.perfil_id, x.motivo, x.desde
    from (select * from resposta union all select * from retorno) x
   order by x.desde
$$;

revoke execute on function privado.curtida_sem_curriculo() from public, anon, authenticated;
revoke execute on function privado.esperando_retorno(uuid) from public, anon, authenticated;
revoke execute on function public.quem_espera_a_conta() from public, anon;
grant execute on function public.quem_espera_a_conta() to authenticated;

-- 7. O interesse fora da reputação, dos lembretes para a empresa, da liberação automática e dos resumos --------------
-- (o texto exato de cada função; se mudou, a migração para e avisa)

do $$
declare
  t record;
  f text;
  n integer;
begin
  for t in
    select * from (values
      ('public.resposta_de_quem_publica(uuid[])',
       '       and (cu.status <> ''pendente'' or cu.aceita_em is not null or cu.criado_em < now() - interval ''3 days'')',
       '       and (cu.status <> ''pendente'' or cu.aceita_em is not null or cu.criado_em < now() - interval ''3 days'')'
         || chr(10) || '       and not (cu.status = ''pendente'' and cu.interesse_em is not null)', 1),
      ('privado.reputacao(uuid[])',
       '       and (p_contas is null or a.autor_id = any (p_contas))',
       '       and (p_contas is null or a.autor_id = any (p_contas))'
         || chr(10) || '       and not (c.status = ''pendente'' and c.interesse_em is not null)', 1),
      ('privado.candidatos_esperando(uuid)',
       '(c.status = ''pendente'' and c.aceita_em is null)',
       '(c.status = ''pendente'' and c.aceita_em is null and c.interesse_em is null)', 1),
      ('public.equipe_empresas_esperando(uuid)',
       'k.status = ''pendente'' and k.aceita_em is null',
       'k.status = ''pendente'' and k.aceita_em is null and k.interesse_em is null', 1),
      ('public.servidor_resumo_das_vagas(text,uuid[])',
       'where c.anuncio_id = a.id and c.status = ''pendente'')',
       'where c.anuncio_id = a.id and c.status = ''pendente'' and c.interesse_em is null)', 1),
      ('privado.lembrar_respostas(timestamp with time zone)',
       'c.status = ''pendente'' and c.aceita_em is null',
       'c.status = ''pendente'' and c.aceita_em is null and c.interesse_em is null', 2),
      ('privado.liberar_contatos_parados()',
       'c.status = ''pendente'' and c.aceita_em is null',
       'c.status = ''pendente'' and c.aceita_em is null and c.interesse_em is null', 2),
      ('privado.api_candidaturas(uuid,uuid,uuid)',
       'else case when c.aceita_em is not null then ''aceita_falta_curriculo'' else ''aguardando'' end',
       'else case when c.aceita_em is not null then ''aceita_falta_curriculo'''
         || ' when c.interesse_em is not null then ''interesse_sem_curriculo'' else ''aguardando'' end', 1)
    ) as v(funcao, velho, novo, vezes)
  loop
    f := pg_get_functiondef(t.funcao::regprocedure);
    -- já trocado (rodando de novo)
    if strpos(f, 'interesse_em') > 0 then
      continue;
    end if;
    n := (length(f) - length(replace(f, t.velho, ''))) / length(t.velho);
    if n <> t.vezes then
      raise exception '% mudou: esperava % vez(es) o trecho a trocar, achei %', t.funcao, t.vezes, n;
    end if;
    execute replace(f, t.velho, t.novo);
  end loop;
end
$$;

-- 8. O que já existe ------------------------------------------------------------------------------------------------

-- a candidatura sem decisão e sem currículo numa vaga que pede currículo: é interesse (a pessoa já lia, desde 03/12,
-- que sem o currículo a candidatura ficava parada). Ninguém recebe aviso.
update public.curtidas c
   set interesse_em = c.criado_em
  from public.anuncios a
 where a.id = c.anuncio_id and a.tipo = 'vaga' and a.pede_curriculo
   and c.status = 'pendente' and c.aceita_em is null and c.interesse_em is null
   and not exists (select 1 from public.curriculos cv where cv.perfil_id = c.perfil_id)
   and not exists (select 1 from public.convites_candidato k
                    where k.anuncio_id = c.anuncio_id and k.perfil_id = c.perfil_id and k.aceito_em is not null);

-- quem entrou sozinho pelo contato direto (ou pela liberação do Publike) e esperava o currículo: é interesse. A empresa
-- não escolheu essa pessoa; ela decide se chama.
update public.curtidas c
   set interesse_em = c.criado_em, aceita_em = null, respondida_em = null, respondida_por = null
 where c.status = 'pendente' and c.aceita_em is not null
   and c.respondida_por in ('direto', 'publike')
   and not exists (select 1 from public.curriculos cv where cv.perfil_id = c.perfil_id)
   and not exists (select 1 from public.convites_candidato k
                    where k.anuncio_id = c.anuncio_id and k.perfil_id = c.perfil_id and k.aceito_em is not null);

-- quem a empresa aceitou numa vaga no ar e esperava o currículo: a conversa abre agora (a pessoa recebe o "Deu match!"
-- de sempre; a conta, um aviso só). Uma por vez: o match que a regra do CPF recusa fica como estava.
do $$
declare
  r record;
  v_feitos integer;
  v_vagas text;
begin
  for r in
    select a.autor_id, array_agg(c.perfil_id) as perfis, array_agg(c.anuncio_id) as anuncios,
           array_agg(distinct a.titulo) as titulos
      from public.curtidas c
      join public.anuncios a on a.id = c.anuncio_id
     where c.status = 'pendente' and c.aceita_em is not null
       and a.tipo = 'vaga' and a.status = 'ativo' and a.expira_em > now() and a.preenchida_em is null
       and not exists (select 1 from public.curriculos cv where cv.perfil_id = c.perfil_id)
     group by a.autor_id
  loop
    v_feitos := 0;
    for i in 1 .. cardinality(r.perfis) loop
      begin
        update public.curtidas
           set status = 'match', respondida_em = now(), aceita_em = null, vale_desde = now()
         where anuncio_id = r.anuncios[i] and perfil_id = r.perfis[i] and status = 'pendente';
        v_feitos := v_feitos + 1;
      exception when others then
        null;
      end;
    end loop;
    if v_feitos > 0 then
      v_vagas := case when cardinality(r.titulos) = 1 then '“' || left(r.titulos[1], 60) || '”'
                      else 'as suas vagas' end;
      insert into public.notificacoes (destinatario_id, tipo, texto, link)
      values (r.autor_id, 'comunicado',
              left(case when v_feitos = 1 then 'A pessoa que você aceitou sem currículo em ' || v_vagas
                                               || ' agora está com o contato liberado.'
                        else v_feitos || ' pessoas que você aceitou sem currículo em ' || v_vagas
                             || ' agora estão com o contato liberado.' end
                   || ' Mudamos a regra: aceitar abre a conversa na hora, mesmo sem o currículo.', 300),
              '/painel/caixa');
    end if;
  end loop;
end
$$;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271212120000_demonstrar_interesse');
