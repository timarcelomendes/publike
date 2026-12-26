-- 26/12/2026, Marcelo, na página "A sua vaga saiu do ar": "adicione prorrogar por 7, 14, 21 ou 30 dias".
-- A resposta do vencimento passa a levar os dias. A página dizia "por mais 30 dias", e o gatilho do prazo
-- (anuncios_zz_prazo) usava o prazo da vaga: a de 7 dias ganhava só 7. A vaga vista no Instagram continua nascendo com
-- 7 dias; na prorrogação, quem publica escolhe até 30. O "Renovar" do admin continua dando 7. Pode rodar de novo.

-- a resposta com os dias (sem eles, vale o prazo da vaga, como antes)
do $$
declare
  t record;
  f text;
  n integer;
begin
  if to_regprocedure('public.responder_vencimento_pelo_link(text,text,integer)') is null then
    f := pg_get_functiondef('public.responder_vencimento_pelo_link(text,text)'::regprocedure);
    for t in
      select * from (values
        ('p_token text, p_resposta text)', 'p_token text, p_resposta text, p_dias integer DEFAULT NULL::integer)'),
        (E'    raise exception ''Pedido inválido.'' using errcode = ''22023'';\n  end if;\n',
         E'    raise exception ''Pedido inválido.'' using errcode = ''22023'';\n  end if;\n'
           || E'  if p_dias is not null and p_dias not in (7, 14, 21, 30) then\n'
           || E'    raise exception ''Escolha 7, 14, 21 ou 30 dias.'' using errcode = ''22023'';\n  end if;\n'),
        ('set status = ''ativo'', expira_em = now() + public.prazo_no_ar(x.tipo)',
         'set status = ''ativo'', prazo_dias = coalesce(p_dias, x.prazo_dias), expira_em = now() + public.prazo_no_ar(x.tipo)')
      ) as v(velho, novo)
    loop
      n := (length(f) - length(replace(f, t.velho, ''))) / length(t.velho);
      if n <> 1 then
        raise exception 'responder_vencimento_pelo_link mudou: esperava 1 vez o trecho a trocar, achei %', n;
      end if;
      f := replace(f, t.velho, t.novo);
    end loop;
    drop function public.responder_vencimento_pelo_link(text, text);
    execute f;
  end if;
end
$$;
revoke execute on function public.responder_vencimento_pelo_link(text, text, integer) from public;
grant execute on function public.responder_vencimento_pelo_link(text, text, integer) to anon, authenticated, service_role;

-- a página mostra o prazo da vaga; a vaga vista aceita até 30 dias depois de publicada; o e-mail não promete os dias
do $$
declare
  t record;
  f text;
  n integer;
begin
  for t in
    select * from (values
      ('public.vencimento_pelo_link(text)'::regprocedure,
       'extract(day from public.prazo_no_ar(a.tipo))::integer',
       'coalesce(a.prazo_dias, extract(day from public.prazo_no_ar(a.tipo))::integer)'),
      ('privado.vaga_vista()'::regprocedure,
       'if new.prazo_dias is null or new.prazo_dias > 7 then',
       'if new.prazo_dias is null or new.prazo_dias > (case when tg_op = ''INSERT'' then 7 else 30 end) then'),
      ('public.admin_vagas_vistas_renovar(uuid)'::regprocedure,
       'set status = ''ativo'', expira_em = now() + interval ''7 days''',
       'set status = ''ativo'', prazo_dias = 7, expira_em = now() + interval ''7 days''')
    ) as v(funcao, velho, novo)
  loop
    f := pg_get_functiondef(t.funcao);
    if strpos(f, t.novo) > 0 then
      continue;
    end if;
    n := (length(f) - length(replace(f, t.velho, ''))) / length(t.velho);
    if n <> 1 then
      raise exception '% mudou: esperava 1 vez o trecho a trocar, achei %', t.funcao, n;
    end if;
    execute replace(f, t.velho, t.novo);
  end loop;
  for t in
    select p.oid from pg_proc p join pg_namespace s on s.oid = p.pronamespace
     where s.nspname in ('public', 'privado') and p.prosrc like '%''Prorrogar por 30 dias''%'
  loop
    execute replace(pg_get_functiondef(t.oid), '''Prorrogar por 30 dias''', '''Prorrogar a vaga''');
  end loop;
end
$$;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280215120000_prorrogar_por_quantos_dias');
