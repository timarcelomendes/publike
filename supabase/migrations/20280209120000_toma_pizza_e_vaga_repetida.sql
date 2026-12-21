-- 21/12/2026: a Toma Pizza (conta 74e4cccd) publicou a vaga de Atendente do Passeio das Águas pelo convite (12h25) e,
-- à tarde, mandou duas fotos: a do Passeio das Águas de novo e a do Buriti Shopping. O "Sim, publicar" foi o da
-- primeira foto, e a vaga do Passeio saiu duas vezes; a do Buriti ficou esperando. O nome da conta ficou o da dona
-- (CNPJ sem nome fantasia). Marcelo: "pode ajustar as vagas e corrigir"; "o nome é apenas Toma Pizza".
--
-- 1. A vaga das 12h25 fica com tudo (as tarefas da foto, a escala 5x2 e o lugar certo, Goiânia) e a das 13h27 sai do
--    ar. 2. A vaga do Buriti Shopping (Vila São Tomaz, Aparecida de Goiânia) vai ao ar. 3. A conta passa a Toma Pizza.
-- 4. servidor_whatsapp_vagas_no_ar: as vagas no ar da conta do número, para o robô avisar quando a foto é de uma vaga
--    que já está no ar. Pode rodar de novo.

-- 1. a vaga do Passeio das Águas, uma só
update public.anuncios a
   set descricao = 'Atendimento aos clientes no balcão e no salão da pizzaria, no Passeio das Águas Shopping.'
                   || E'\n\nO que a vaga pede:\n- Ser comunicativa e carismática\n- Gostar de trabalhar em equipe'
                   || E'\n- Ter agilidade no atendimento\n- Ser pontual e responsável\n- Ter disposição para aprender'
                   || E'\n\nEscala 5x2, 8 horas por dia. Oferece alimentação e vale-transporte.',
       horario = 'Escala 5x2',
       cidade = 'Goiânia',
       local = d.local
  from public.anuncios d
 where a.id = '6b681cbd-bb5a-4e78-85ce-9846eb76b384'
   and d.id = 'ecc0f912-481f-429a-b1f4-a552c85157d3'
   and a.cidade is distinct from 'Goiânia';
update public.anuncios
   set status = 'encerrado'
 where id = 'ecc0f912-481f-429a-b1f4-a552c85157d3' and status = 'ativo';

-- 2. a vaga do Buriti Shopping: a da foto, com o lugar da loja (o CNPJ é dela, na Vila São Tomaz)
do $$
declare
  v_reg jsonb;
  v_colunas text;
  v_anuncio uuid;
begin
  if exists (select 1 from privado.whatsapp_vagas where id = '814b65d7-0d64-49a6-bb74-c3ddb03df564'
                                                  and publicada_em is not null) then
    return;
  end if;
  select (to_jsonb(d) - 'id' - 'status' - 'criado_em' - 'atualizado_em' - 'expira_em' - 'busca' - 'geo_lat'
          - 'geo_lng' - 'nota_moderacao' - 'status_anterior' - 'preenchida_em')
         || jsonb_build_object(
              'titulo', 'Atendente',
              'bairro', 'Buriti Shopping',
              'cidade', 'Aparecida de Goiânia',
              'horario', 'Escala 5x2',
              'descricao', 'Atendimento ao cliente em loja de pizza no Buriti Shopping.'
                || E'\n\nO que a vaga pede:\n- Ser comunicativa e carismática\n- Gostar de trabalhar em equipe'
                || E'\n- Ter agilidade no atendimento\n- Ser pontual e responsável\n- Ter disposição para aprender',
              'local',
              extensions.st_setsrid(extensions.st_makepoint(-49.278053, -16.742665), 4326)::extensions.geography)
    into v_reg
    from public.anuncios d
   where d.id = 'ecc0f912-481f-429a-b1f4-a552c85157d3';
  if v_reg is null then
    return;
  end if;
  -- só as colunas que existem e não são geradas
  select jsonb_object_agg(e.key, e.value) into v_reg
    from jsonb_each(v_reg) e
   where e.key in (select c.column_name::text from information_schema.columns c
                    where c.table_schema = 'public' and c.table_name = 'anuncios' and c.is_generated = 'NEVER');
  select string_agg(quote_ident(k), ', ') into v_colunas from jsonb_object_keys(v_reg) k;
  execute format('insert into public.anuncios (%1$s) select %1$s from jsonb_populate_record(null::public.anuncios, $1) returning id',
                 v_colunas)
     into v_anuncio
    using v_reg;
  update privado.whatsapp_vagas
     set publicada_em = now(), anuncio_id = v_anuncio, conta_id = '74e4cccd-57ba-4c13-afeb-8a6cbf4bec08',
         aberta_em = coalesce(aberta_em, now())
   where id = '814b65d7-0d64-49a6-bb74-c3ddb03df564';
end
$$;

-- 3. o nome da loja
update public.perfis set nome = 'Toma Pizza'
 where id = '74e4cccd-57ba-4c13-afeb-8a6cbf4bec08' and nome = 'Maria José de Souza RATES';

-- 4. as vagas no ar da conta do número (os últimos 30 dias), para a vaga lida que repete uma delas
create or replace function public.servidor_whatsapp_vagas_no_ar(p_chave text, p_conversa text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_numero text;
  v_conta uuid;
begin
  perform privado.exigir_servidor(p_chave);
  select c.numero into v_numero from privado.whatsapp_conversas c where c.chave = p_conversa;
  v_conta := privado.conta_do_celular(coalesce(v_numero, p_conversa));
  if v_conta is null then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', a.id, 'titulo', a.titulo, 'bairro', a.bairro, 'cidade', a.cidade,
                                        'criado_em', a.criado_em) order by a.criado_em desc)
      from public.anuncios a
     where a.autor_id = v_conta
       and a.tipo = 'vaga'
       and a.status in ('ativo', 'em_analise', 'pausado')
       and a.criado_em > now() - interval '30 days'
  ), '[]'::jsonb);
end
$$;
revoke execute on function public.servidor_whatsapp_vagas_no_ar(text, text) from public;
grant execute on function public.servidor_whatsapp_vagas_no_ar(text, text) to anon, authenticated, service_role;

select privado.migracao_aplicada('20280209120000_toma_pizza_e_vaga_repetida');
