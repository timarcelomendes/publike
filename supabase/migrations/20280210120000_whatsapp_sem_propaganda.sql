-- O WhatsApp do Publike sem propaganda (22/12/2026). A nota do número voltou ao amarelo às 11h07, depois de 20 convites
-- a empresas que nunca falaram com o Publike (religados no Admin em 19/12) e de 24 avisos de vaga nova pelo modelo, fora
-- das 24 horas, em dois dias. Marcelo: "esse whatsapp marketing nao serve no geral".
-- 1. Os convites às empresas e o novo contato: desligados.
-- 2. O aviso de vaga nova sai só dentro das 24 horas da conversa, também com a nota verde. O de fora (pelo modelo)
--    volta só com `avisos_vaga_pelo_modelo`.
-- 3. Sem o aviso de fora das 24 horas, o robô não promete "eu te aviso aqui": a pessoa ouve que é só chamar.
-- 4. As candidaturas que saíram com o currículo (o interesse que esperava por ele), para o robô contar à pessoa. O
--    Matheus se candidatou a Assistente contábil assim em 18/12, e ninguém avisou nem mandou o contato.
-- Rode depois de 20280209150000_aviso_de_vaga_tres_botoes.sql. Pode rodar de novo.

-- 1. -------------------------------------------------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from privado.migracoes_aplicadas m where m.nome = '20280210120000_whatsapp_sem_propaganda') then
    update privado.config_convites_whatsapp x set ligado = false, novo_contato = false, atualizado_em = now() where x.id;
  end if;
end
$$;

-- 2. -------------------------------------------------------------------------------------------------------------------
alter table privado.config_whatsapp add column if not exists avisos_vaga_pelo_modelo boolean not null default false;

do $$
declare
  t text;
  v_onde text := E'   where (not v_freado or u.janela';
begin
  select pg_get_functiondef('public.servidor_avisos_de_vaga_para_mandar(text,integer,boolean)'::regprocedure) into t;
  if strpos(t, 'avisos_vaga_pelo_modelo') > 0 then
    return;
  end if;
  if (length(t) - length(replace(t, v_onde, ''))) / length(v_onde) <> 1 then
    raise exception 'servidor_avisos_de_vaga_para_mandar mudou: %', t;
  end if;
  execute replace(t, v_onde,
                  E'   -- fora das 24 horas (o modelo, marketing), só se a equipe ligar (22/12/2026)\n'
                  || E'   where (u.janela or cfg.avisos_vaga_pelo_modelo)\n'
                  || E'     and (not v_freado or u.janela');
end
$$;

-- 3. -------------------------------------------------------------------------------------------------------------------
do $$
declare
  t text;
  v_onde text := E'or cfg.avisos_vaga_freado_em is not null then';
begin
  select pg_get_functiondef('public.servidor_avisos_de_vaga_ligado(text,text)'::regprocedure) into t;
  if strpos(t, 'avisos_vaga_pelo_modelo') > 0 then
    return;
  end if;
  if (length(t) - length(replace(t, v_onde, ''))) / length(v_onde) <> 1 then
    raise exception 'servidor_avisos_de_vaga_ligado mudou: %', t;
  end if;
  execute replace(t, v_onde, E'or cfg.avisos_vaga_freado_em is not null or not cfg.avisos_vaga_pelo_modelo then');
end
$$;

-- 4. -------------------------------------------------------------------------------------------------------------------
create or replace function public.servidor_candidaturas_do_curriculo(p_chave text, p_perfil uuid)
returns table (id uuid, titulo text, status text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  return query
  select a.id, a.titulo, c.status::text
    from public.curtidas c
    join public.anuncios a on a.id = c.anuncio_id
   where c.perfil_id = p_perfil
     and a.tipo = 'vaga'
     and c.status in ('match', 'pendente')
     and c.interesse_em is null
     -- privado.curriculo_libera_aceites marca a hora em que o interesse virou candidatura
     and c.vale_desde > now() - interval '15 minutes'
     and c.criado_em < c.vale_desde
   order by c.criado_em
   limit 5;
end
$$;
revoke execute on function public.servidor_candidaturas_do_curriculo(text, uuid) from public;
grant execute on function public.servidor_candidaturas_do_curriculo(text, uuid) to anon, authenticated, service_role;

select privado.migracao_aplicada('20280210120000_whatsapp_sem_propaganda');
