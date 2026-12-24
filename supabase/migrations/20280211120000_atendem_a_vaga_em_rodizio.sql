-- "Quem atende e não curtiu" em rodízio (23/12/2026; Marcelo, da conta da Vercel: "Inadmissível esse gasto").
-- Das 8h às 20h, a cada minuto, o robô das filas recebia as mesmas 10 vagas (as mais novas ainda sem aviso, sem nada
-- que dissesse "esta eu já olhei") e, em cada uma, baixava o currículo de todo mundo e refazia a conta. Eram 50 mil
-- leituras dessas por semana: quase todo o processamento da rota na Vercel e a maior parte da saída de dados do banco.
-- As outras vagas da lista nunca chegavam a ser olhadas.
-- Agora cada vaga volta 6 horas depois de olhada (duas vezes por dia, no horário do aviso), a que espera há mais tempo
-- primeiro. O "Mandar agora" do Admin (p_agora) continua olhando todas. Pode rodar de novo.

create table if not exists privado.atendem_conferidas (
  anuncio_id uuid primary key references public.anuncios (id) on delete cascade,
  em timestamptz not null default now()
);
alter table privado.atendem_conferidas enable row level security;
revoke all on privado.atendem_conferidas from public, anon, authenticated;

create or replace function public.servidor_atendem_vagas(
  p_chave text, p_limite integer default 20, p_agora boolean default false
)
returns table (anuncio_id uuid, conta_id uuid, titulo text, minimo integer)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  cfg privado.config_atendem;
  agora_br timestamp := now() at time zone 'America/Sao_Paulo';
begin
  perform privado.exigir_servidor(p_chave);
  select * into cfg from privado.config_atendem where id;
  if not found then
    return;
  end if;
  if not coalesce(p_agora, false) then
    if not cfg.ligado or extract(hour from agora_br) not between 8 and 19 then
      return;
    end if;
  end if;
  return query
  with da_vez as (
    select a.id, a.autor_id, a.titulo, a.criado_em, o.em
      from public.anuncios a
      join public.perfis p on p.id = a.autor_id
      left join privado.atendem_conferidas o on o.anuncio_id = a.id
     where a.tipo = 'vaga' and a.status = 'ativo' and a.expira_em > now()
       and a.criado_em < now() - interval '1 day'
       and p.tipo in ('comercio', 'empresa', 'agencia')
       and (p.suspenso_ate is null or p.suspenso_ate <= now())
       and not exists (select 1 from privado.atendem_avisos v
                        where v.anuncio_id = a.id and v.criado_em > now() - interval '24 hours')
       -- 3 avisos seguidos sem nenhum convite da vaga: para
       and not ((select count(*) from privado.atendem_avisos v where v.anuncio_id = a.id) >= 3
                and not exists (select 1 from public.convites_vaga k
                                 where k.anuncio_id = a.id
                                   and k.criado_em > (select min(x.criado_em) from (
                                                        select v.criado_em from privado.atendem_avisos v
                                                         where v.anuncio_id = a.id
                                                         order by v.criado_em desc limit 3) x)))
       and (coalesce(p_agora, false) or o.em is null or o.em < now() - interval '6 hours')
     order by o.em nulls first, a.criado_em desc
     limit greatest(1, least(coalesce(p_limite, 20), 100))
  ), olhadas as (
    insert into privado.atendem_conferidas as m (anuncio_id, em)
    select d.id, now() from da_vez d
    on conflict on constraint atendem_conferidas_pkey do update set em = excluded.em
  )
  select d.id, d.autor_id, d.titulo, cfg.minimo from da_vez d order by d.em nulls first, d.criado_em desc;
end
$$;

select privado.migracao_aplicada('20280211120000_atendem_a_vaga_em_rodizio');
