-- Quem espera a empresa, pessoa por pessoa (04/12/2026; Marcelo, sobre o menu "Candidatos" contar só as candidaturas
-- novas e a saudação do Início contar também quem foi aceito e espera o retorno: "sim" ao número único). O menu, a
-- saudação, o "Para fazer", "Suas vagas", a página das vagas e a lista "Esperam você" de Candidatos leem daqui: o
-- número é o mesmo em todo lugar e tocar nele mostra exatamente essas pessoas. Pode rodar de novo.
--
-- Quem espera:
--   - 'resposta': a candidatura sem decisão (pendente e não aceita), em qualquer vaga da conta (como o "espera você" de
--     Candidatos);
--   - 'retorno': aceita e sem retorno há 5 dias ou mais (privado.esperando_retorno, a mesma regra do alerta e do
--     "Responde devagar"), nas vagas no ar e nas suspensas de antes, mesmo antes de o robô dar o alerta.
-- Cada pessoa conta uma vez por vaga: a candidatura sem decisão de mais de 5 dias é 'resposta'.
--
-- E a regra do retorno deixa de contar quem foi aceito e ainda não mandou o currículo (a vaga pede currículo): agora é
-- com a pessoa, como a ficha já diz ("Quando ela mandar o currículo, dá match"). Antes, essa pessoa dava o alerta e o
-- "Responde devagar", e só dispensá-la tirava o aviso. Quando o currículo chega, vira match e a regra de sempre vale.
--
-- Os avisos de quem espera (o alerta e o "Responde devagar", no sino e no e-mail) passam a abrir essa lista, na vaga.

-- 1. A regra do retorno, sem o aceito que espera o currículo ----------------------------------------------------------

create or replace function privado.esperando_retorno(p_anuncio uuid)
returns table (perfil_id uuid, desde timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  -- os 5 dias contam da candidatura, para todos: aceitar não zera o relógio
  select c.perfil_id, c.criado_em
    from public.curtidas c
    join public.anuncios a on a.id = c.anuncio_id
   where c.anuncio_id = p_anuncio
     and c.criado_em < now() - interval '5 days'
     and (
       -- a candidatura sem resposta (a aceita que espera o currículo espera a pessoa, não a empresa)
       (c.status = 'pendente' and c.aceita_em is null)
       or (c.status = 'match'
           and (not a.contato_direto
                or exists (select 1 from privado.te_respondeu tr
                            where tr.anuncio_id = c.anuncio_id and tr.perfil_id = c.perfil_id
                              and tr.resposta = 'ainda_nao'))
           and not privado.empresa_deu_retorno(c.anuncio_id, a.autor_id, c.perfil_id, c.criado_em))
     )
$$;

-- 2. Quem espera a conta, pessoa por pessoa ---------------------------------------------------------------------------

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
    select c.anuncio_id, c.perfil_id, 'resposta'::text as motivo, c.criado_em as desde
      from public.curtidas c
      join minhas a on a.id = c.anuncio_id
      join public.perfis p on p.id = c.perfil_id
     where c.status = 'pendente' and c.aceita_em is null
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

revoke execute on function privado.esperando_retorno(uuid) from public, anon, authenticated;
revoke execute on function public.quem_espera_a_conta() from public, anon;
grant execute on function public.quem_espera_a_conta() to authenticated;

-- 3. As vagas com o alerta ou o "Responde devagar" só por quem foi aceito e não mandou o currículo -------------------
-- (04/12/2026, Marcelo escolheu "Parar de contar": eram 15 vagas com "Responde devagar" e 10 com o alerta, de 18
-- contas). O aviso na vaga já sai com a regra nova (public.responde_devagar lê a regra na hora). Aqui: o ciclo fecha
-- sem o "Obrigado por dar o retorno" do robô (a empresa não fez nada), os avisos velhos saem do sino, cada conta recebe
-- um aviso só, com o porquê, e a vez do "Responde devagar" não conta para o selo de verificado. Rodando de novo, nada
-- muda: os ciclos já estão fechados.
do $$
declare
  r record;
  v_vagas text;
begin
  for r in
    with corrigidas as (
      select d.anuncio_id, d.devagar_em, a.autor_id, left(a.titulo, 60) as titulo, a.criado_em
        from privado.vagas_demora d
        join public.anuncios a on a.id = d.anuncio_id
       where d.alertada_em is not null and d.resolvida_em is null and d.religada_em is null and d.suspensa_em is null
         and privado.esperando_demais(d.anuncio_id) = 0
         and exists (select 1 from public.curtidas c
                      where c.anuncio_id = d.anuncio_id and c.status = 'pendente' and c.aceita_em is not null
                        and c.criado_em < now() - interval '5 days')
    )
    -- as que mostravam "Responde devagar" primeiro
    select autor_id,
           array_agg(anuncio_id order by devagar_em is null, criado_em) as ids,
           array_agg(titulo order by devagar_em is null, criado_em) as titulos,
           array_agg(devagar_em order by devagar_em is null, criado_em) as devagar,
           bool_or(devagar_em is not null) as algum_devagar
      from corrigidas
     group by autor_id
  loop
    update privado.vagas_demora set resolvida_em = now() where anuncio_id = any (r.ids);
    -- a vez do "Responde devagar" fica na ficha, mas não conta para o selo (como as de antes da regra)
    update privado.demoras_suspensas s set antes_da_regra = true
      from unnest(r.ids, r.devagar) as x(anuncio_id, devagar_em)
     where s.anuncio_id = x.anuncio_id and s.suspensa_em = x.devagar_em;
    delete from public.notificacoes nt
     where nt.destinatario_id = r.autor_id and nt.anuncio_id = any (r.ids)
       and nt.tipo in ('demora_alerta', 'demora_suspensa');
    v_vagas := case cardinality(r.ids)
                 when 1 then case when r.algum_devagar
                                  then 'a vaga “' || r.titulos[1]
                                       || '” voltou ao normal na busca, sem o aviso “Responde devagar”.'
                                  else 'o alerta do prazo da vaga “' || r.titulos[1] || '” saiu.' end
                 when 2 then 'as vagas “' || r.titulos[1] || '” e “' || r.titulos[2]
                             || '” voltaram ao normal, sem os avisos do prazo do retorno.'
                 else 'as vagas “' || r.titulos[1] || '”, “' || r.titulos[2] || '” e mais ' || (cardinality(r.ids) - 2)
                      || ' voltaram ao normal, sem os avisos do prazo do retorno.'
               end;
    -- o porquê primeiro: se o texto passar de 300 letras, o que se perde é o fim da lista das vagas
    insert into public.notificacoes (destinatario_id, tipo, anuncio_id, texto, link)
    values (r.autor_id, 'demora_religada', r.ids[1],
            left('Corrigimos uma regra: quem você aceitou e ainda não mandou o currículo não conta mais como espera '
                 || 'pelo seu retorno. Por isso, ' || v_vagas, 300),
            '/painel/anuncio/' || r.ids[1] || '/quadro');
    perform privado.registrar('regra_do_retorno_corrigida', 'anuncio', x.id::text, x.titulo,
                              jsonb_build_object('devagar', x.devagar_em is not null))
       from unnest(r.ids, r.titulos, r.devagar) as x(id, titulo, devagar_em);
  end loop;
end
$$;

-- 4. Os avisos de quem espera abrem a lista dessas pessoas na vaga ----------------------------------------------------

-- o robô: o alerta e o "Responde devagar" (o "voltou ao normal" continua no quadro da vaga)
do $$
declare
  f text;
  antes text;
  velho text := chr(10) || '            ''/painel/anuncio/'' || r.id || ''/quadro'');';
  novo text := chr(10) || '            ''/painel/caixa?aba=espera&vaga='' || r.id);';
begin
  f := pg_get_functiondef('public.servidor_respostas_no_prazo(text,integer,boolean)'::regprocedure);
  if strpos(f, '/painel/caixa?aba=espera') = 0 then
    antes := f;
    if (length(antes) - length(replace(antes, velho, ''))) / length(velho) <> 2 then
      raise exception 'public.servidor_respostas_no_prazo mudou: esperava 2 links do quadro nos avisos de quem espera';
    end if;
    f := replace(f, velho, novo);
    execute f;
  end if;
end
$$;

-- os avisos que já estão no sino
update public.notificacoes n
   set link = '/painel/caixa?aba=espera&vaga=' || n.anuncio_id
 where n.tipo in ('demora_alerta', 'demora_suspensa')
   and n.anuncio_id is not null
   and n.link = '/painel/anuncio/' || n.anuncio_id || '/quadro';

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271211120000_quem_espera_a_conta');
