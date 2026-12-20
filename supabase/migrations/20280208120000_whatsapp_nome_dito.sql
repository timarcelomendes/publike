-- O nome que a pessoa diz no WhatsApp (20/12/2026, Marcelo: "será que perguntar o nome não seria legal"): quando o
-- nome do perfil não serve (emoji, nome de loja, nada), o robô pergunta junto com o que ela faz e o bairro, e guarda
-- aqui. O nome do perfil continua em `nome`; as respostas usam o dito primeiro. Pode rodar de novo.

alter table privado.whatsapp_conversas
  add column if not exists nome_dito text;

alter table privado.whatsapp_conversas drop constraint if exists whatsapp_conversas_nome_dito_check;
alter table privado.whatsapp_conversas
  add constraint whatsapp_conversas_nome_dito_check
    check (nome_dito is null or char_length(nome_dito) between 2 and 40);

create or replace function public.servidor_whatsapp_nome_dito(p_chave text, p_conversa text, p_nome text)
returns boolean
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_nome text := nullif(left(btrim(coalesce(p_nome, '')), 40), '');
begin
  perform privado.exigir_servidor(p_chave);
  if v_nome is null or char_length(v_nome) < 2 then
    return false;
  end if;
  update privado.whatsapp_conversas set nome_dito = v_nome where chave = p_conversa;
  return found;
end;
$$;
revoke execute on function public.servidor_whatsapp_nome_dito(text, text, text) from public;
grant execute on function public.servidor_whatsapp_nome_dito(text, text, text) to anon, authenticated, service_role;

-- a entrada da conversa: o nome dito vale antes do nome do perfil
do $$
declare
  f text;
  velho text := E'''nome'', cv.nome,';
  novo text := E'''nome'', coalesce(cv.nome_dito, cv.nome),';
  n integer;
begin
  f := pg_get_functiondef('public.servidor_whatsapp_conversa_entrada'::regproc);
  if strpos(f, novo) > 0 then
    return;
  end if;
  n := (length(f) - length(replace(f, velho, ''))) / length(velho);
  if n <> 1 then
    raise exception 'servidor_whatsapp_conversa_entrada mudou: esperava 1 vez o trecho a trocar, achei %', n;
  end if;
  execute replace(f, velho, novo);
end
$$;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280208120000_whatsapp_nome_dito');
