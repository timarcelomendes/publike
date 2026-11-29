-- A vaga da candidatura que acabou de sair pela conversa (29/11/2026; Warley se candidatou pelo aviso, mandou o
-- currículo e perguntou "Qual o endereço" e "Que vaga": a IA leu como busca e respondeu "Essas que te mandei são todas
-- as vagas…", duas vezes, e ele saiu dizendo que as vagas eram falsas). Com isto, a pergunta sobre a vaga recebe o
-- título, o bairro e a cidade da vaga, e a situação da candidatura (enviada, a empresa respondeu, a vaga fechou).
-- O endereço exato não sai daqui: vai com o contato, quando a empresa aceita.

create or replace function public.servidor_whatsapp_vaga_da_candidatura(p_chave text, p_conversa text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  w privado.whatsapp_candidaturas;
  a public.anuncios;
  v_status text;
begin
  perform privado.exigir_servidor(p_chave);
  select * into w from privado.whatsapp_candidaturas x
   where x.conversa = p_conversa and x.situacao = 'feita' and x.feita_em > now() - interval '7 days'
   order by x.feita_em desc limit 1;
  if not found then
    return null;
  end if;
  select * into a from public.anuncios x where x.id = w.anuncio_id;
  if not found then
    return null;
  end if;
  if w.conta_id is not null then
    select k.status into v_status from public.curtidas k where k.anuncio_id = a.id and k.perfil_id = w.conta_id;
  end if;
  return jsonb_build_object(
    'id', a.id,
    'titulo', a.titulo,
    'bairro', a.bairro,
    'cidade', a.cidade,
    'aberta', a.status = 'ativo' and a.preenchida_em is null and (a.expira_em is null or a.expira_em > now()),
    'status', v_status);
end
$$;
revoke execute on function public.servidor_whatsapp_vaga_da_candidatura(text, text) from public;
grant execute on function public.servidor_whatsapp_vaga_da_candidatura(text, text) to anon, authenticated, service_role;
