-- Estágio com contato direto: quem não pode ser estagiário não troca o WhatsApp na hora (04/12/2026). Marcelo, numa
-- vaga de estágio com contato direto, já formado: a página dizia "Você ainda pode se candidatar: a empresa decide", mas
-- a curtida virava match na hora (o contato direto só olhava o currículo). "Tem que ajustar". Pode rodar de novo.
--
-- Depois, Marcelo: "Se a pessoa não estuda não faz sentido a empresa perder tempo, pois é uma condição legal, jurídica,
-- a não ser que ele clique que voltou a estudar".
--
-- O que muda:
--   - na vaga de estágio, quem não estuda nada agora (já se formou ou o currículo não mostra estudo) não se candidata: a
--     curtida é recusada (hint "estagio") até a pessoa dizer que voltou a estudar. Sem currículo, a página da vaga pede
--     o currículo antes (como sempre);
--   - privado.pode_estagiar(vaga, pessoa): fora do estágio, sempre; na vaga de estágio, só quem estuda o que a vaga
--     pede (privado.estagio_do_curriculo: "sim" ou "talvez", o mesmo curso, no período ou sem o período dito). Quem já
--     se formou, estuda outra coisa ou está fora do período: não;
--   - o contato direto (a curtida e o currículo que chega depois) só abre o contato de quem pode ser estagiário; o
--     resto vira candidatura comum, e a empresa decide se aceita.

create or replace function privado.pode_estagiar(p_anuncio uuid, p_perfil uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when a.id is null or (a.estagio is null and coalesce(a.regime, '') <> 'estagio') then true
    else exists (
      select 1
        from public.curriculos cv
        cross join lateral privado.estagio_do_curriculo(
          coalesce(a.estagio, '{}'::jsonb), cv.escolaridade, cv.curso, cv.estudos, cv.estudando,
          (now() at time zone 'America/Sao_Paulo')::date) e
       where cv.perfil_id = p_perfil
         and e.resultado in ('sim', 'talvez'))
  end
    from (select 1) um
    left join public.anuncios a on a.id = p_anuncio
$$;

revoke execute on function privado.pode_estagiar(uuid, uuid) from public, anon, authenticated;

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
  -- a vaga de estágio e quem não pode ser estagiário (já formado, ou não estuda o que a vaga pede): a empresa decide
  if not privado.pode_estagiar(a.id, new.perfil_id) then
    return null;
  end if;

  update public.curtidas set status = 'match', respondida_em = now()
   where anuncio_id = new.anuncio_id and perfil_id = new.perfil_id;
  return null;
end
$$;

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
                and not privado.ha_bloqueio(a.autor_id, new.perfil_id)
                and privado.pode_estagiar(a.id, new.perfil_id) as direto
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

-- quem não estuda nada agora não se candidata ao estágio (o mesmo "não estuda" da página: privado.estudos_para_estagio
-- sem nenhuma linha, como o "formado" e o "sem estudo" de src/lib/estagio.ts)
create or replace function privado.estagio_pede_quem_estuda()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.anuncios;
  v_cv record;
begin
  select * into a from public.anuncios where id = new.anuncio_id;
  if a.id is null or a.tipo <> 'vaga' or (a.estagio is null and coalesce(a.regime, '') <> 'estagio') then
    return new;
  end if;
  select cv.escolaridade, cv.curso, cv.estudos, cv.estudando into v_cv
    from public.curriculos cv where cv.perfil_id = new.perfil_id;
  if not found then
    return new;
  end if;
  if exists (select 1 from privado.estudos_para_estagio(v_cv.escolaridade, v_cv.curso, v_cv.estudos, v_cv.estudando,
                                                         (now() at time zone 'America/Sao_Paulo')::date)) then
    return new;
  end if;
  raise exception 'Esta vaga de estágio é só para quem está estudando (Lei do Estágio). Se você voltou a estudar, diga na página da vaga.'
    using errcode = 'P0001', hint = 'estagio';
end
$$;

revoke execute on function privado.estagio_pede_quem_estuda() from public, anon, authenticated;

drop trigger if exists curtida_estagio_pede_quem_estuda on public.curtidas;
create trigger curtida_estagio_pede_quem_estuda
  before insert on public.curtidas
  for each row execute function privado.estagio_pede_quem_estuda();

select privado.migracao_aplicada('20271213120000_estagio_sem_contato_direto');
