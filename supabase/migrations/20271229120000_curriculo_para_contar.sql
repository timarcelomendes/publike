-- O currículo que se destaca (09/12/2026; claude/plano-curriculo-que-se-destaca.md; Marcelo: "deixar claro aos
-- candidatos que as empresas não buscam apenas pessoas, escolhem bons candidatos", "não deixa nada escapar"): depois
-- da candidatura pelo WhatsApp, quem já tem currículo e tem trabalhos sem o "o que você fazia" (menos de 60 letras)
-- fica sabendo que a empresa compara os candidatos pelo currículo, com o botão que entra direto no currículo.
--
-- Só conta: quantos trabalhos, quantos sem o "o que você fazia" e o cargo do primeiro deles. Nada do texto sai daqui.

create or replace function public.servidor_curriculo_para_contar(p_chave text, p_numero text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_conta uuid;
  v jsonb;
begin
  perform privado.exigir_servidor(p_chave);
  select k.id into v_conta from privado.conta_do_numero_whatsapp(privado.chave_do_numero(p_numero)) k;
  if v_conta is null then
    return null;
  end if;
  select jsonb_build_object(
           'trabalhos', count(*),
           'para_contar', count(*) filter (
             where char_length(btrim(regexp_replace(coalesce(x.e ->> 'descricao', ''), '\s+', ' ', 'g'))) < 60),
           'cargo', (array_agg(left(btrim(x.e ->> 'cargo'), 80) order by x.n) filter (
             where char_length(btrim(regexp_replace(coalesce(x.e ->> 'descricao', ''), '\s+', ' ', 'g'))) < 60))[1]
         )
    into v
    from public.curriculos c
   cross join lateral jsonb_array_elements(c.experiencias) with ordinality as x(e, n)
   where c.perfil_id = v_conta
     and btrim(coalesce(x.e ->> 'cargo', '')) <> '';
  return v;
end
$$;

revoke execute on function public.servidor_curriculo_para_contar(text, text) from public;
grant execute on function public.servidor_curriculo_para_contar(text, text) to anon, authenticated, service_role;

select privado.migracao_aplicada('20271229120000_curriculo_para_contar');
