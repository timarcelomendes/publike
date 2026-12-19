-- A vaga vista no Instagram com o link da vaga no lugar do WhatsApp (19/12/2026; Marcelo: "pra esse caso, o vaga vista
-- pode preencher o campo link, pois não tem telefone"; o post da VR Mobilidade manda para vrmobilidade.rhgestor.com.br).
-- A candidatura é o link (o botão "Candidatar no site da empresa"); o resto da vaga vista fica igual (a conta oficial,
-- a fonte, 7 dias, fora do Google e do aviso de vaga nova). Sem WhatsApp:
--   * o "Tirar do ar" fecha a vaga, mas não guarda número para não publicar (não há número);
--   * o "Quero assumir a vaga" nunca vale como o mesmo número: vai para a equipe conferir;
--   * o robô do WhatsApp responde como a vaga do site da empresa.
-- Pode rodar de novo.

alter table public.anuncios drop constraint if exists anuncios_vista_check;
alter table public.anuncios add constraint anuncios_vista_check
  check ((fonte_link is null and fonte_handle is null)
         or (tipo = 'vaga' and candidatura = 'site'
             and (link_candidatura ~ '^https://wa\.me/55[1-9][0-9]{9,10}$'
                  or (link_candidatura ~ '^https://[^[:space:]]+$' and link_candidatura !~* '^https://(wa\.me|(www\.)?instagram\.com)/'
                      and char_length(link_candidatura) <= 500))
             and fonte_link ~ '^https://(www\.)?instagram\.com/[A-Za-z0-9_./?=&%-]+$'
             and char_length(fonte_link) <= 300
             and fonte_handle ~ '^[a-z0-9_.]{1,30}$'));
comment on column public.anuncios.fonte_link is
  'Vaga vista no Instagram (20280130120000): o link do post. A candidatura é o WhatsApp do post ou, sem ele, o link da vaga (20280205130000).';

do $$
declare
  t record;
  f text;
  n integer;
begin
  for t in
    select * from (values
      ('public.tirar_vaga_vista(uuid, text)',
       E'  insert into privado.nao_publicar (whatsapp, motivo)\n  values (privado.chave_do_numero(a.link_candidatura), v_motivo)\n  on conflict do nothing;',
       E'  -- sem WhatsApp (a vaga com o link, migração 20280205130000), não há número para guardar\n'
         || E'  if a.link_candidatura ~ ''^https://wa\\.me/'' then\n'
         || E'    insert into privado.nao_publicar (whatsapp, motivo)\n'
         || E'    values (privado.chave_do_numero(a.link_candidatura), v_motivo)\n'
         || E'    on conflict do nothing;\n'
         || E'  end if;'),
      ('public.servidor_vaga_vista_pedido(text, text, text)',
       E'  v_mesmo := privado.chave_do_numero(a.link_candidatura) = v_numero;',
       E'  v_mesmo := a.link_candidatura ~ ''^https://wa\\.me/'' and privado.chave_do_numero(a.link_candidatura) = v_numero;'),
      ('public.servidor_whatsapp_vaga_para_candidatar(text, text, uuid)',
       E'    if a.fonte_link is not null then',
       E'    if a.fonte_link is not null and a.link_candidatura ~ ''^https://wa\\.me/'' then')
    ) as v(funcao, velho, novo)
  loop
    f := pg_get_functiondef(t.funcao::regprocedure);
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

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280205130000_vaga_vista_com_link');
