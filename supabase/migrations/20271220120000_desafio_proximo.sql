-- Quando sai o próximo Desafio Publike (07/12/2026, Marcelo: "quero que as pessoas saibam que vai estar disponível às
-- 12"). A tela do desafio, sem semana no ar, convida a esperar com o dia e a hora certos: a próxima semana que tem
-- situação aprovada e as áreas dela. Só a hora e as áreas, nunca o texto das situações. Sem situação aprovada à
-- frente, nada (a tela diz só que sai numa segunda, às 12h).

create or replace function public.desafio_proximo()
returns table (abre_em timestamptz, areas text[])
language sql
stable
security definer
set search_path = ''
as $$
  select (s.semana + interval '12 hours') at time zone 'America/Sao_Paulo',
         array_agg(distinct s.funcao order by s.funcao)
    from privado.desafio_situacoes s
   where s.estado = 'aprovada'
     and s.semana + interval '12 hours' > (now() at time zone 'America/Sao_Paulo')
   group by s.semana
   order by s.semana
   limit 1
$$;
revoke all on function public.desafio_proximo() from public;
grant execute on function public.desafio_proximo() to anon, authenticated;

select privado.migracao_aplicada('20271220120000_desafio_proximo');
