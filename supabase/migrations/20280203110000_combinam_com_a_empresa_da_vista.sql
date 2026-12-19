-- "Vagas que combinam com você" (na home e no aviso da semana): a vaga vista no Instagram (migração 20280130120000) é
-- da conta do Publike e saía como "Publike · Jardim Atlântico" (19/12/2026). Agora sai com a empresa do post (ou o @
-- da página), como na linha do tempo e na busca. Pode rodar de novo.
do $$
declare
  f text;
  velho constant text :=
    $v$case when privado.vaga_confidencial(a.tipo, a.contratante_confidencial, p.tipo) then 'Empresa confidencial' else p.nome end,$v$;
  novo constant text :=
    $v$case when privado.vaga_confidencial(a.tipo, a.contratante_confidencial, p.tipo) then 'Empresa confidencial'
              when a.fonte_link is not null then coalesce(nullif(btrim(a.contratante), ''), '@' || a.fonte_handle)
              else p.nome end,$v$;
  n integer;
begin
  f := pg_get_functiondef('public.servidor_combinam_vagas'::regproc);
  if strpos(f, novo) > 0 then
    return;
  end if;
  n := (length(f) - length(replace(f, velho, ''))) / length(velho);
  if n <> 1 then
    raise exception 'servidor_combinam_vagas mudou: esperava 1 vez o trecho a trocar, achei %', n;
  end if;
  execute replace(f, velho, novo);
end
$$;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280203110000_combinam_com_a_empresa_da_vista');
