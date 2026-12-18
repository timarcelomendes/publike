-- A caixa do Publike (o ponto do anúncio, da casa e do cliente da agência) cresce ao norte e ao sul para Pirenópolis
-- (-15,85) e Pontalina (-17,52) entrarem, com as outras cidades até 100 km de Goiânia (18/12/2026). Era de -17,5 a
-- -15,9; agora é de -17,6 a -15,7. A longitude não muda. No site, src/lib/config.ts (REGIAO).
do $$
declare
  t record;
  f text;
  n integer;
begin
  for t in
    select * from (values
      ('public.anuncios_antes_de_salvar()', 'lat not between -17.5 and -15.9', 'lat not between -17.6 and -15.7'),
      ('public.casas_antes_de_salvar()', 'lat not between -17.5 and -15.9', 'lat not between -17.6 and -15.7'),
      ('public.clientes_agencia_antes_de_salvar()', 'new.lat not between -17.5 and -15.9',
       'new.lat not between -17.6 and -15.7')
    ) as v(funcao, velho, novo)
  loop
    f := pg_get_functiondef(t.funcao::regprocedure);
    -- já trocado (rodando de novo)
    if strpos(f, t.novo) > 0 then
      continue;
    end if;
    n := (length(f) - length(replace(f, t.velho, ''))) / length(t.velho);
    if n <> 1 then
      raise exception '% mudou: esperava 1 vez o trecho a trocar, achei %', t.funcao, n;
    end if;
    execute replace(f, t.velho, t.novo);
  end loop;
end
$$;

select privado.migracao_aplicada('20280201120000_caixa_ate_pirenopolis_e_pontalina');
