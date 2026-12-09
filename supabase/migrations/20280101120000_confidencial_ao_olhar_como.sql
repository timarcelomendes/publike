-- Ver como o dono e a vaga confidencial (09/12/2026; Marcelo: "entrei como pessoa e apareceu o nome da empresa,
-- vendo como dono"). Em Admin › Usuários › Ver como o dono, quem olha continua sendo da moderação, e a vaga
-- confidencial saía com o nome real e o aviso da equipe (migração 20271231120000). Olhando como uma conta, a tela é a
-- dela: a vaga sai como essa conta vê ("Empresa confidencial" para quem procura vaga; o nome, para a empresa dona).

-- a moderação vê o nome da vaga confidencial, menos quando está olhando como outra conta
create or replace function privado.equipe_ve_confidencial()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select public.eh_moderador()), false) and (select privado.conta_olhada()) is null
$$;

grant execute on function privado.equipe_ve_confidencial() to anon, authenticated, service_role;

-- para quem está vendo: a empresa fica escondida (não é quem publicou nem a moderação vendo como ela mesma)
create or replace function privado.empresa_oculta(p_tipo text, p_confidencial boolean, p_autor uuid, p_autor_tipo text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select privado.vaga_confidencial(p_tipo, p_confidencial, p_autor_tipo)
     and p_autor is distinct from (select public.conta_atual())
     and not privado.equipe_ve_confidencial()
$$;

-- o aviso depois do nome, só para a moderação vendo como ela mesma
create or replace function privado.aviso_da_confidencial(p_tipo text, p_confidencial boolean, p_autor uuid,
                                                          p_autor_tipo text)
returns text
language sql
stable
set search_path = ''
as $$
  select case
           when privado.vaga_confidencial(p_tipo, p_confidencial, p_autor_tipo)
                and p_autor is distinct from (select public.conta_atual())
                and privado.equipe_ve_confidencial()
             then ' (confidencial: só a equipe vê o nome)'
           else ''
         end
$$;

select privado.migracao_aplicada('20280101120000_confidencial_ao_olhar_como');
