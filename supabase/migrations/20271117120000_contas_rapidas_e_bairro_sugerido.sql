-- A bateria de testes da noite de 01/12/2026 (Marcelo: "Faça uma bateria de testes no site e corrija o que for
-- necessário"). Pode rodar de novo.
--
-- 1. "Quem contrata perto" sem estourar o tempo. Nos logs da Vercel de 29/11 a 01/12, a chamada da home e a página
--    /quem-contrata-perto caíram por "statement timeout" (o banco dá 3 s para quem está sem conta). Com o banco frio,
--    public.quantos_contratam lia a tabela de 580 mil empresas da Receita e levava de 1 a 3,3 s por função (média de
--    1,1 s no pg_stat_statements). Agora a conta vem de uma grade pronta (privado.grade_empresas: quantas empresas de
--    cada ramo em cada quadrado de uns 550 m), refeita toda madrugada pelo pg_cron: a conta lê umas centenas de linhas
--    pequenas. A borda do raio é a do centro de cada quadrado, de uns 275 m para mais ou para menos, e o número já
--    aparecia como "cerca de". Sem a grade (antes da primeira volta), a conta de antes.
-- 2. O resumo da Base da Receita fora do site. O robô das filas o recontava a cada 6 horas, mas a conta passa dos 8 s
--    do site: falhava e tentava de novo todo minuto (20 erros seguidos em 01/12, das 22h30 às 22h53), cada tentativa
--    segurando o banco por 8 s. Agora o pg_cron reconta, de hora em hora quando preciso (6 horas ou carga nova), sem
--    esse limite; o robô das filas não reconta mais quando o pg_cron existe.
-- 3. O bairro sugerido no currículo. Na mesma semana, 74 pessoas tentaram salvar o currículo sem o bairro (154 vezes;
--    20 desistiram). Quem pediu vaga pelo WhatsApp já disse o bairro na conversa: public.meu_bairro_sugerido() o
--    devolve para a página já vir com ele (a pessoa confere).

-- 1. A grade ----------------------------------------------------------------------------------------------------------

create table if not exists privado.grade_empresas (
  cnae text not null,
  gx integer not null,
  gy integer not null,
  n integer not null,
  primary key (cnae, gx, gy)
);
alter table privado.grade_empresas enable row level security;
revoke all on privado.grade_empresas from public, anon, authenticated;

create table if not exists privado.grade_empresas_feita (
  id boolean primary key default true check (id),
  feita_em timestamptz not null,
  empresas integer not null
);
alter table privado.grade_empresas_feita enable row level security;
revoke all on privado.grade_empresas_feita from public, anon, authenticated;

-- o lado do quadrado, em graus (~550 m em Goiânia)
create or replace function privado.lado_da_grade()
returns double precision
language sql
immutable
as $$ select 0.005::double precision $$;

-- a mesma regra das contas de antes: ativa, fora o MEI, com ponto no mapa e sem o "sem nome" das associações
create or replace function privado.refazer_grade_empresas()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_lado double precision := privado.lado_da_grade();
  n integer;
begin
  delete from privado.grade_empresas;
  insert into privado.grade_empresas (cnae, gx, gy, n)
  select e.cnae,
         floor(extensions.st_x(e.local::extensions.geometry) / v_lado)::integer,
         floor(extensions.st_y(e.local::extensions.geometry) / v_lado)::integer,
         count(*)::integer
    from privado.empresas_receita e
   where e.situacao = 'ativa' and not e.mei and e.local is not null and e.cnae is not null
     and not (coalesce(e.natureza, '') = '2135' and e.razao_social is null
              and (e.nome = 'Empresa sem nome'
                   or exists (select 1 from privado.ramos_do_publike rr where rr.cnae = e.cnae and rr.nome = e.nome)))
   group by 1, 2, 3;
  select coalesce(sum(g.n), 0)::integer into n from privado.grade_empresas g;
  insert into privado.grade_empresas_feita (id, feita_em, empresas) values (true, now(), n)
  on conflict (id) do update set feita_em = excluded.feita_em, empresas = excluded.empresas;
  return n;
end
$$;
revoke all on function privado.refazer_grade_empresas() from public;

-- quantas empresas dos ramos estão a até p_raio metros, pela grade (null sem a grade)
create or replace function privado.contar_pela_grade(p_lat double precision, p_lng double precision, p_raio double precision,
                                                     p_cnaes text[])
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_lado double precision := privado.lado_da_grade();
  v_dlat double precision := p_raio / 111320.0;
  v_dlng double precision := p_raio / (111320.0 * greatest(cos(radians(p_lat)), 0.2));
  v_cos double precision := cos(radians(p_lat));
  n integer;
begin
  if not exists (select 1 from privado.grade_empresas_feita) then
    return null;
  end if;
  select coalesce(sum(g.n), 0)::integer into n
    from privado.grade_empresas g
   where g.cnae = any (p_cnaes)
     and g.gx between floor((p_lng - v_dlng) / v_lado)::integer and floor((p_lng + v_dlng) / v_lado)::integer
     and g.gy between floor((p_lat - v_dlat) / v_lado)::integer and floor((p_lat + v_dlat) / v_lado)::integer
     -- o centro do quadrado dentro do raio
     and ((((g.gx + 0.5) * v_lado - p_lng) * v_cos * 111320.0) ^ 2
          + (((g.gy + 0.5) * v_lado - p_lat) * 111320.0) ^ 2) <= p_raio ^ 2;
  return n;
end
$$;
revoke all on function privado.contar_pela_grade(double precision, double precision, double precision, text[]) from public;

create or replace function public.quantos_contratam(
  p_lat double precision, p_lng double precision, p_raio_km numeric default 2, p_cbos text[] default '{}'
)
returns table (cbo text, total integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_raio numeric := least(greatest(coalesce(p_raio_km, 2), 0.5), 10);
  v_ponto extensions.geography;
  v_cbo text;
  v_cnaes text[];
  v_n integer;
begin
  if p_lat is null or p_lng is null then
    return;
  end if;
  v_ponto := extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography;
  foreach v_cbo in array coalesce(p_cbos[1:4], '{}') loop
    continue when v_cbo !~ '^[0-9]{6}$';
    select array_agg(r.cnae) into v_cnaes from privado.ramos_da_funcao(v_cbo, 12) r;
    v_n := 0;
    if v_cnaes is not null then
      -- pela grade (rápido); sem ela, a conta na tabela, como antes
      v_n := privado.contar_pela_grade(p_lat, p_lng, (v_raio * 1000)::double precision, v_cnaes);
      if v_n is null then
        select count(*)::integer into v_n
          from privado.empresas_receita e
         where e.cnae = any(v_cnaes) and e.situacao = 'ativa' and not e.mei
           and not (coalesce(e.natureza, '') = '2135' and e.razao_social is null and (e.nome = 'Empresa sem nome' or exists (select 1 from privado.ramos_do_publike rr where rr.cnae = e.cnae and rr.nome = e.nome)))
           and e.local is not null
           and extensions.st_dwithin(e.local, v_ponto, v_raio * 1000);
      end if;
    end if;
    cbo := v_cbo;
    total := v_n;
    return next;
  end loop;
end
$$;
revoke execute on function public.quantos_contratam(double precision, double precision, numeric, text[]) from public;
grant execute on function public.quantos_contratam(double precision, double precision, numeric, text[])
  to anon, authenticated, service_role;

-- 2. O resumo da Receita pelo pg_cron ---------------------------------------------------------------------------------

-- a mesma regra de antes (6 horas, ou uma carga que terminou depois da última conta)
create or replace function privado.resumo_receita_se_preciso()
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_quando timestamptz;
begin
  select r.calculado_em into v_quando from privado.resumo_receita r where r.id;
  if v_quando is not null
     and v_quando > now() - interval '6 hours'
     and not exists (select 1 from privado.cargas_receita c where c.terminou_em >= v_quando) then
    return false;
  end if;
  perform privado.guardar_resumo_receita();
  return true;
end
$$;
revoke all on function privado.resumo_receita_se_preciso() from public;

-- o robô das filas: só reconta sem o pg_cron (o agendamento abaixo)
create or replace function public.servidor_resumo_receita(p_chave text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    return false;
  end if;
  return privado.resumo_receita_se_preciso();
end
$$;
revoke execute on function public.servidor_resumo_receita(text) from public;
grant execute on function public.servidor_resumo_receita(text) to anon, authenticated, service_role;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('publike-resumo-receita', '7 * * * *', 'select privado.resumo_receita_se_preciso()');
    -- 4h20 em Brasília: a grade do "Quem contrata perto"
    perform cron.schedule('publike-grade-empresas', '20 7 * * *', 'select privado.refazer_grade_empresas()');
  end if;
exception
  when others then
    raise notice 'Publike: o resumo da Receita e a grade não foram agendados (%).', sqlerrm;
end
$$;

-- 3. O bairro sugerido no currículo -----------------------------------------------------------------------------------

-- o bairro que a pessoa disse ao pedir vaga pelo WhatsApp (o mais recente), pelo número da conta (o contato, o
-- celular do login ou uma candidatura pela conversa); só na cidade do perfil, quando o perfil tem cidade
create or replace function public.meu_bairro_sugerido()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.bairro
    from privado.whatsapp_procuras p
   where p.bairro is not null
     and char_length(btrim(p.bairro)) between 2 and 80
     and p.conversa in (
       select privado.chave_do_numero(ct.whatsapp) from public.contatos ct
        where ct.perfil_id = auth.uid() and ct.whatsapp is not null
       union
       select privado.chave_do_numero(u.phone) from auth.users u
        where u.id = auth.uid() and coalesce(u.phone, '') <> ''
       union
       select w.conversa from privado.whatsapp_candidaturas w where w.conta_id = auth.uid())
     and (p.cidade is null
          or not exists (select 1 from public.perfis pe where pe.id = auth.uid() and pe.cidade is not null)
          or exists (select 1 from public.perfis pe where pe.id = auth.uid() and pe.cidade = p.cidade))
   order by p.procurada_em desc
   limit 1
$$;
revoke execute on function public.meu_bairro_sugerido() from public, anon;
grant execute on function public.meu_bairro_sugerido() to authenticated, service_role;

notify pgrst, 'reload schema';

-- a primeira grade já sai aqui (o editor de SQL não tem o limite de 8 s)
select privado.refazer_grade_empresas();

select privado.migracao_aplicada('20271117120000_contas_rapidas_e_bairro_sugerido');
