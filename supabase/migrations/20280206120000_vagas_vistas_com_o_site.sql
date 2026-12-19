-- Admin › Vagas vistas: a vaga com o link da vaga no lugar do WhatsApp (20280205130000) aparecia como
-- "WhatsApp lidade.rhgestor.com.br/" (o painel cortava o "https://wa.me/" de qualquer link). Agora o painel manda o
-- WhatsApp só quando é WhatsApp e, sem ele, o link da vaga (site). Pode rodar de novo.

do $$
declare
  f text;
  velho text := E'substr(a.link_candidatura, 15) as whatsapp,';
  novo text := E'case when a.link_candidatura ~ ''^https://wa\\.me/'' then substr(a.link_candidatura, 15) end as whatsapp,\n'
    || E'                      case when a.link_candidatura !~ ''^https://wa\\.me/'' then a.link_candidatura end as site,';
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

select privado.migracao_aplicada('20280206120000_vagas_vistas_com_o_site');
