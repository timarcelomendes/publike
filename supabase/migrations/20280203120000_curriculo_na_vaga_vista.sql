-- Vaga vista: o currículo junto na mensagem do WhatsApp (19/12/2026). O link do WhatsApp só leva texto; a mensagem
-- pronta leva o link de uma cópia do currículo (a mesma página /cv/<código> da rota do currículo), guardada como estava
-- na hora de chamar. A pessoa fica sabendo quando a empresa abriu (o aviso 'copia_aberta'), e a página convida a
-- empresa a publicar a vaga grátis. Uma cópia por pessoa e vaga (chamar de novo atualiza o currículo dela).
-- Pode rodar de novo.

create table if not exists privado.curriculos_para_vagas (
  codigo text primary key check (codigo ~ '^[a-z0-9]{10}$'),
  perfil_id uuid not null references public.perfis (id) on delete cascade,
  anuncio_id uuid not null references public.anuncios (id) on delete cascade,
  para text not null check (length(para) between 1 and 140),
  funcao text not null check (length(funcao) between 1 and 140),
  curriculo jsonb not null check (jsonb_typeof(curriculo) = 'object' and length(curriculo::text) <= 20000),
  desligada boolean not null default false,
  aberturas integer not null default 0,
  aberta_em timestamptz,
  ultima_abertura timestamptz,
  criada_em timestamptz not null default now(),
  unique (perfil_id, anuncio_id)
);
create index if not exists curriculos_para_vagas_perfil_idx on privado.curriculos_para_vagas (perfil_id, criada_em desc);
alter table privado.curriculos_para_vagas enable row level security;
revoke all on privado.curriculos_para_vagas from public, anon, authenticated;

-- 1. A cópia para a vaga vista (quem tem conta; até 30 vagas novas por dia) ------------------------------------------

create or replace function public.curriculo_para_a_vaga(p_anuncio uuid, p_curriculo jsonb)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  eu uuid := auth.uid();
  a record;
  v_codigo text;
begin
  if eu is null then
    raise exception 'Entre para mandar o currículo.' using errcode = '42501';
  end if;
  if p_curriculo is null or jsonb_typeof(p_curriculo) <> 'object' or length(p_curriculo::text) > 20000
     or coalesce(btrim(p_curriculo ->> 'nome'), '') = '' then
    raise exception 'Currículo inválido.' using errcode = '22023';
  end if;
  select x.id, x.titulo, x.contratante, x.fonte_handle into a
    from public.anuncios x
   where x.id = p_anuncio and x.tipo = 'vaga' and x.status = 'ativo' and x.fonte_link is not null
     and (x.expira_em is null or x.expira_em > now());
  if not found then
    raise exception 'Esta vaga não está mais no ar.' using errcode = '22023';
  end if;

  select c.codigo into v_codigo from privado.curriculos_para_vagas c where c.perfil_id = eu and c.anuncio_id = a.id;
  if found then
    update privado.curriculos_para_vagas c set curriculo = p_curriculo, desligada = false where c.codigo = v_codigo;
    return v_codigo;
  end if;

  if (select count(*) from privado.curriculos_para_vagas c
       where c.perfil_id = eu and c.criada_em > now() - interval '1 day') >= 30 then
    raise exception 'Você já mandou o currículo para 30 vagas hoje. Amanhã dá para mandar para mais.' using errcode = '54000';
  end if;

  loop
    v_codigo := substr(md5(random()::text || clock_timestamp()::text || eu::text), 1, 10);
    exit when not exists (select 1 from privado.curriculos_para_vagas c where c.codigo = v_codigo)
          and not exists (select 1 from privado.copias_curriculo c where c.codigo = v_codigo);
  end loop;
  insert into privado.curriculos_para_vagas (codigo, perfil_id, anuncio_id, para, funcao, curriculo)
  values (v_codigo, eu, a.id, left(coalesce(nullif(btrim(a.contratante), ''), '@' || a.fonte_handle), 140),
          left(a.titulo, 140), p_curriculo);
  return v_codigo;
end
$$;
revoke execute on function public.curriculo_para_a_vaga(uuid, jsonb) from public, anon;
grant execute on function public.curriculo_para_a_vaga(uuid, jsonb) to authenticated, service_role;

-- 2. Abrir a cópia: /cv/<código> procura também nas cópias para vagas ------------------------------------------------

create or replace function privado.abrir_curriculo_da_vaga(p_codigo text, p_contar boolean)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c privado.curriculos_para_vagas;
begin
  select * into c from privado.curriculos_para_vagas x where x.codigo = p_codigo;
  if not found then
    return null;
  end if;
  if c.desligada then
    return jsonb_build_object('desligada', true, 'origem', 'vaga');
  end if;
  -- a própria pessoa conferindo a cópia não conta
  if p_contar and auth.uid() is distinct from c.perfil_id then
    update privado.curriculos_para_vagas x
       set aberturas = x.aberturas + 1, aberta_em = coalesce(x.aberta_em, now()), ultima_abertura = now()
     where x.codigo = p_codigo;
    if c.aberta_em is null then
      insert into public.notificacoes (destinatario_id, tipo, texto, link)
      values (c.perfil_id, 'copia_aberta',
              'Abriram o currículo que você mandou para a vaga de ' || c.funcao || ' (' || c.para || ').',
              '/anuncio/' || c.anuncio_id);
    end if;
  end if;
  return jsonb_build_object('desligada', false, 'origem', 'vaga', 'para', c.para, 'curriculo', c.curriculo,
                            'funcao', c.funcao, 'criada_em', c.criada_em);
end
$$;
revoke execute on function privado.abrir_curriculo_da_vaga(text, boolean) from public, anon, authenticated;

do $$
declare
  f text;
  velho constant text := E'  select * into c from privado.copias_curriculo x where x.codigo = p_codigo;\n'
                         || E'  if not found then\n    return null;\n  end if;';
  novo constant text := E'  select * into c from privado.copias_curriculo x where x.codigo = p_codigo;\n'
                        || E'  if not found then\n'
                        || E'    -- a cópia mandada para uma vaga vista (migração 20280203120000)\n'
                        || E'    return privado.abrir_curriculo_da_vaga(p_codigo, p_contar);\n  end if;';
  n integer;
begin
  f := pg_get_functiondef('public.abrir_copia_curriculo(text, boolean)'::regprocedure);
  if strpos(f, novo) > 0 then
    return;
  end if;
  n := (length(f) - length(replace(f, velho, ''))) / length(velho);
  if n <> 1 then
    raise exception 'abrir_copia_curriculo mudou: esperava 1 vez o trecho a trocar, achei %', n;
  end if;
  execute replace(f, velho, novo);
end
$$;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280203120000_curriculo_na_vaga_vista');
