-- O robô do WhatsApp já mostra as vagas vistas no Instagram (vêm da busca, como as outras). O "Quero me candidatar"
-- numa delas respondia "recebe os candidatos no site da empresa" (19/12/2026): a vista é pelo WhatsApp do post, com o
-- currículo junto pela página da vaga. Agora a função diz 'vista', e o robô explica isso. Pode rodar de novo.
do $$
declare
  f text;
  velho constant text := E'  if a.candidatura = \'site\' then\n'
                         || E'    return jsonb_build_object(\'ligado\', true, \'ok\', false, \'erro\', \'site\', \'titulo\', a.titulo);';
  novo constant text := E'  if a.candidatura = \'site\' then\n'
                        || E'    -- a vaga vista no Instagram (migração 20280130120000): pelo WhatsApp do post\n'
                        || E'    if a.fonte_link is not null then\n'
                        || E'      return jsonb_build_object(\'ligado\', true, \'ok\', false, \'erro\', \'vista\', \'titulo\', a.titulo,\n'
                        || E'                                \'de\', coalesce(nullif(btrim(a.contratante), \'\'), \'@\' || a.fonte_handle));\n'
                        || E'    end if;\n'
                        || E'    return jsonb_build_object(\'ligado\', true, \'ok\', false, \'erro\', \'site\', \'titulo\', a.titulo);';
  n integer;
begin
  f := pg_get_functiondef('public.servidor_whatsapp_vaga_para_candidatar(text, text, uuid)'::regprocedure);
  if strpos(f, novo) > 0 then
    return;
  end if;
  n := (length(f) - length(replace(f, velho, ''))) / length(velho);
  if n <> 1 then
    raise exception 'servidor_whatsapp_vaga_para_candidatar mudou: esperava 1 vez o trecho a trocar, achei %', n;
  end if;
  execute replace(f, velho, novo);
end
$$;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280204130000_vista_pelo_robo');
