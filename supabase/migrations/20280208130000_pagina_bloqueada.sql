-- Admin › Vagas vistas › Páginas: a página fora da lista passa a se chamar "bloqueada" (21/12/2026, Marcelo: "não posso
-- mais publicar vagas desse @, tem que ficar na lista mas bloqueado"). A página continua na lista, com o selo, e a vaga
-- dela é recusada com o aviso de que está bloqueada. Bloqueia o @empregoanapolis. Pode rodar de novo.

update privado.fontes_de_vagas set ativa = false where handle = 'empregoanapolis';

do $$
declare
  f text;
  velho text := 'Essa página não está na lista das fontes (Admin › Vagas vistas).';
  novo text := 'Essa página não está na lista ou está bloqueada (Admin › Vagas vistas › Páginas).';
  n integer;
begin
  foreach f in array array['privado.vaga_vista()', 'public.admin_vagas_vistas_origem(uuid, text, text)'] loop
    declare
      def text := pg_get_functiondef(f::regprocedure);
    begin
      if strpos(def, novo) > 0 then
        continue;
      end if;
      n := (length(def) - length(replace(def, velho, ''))) / length(velho);
      if n <> 1 then
        raise exception '% mudou: esperava 1 vez o aviso a trocar, achei %', f, n;
      end if;
      execute replace(def, velho, novo);
    end;
  end loop;
end
$$;

select privado.migracao_aplicada('20280208130000_pagina_bloqueada');
