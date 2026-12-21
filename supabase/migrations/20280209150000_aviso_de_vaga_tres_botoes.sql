-- Os três botões do aviso de vaga nova (21/12/2026; Marcelo: "mudar para algo como 3 botões 'Já estou trabalhando',
-- 'Essa vaga não me interessa', ou 'Buscar outra vaga'"). Quem não quer a vaga ganha um "não" fácil no lugar de
-- bloquear (o que mais derruba a nota do número), e cada toque conta como resposta para a Meta.
--   Quero me candidatar  → a candidatura pela conversa, como antes;
--   Não me interessa     → anotado; o segundo seguido da mesma função para os avisos dessa função (apaga a busca);
--   Já estou trabalhando → para todos os avisos da conversa (como o PARAR dos avisos).
-- A resposta fica no aviso (resposta, respondido_em), e o Admin mostra quantos tocaram em cada um. Pode rodar de novo.

alter table privado.whatsapp_avisos_de_vaga add column if not exists resposta text;
alter table privado.whatsapp_avisos_de_vaga add column if not exists respondido_em timestamptz;
alter table privado.whatsapp_avisos_de_vaga drop constraint if exists whatsapp_avisos_de_vaga_resposta_check;
alter table privado.whatsapp_avisos_de_vaga
  add constraint whatsapp_avisos_de_vaga_resposta_check
  check (resposta is null or resposta in ('quero', 'nao', 'trabalhando'));

-- a busca (a função procurada) casa com o título da vaga: as mesmas raízes do aviso
create or replace function privado.busca_casa_com_a_vaga(p_funcao text, p_titulo text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select cardinality(r) > 0
     and not exists (select 1 from unnest(r) x
                      where position(x in lower(public.sem_acento(coalesce(p_titulo, '')))) = 0)
    from (select privado.raizes_da_funcao(p_funcao) as r) s
$$;
revoke execute on function privado.busca_casa_com_a_vaga(text, text) from public, anon, authenticated;

-- o toque num dos botões do aviso: anota e, conforme a resposta, para os avisos. Devolve a vaga, as funções da busca
-- que casam com ela e as que pararam
create or replace function public.servidor_aviso_de_vaga_resposta(p_chave text, p_conversa text, p_anuncio uuid,
                                                                  p_resposta text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_titulo text;
  v_funcoes text[];
  v_paradas text[] := '{}';
  v_aviso timestamptz;
  f text;
begin
  perform privado.exigir_servidor(p_chave);
  if p_resposta not in ('quero', 'nao', 'trabalhando') then
    return jsonb_build_object('ok', false);
  end if;
  select a.titulo into v_titulo from public.anuncios a where a.id = p_anuncio;
  -- o aviso desta vaga nesta conversa (o mais novo)
  select x.mandado_em into v_aviso
    from privado.whatsapp_avisos_de_vaga x
   where x.conversa = p_conversa and x.anuncio_id = p_anuncio
   order by x.mandado_em desc limit 1;
  if v_aviso is not null then
    update privado.whatsapp_avisos_de_vaga x
       set resposta = p_resposta, respondido_em = now()
     where x.conversa = p_conversa and x.anuncio_id = p_anuncio and x.mandado_em = v_aviso;
  end if;
  select coalesce(array_agg(p.funcao order by p.procurada_em desc), '{}') into v_funcoes
    from privado.whatsapp_procuras p
   where p.conversa = p_conversa and privado.busca_casa_com_a_vaga(p.funcao, v_titulo);

  if p_resposta = 'trabalhando' then
    update privado.whatsapp_conversas cv set avisos_parados_em = now()
     where cv.chave = p_conversa and cv.avisos_parados_em is null;
  elsif p_resposta = 'nao' then
    -- o segundo "não me interessa" seguido da mesma função: o aviso anterior dela também foi "não"
    foreach f in array v_funcoes loop
      if (select x.resposta
            from privado.whatsapp_avisos_de_vaga x
            join public.anuncios a on a.id = x.anuncio_id
           where x.conversa = p_conversa and x.anuncio_id <> p_anuncio and x.falhou is null
             and x.mandado_em < coalesce(v_aviso, now())
             and privado.busca_casa_com_a_vaga(f, a.titulo)
           order by x.mandado_em desc limit 1) = 'nao' then
        delete from privado.whatsapp_procuras p where p.conversa = p_conversa and p.funcao = f;
        v_paradas := v_paradas || f;
      end if;
    end loop;
  end if;
  return jsonb_build_object('ok', true, 'titulo', v_titulo, 'funcoes', to_jsonb(v_funcoes),
                            'paradas', to_jsonb(v_paradas));
end
$$;
revoke execute on function public.servidor_aviso_de_vaga_resposta(text, text, uuid, text) from public;
grant execute on function public.servidor_aviso_de_vaga_resposta(text, text, uuid, text)
  to anon, authenticated, service_role;

-- o Admin (Procuradas sem vaga › Aviso de vaga nova): quantos tocaram em cada botão nos últimos 30 dias
do $$
declare
  f text := pg_get_functiondef('public.admin_avisos_de_vaga_whatsapp()'::regprocedure);
  velho text := E'      ''freio'', privado.freio_dos_avisos_de_vaga())';
  novo text := E'      ''respostas'', (select jsonb_build_object(\n'
    || E'          ''avisos'', count(*) filter (where a.origem = ''aviso''),\n'
    || E'          ''quero'', count(*) filter (where a.resposta = ''quero''),\n'
    || E'          ''nao'', count(*) filter (where a.resposta = ''nao''),\n'
    || E'          ''trabalhando'', count(*) filter (where a.resposta = ''trabalhando''))\n'
    || E'        from privado.whatsapp_avisos_de_vaga a\n'
    || E'       where a.mandado_em > now() - interval ''30 days'' and a.falhou is null and a.origem = ''aviso''),\n'
    || velho;
begin
  if position('''respostas''' in f) > 0 then
    return;
  end if;
  if (length(f) - length(replace(f, velho, ''))) / length(velho) <> 1 then
    raise exception 'admin_avisos_de_vaga_whatsapp mudou: o freio não está onde esperava';
  end if;
  execute replace(f, velho, novo);
end
$$;

select privado.migracao_aplicada('20280209150000_aviso_de_vaga_tres_botoes');
