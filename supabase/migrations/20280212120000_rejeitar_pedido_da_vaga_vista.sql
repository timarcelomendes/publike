-- 24/12/2026: um candidato mandou "Quero assumir a vaga" achando que era para se candidatar. O pedido de assumir a vaga
-- vista ganha "Rejeitar" em Admin › Vagas vistas (Marcelo: "opcao de rejeitar"): fica marcado, sai dos pendentes e o
-- link que passaria a vaga, se havia, deixa de valer. A vaga continua como estava. Pode rodar de novo.

alter table privado.vagas_vistas_pedidos add column if not exists rejeitado_em timestamptz;

create or replace function public.admin_vagas_vistas_rejeitar(p_id bigint)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- quem já assumiu não se rejeita: a vaga já é da conta
  update privado.vagas_vistas_pedidos
     set rejeitado_em = coalesce(rejeitado_em, now()), resolvido_em = coalesce(resolvido_em, now()), token = null
   where id = p_id and tipo = 'assumir' and usado_em is null;
  return found;
end
$$;
revoke execute on function public.admin_vagas_vistas_rejeitar(bigint) from public, anon, authenticated;
grant execute on function public.admin_vagas_vistas_rejeitar(bigint) to service_role;

-- a tela: o pedido com a data da rejeição
do $$
declare
  f text;
  velho text := 'p.usado_em, p.resolvido_em';
  novo text := 'p.usado_em, p.rejeitado_em, p.resolvido_em';
  n integer;
begin
  f := pg_get_functiondef('public.admin_vagas_vistas()'::regprocedure);
  if strpos(f, novo) > 0 then
    return;
  end if;
  n := (length(f) - length(replace(f, velho, ''))) / length(velho);
  if n <> 1 then
    raise exception 'admin_vagas_vistas mudou: esperava 1 vez o trecho a trocar, achei %', n;
  end if;
  execute replace(f, velho, novo);
end
$$;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280212120000_rejeitar_pedido_da_vaga_vista');
