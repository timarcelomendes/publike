-- A visão do painel no "Ver como o dono" (10/12/2026; Marcelo: "consigo navegar entre simples e completo?"). Olhando
-- uma conta, minha_visao_do_painel() lia a visão de quem olha (auth.uid()), e, sem linha, tentava gravar a regra numa
-- transação só de leitura: o painel abria no completo, qualquer que fosse o do dono. Agora, olhando, devolve a visão
-- do dono (ou a regra dele, sem gravar nada). A troca enquanto olha fica só para quem olha (um cookie de 1 hora, no
-- site), sem mudar a conta.
-- Pode rodar de novo. Rode depois de 20280103120000_painel_simples.sql.

create or replace function public.minha_visao_do_painel()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_eu uuid := (select auth.uid());
  v_olhada uuid := (select privado.conta_olhada());
  v_visao text;
begin
  if v_eu is null then
    return null;
  end if;
  -- a equipe vendo como o dono: a visão do dono, sem gravar (o modo é só leitura)
  if v_olhada is not null then
    select x.visao into v_visao from privado.visao_do_painel x where x.usuario_id = v_olhada;
    return coalesce(v_visao, privado.visao_pela_regra(v_olhada));
  end if;
  select x.visao into v_visao from privado.visao_do_painel x where x.usuario_id = v_eu;
  if found then
    return v_visao;
  end if;
  insert into privado.visao_do_painel (usuario_id, visao)
  values (v_eu, privado.visao_pela_regra((select public.conta_atual())))
  on conflict (usuario_id) do nothing;
  select x.visao into v_visao from privado.visao_do_painel x where x.usuario_id = v_eu;
  return v_visao;
end
$$;
revoke execute on function public.minha_visao_do_painel() from public, anon;
grant execute on function public.minha_visao_do_painel() to authenticated;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280104120000_visao_ao_olhar_como');
