// Tipos do banco, no formato que o `supabase gen types typescript` gera.
// Se mudar a migração, atualize aqui ou gere de novo com a CLI do Supabase:
//   npx supabase gen types typescript --project-id SEU_ID > src/lib/supabase/tipos-banco.ts

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type SemTabela = { [_ in never]: never };

export type Database = {
  public: {
    Tables: {
      entrevistas: {
        Row: {
          id: string;
          anuncio_id: string;
          perfil_id: string;
          quando: string;
          duracao_min: number;
          formato: string;
          local: string | null;
          obs: string | null;
          situacao: string;
          /** migração 20270102120000: os horários para o candidato escolher (situação `escolher`) */
          opcoes?: string[] | null;
          /** migração 20270417120000: a entrevista de um mutirão (a pessoa escolhe o horário em /mutirao/[id]) */
          mutirao_id?: string | null;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: SemTabela;
        Update: SemTabela;
        Relationships: [];
      };
      /** Admin › Novidades (migração 20270122120000): só o admin (service_role); o site lê por novidades_do_publike */
      novidades: {
        Row: {
          id: string;
          titulo: string;
          texto: string;
          link: string | null;
          botao: string | null;
          para: string;
          dia: string;
          publicada: boolean;
          criada_em: string;
          atualizada_em: string;
        };
        Insert: {
          id?: string;
          titulo: string;
          texto: string;
          link?: string | null;
          botao?: string | null;
          para?: string;
          dia?: string;
          publicada?: boolean;
          criada_em?: string;
          atualizada_em?: string;
        };
        Update: {
          titulo?: string;
          texto?: string;
          link?: string | null;
          botao?: string | null;
          para?: string;
          dia?: string;
          publicada?: boolean;
          atualizada_em?: string;
        };
        Relationships: [];
      };
      /** a página de carreiras personalizada (migração 20270117120000): a conta lê a sua; o resto pelas funções */
      paginas_de_vagas: {
        Row: {
          conta_id: string;
          cor: string | null;
          capa: string | null;
          texto: string | null;
          beneficios: string[];
          apelido: string | null;
          /** migração 20270120120000: o título próprio e até 3 fotos (a capa é a primeira) */
          titulo: string | null;
          fotos: string[];
          atualizada_em: string;
        };
        Insert: SemTabela;
        Update: SemTabela;
        Relationships: [];
      };
      /** as Automações personalizadas (migração 20270115120000): só a conta lê; salvar e ligar pelas funções */
      regras: {
        Row: {
          id: string;
          conta_id: string;
          nome: string;
          ligada: boolean;
          ligada_em: string | null;
          vale_em: string;
          anuncio_id: string | null;
          cliente_id: string | null;
          gatilho: Json;
          condicoes: Json;
          acoes: Json;
          modelo: string | null;
          criada_por: string | null;
          criada_em: string;
          atualizada_em: string;
        };
        Insert: SemTabela;
        Update: SemTabela;
        Relationships: [];
      };
      modelos_mensagem: {
        Row: { id: string; autor_id: string; nome: string; texto: string; criado_em: string };
        Insert: { nome: string; texto: string };
        Update: { nome?: string; texto?: string };
        Relationships: [];
      };
      /** finalistas que a agência mostra ao cliente pelo link (só quem publicou a vaga lê) */
      finalistas: {
        Row: {
          id: string;
          anuncio_id: string;
          perfil_id: string;
          parecer: string | null;
          decisao: string | null;
          comentario: string | null;
          quem: string | null;
          decidido_em: string | null;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: SemTabela;
        Update: SemTabela;
        Relationships: [];
      };
      /** colocações da agência: o começo, a taxa e a garantia (só quem publicou a vaga lê) */
      colocacoes: {
        Row: {
          anuncio_id: string;
          perfil_id: string;
          inicio: string;
          taxa: number | null;
          paga: boolean;
          garantia_dias: number;
          saiu_em: string | null;
          nota: string | null;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: SemTabela;
        Update: SemTabela;
        Relationships: [];
      };
      /** candidato de fora: o convite pelo link (só quem convidou lê) */
      convites_candidato: {
        Row: {
          id: string;
          token: string;
          anuncio_id: string;
          autor_id: string;
          nome: string;
          curriculo: Json | null;
          /** migração 20271018120000: "painel" ou "whatsapp" */
          origem?: string;
          criado_em: string;
          expira_em: string;
          cancelado_em: string | null;
          recusado_em: string | null;
          perfil_id: string | null;
          aceito_em: string | null;
        };
        Insert: SemTabela;
        Update: SemTabela;
        Relationships: [];
      };
      /** equipe da agência: quem age pela agência, com o próprio login */
      equipe_agencia: {
        Row: { agencia_id: string; membro_id: string; papel: string; criado_em: string; convidado_por: string | null };
        Insert: SemTabela;
        Update: SemTabela;
        Relationships: [];
      };
      convites_equipe: {
        Row: {
          id: string;
          token: string;
          agencia_id: string;
          papel: string;
          nome: string | null;
          criado_por: string | null;
          criado_em: string;
          expira_em: string;
          cancelado_em: string | null;
          aceito_por: string | null;
          aceito_em: string | null;
        };
        Insert: SemTabela;
        Update: SemTabela;
        Relationships: [];
      };
      atividades_equipe: {
        Row: {
          id: number;
          agencia_id: string;
          membro_id: string | null;
          anuncio_id: string | null;
          perfil_id: string | null;
          texto: string;
          criado_em: string;
        };
        Insert: SemTabela;
        Update: SemTabela;
        Relationships: [];
      };
      conexoes: {
        Row: {
          id: string;
          talento_id: string;
          empresa_id: string;
          pedida_por: string;
          status: string;
          mensagem: string | null;
          criado_em: string;
          respondida_em: string | null;
        };
        Insert: SemTabela;
        Update: SemTabela;
        Relationships: [];
      };
      links_finalistas: {
        Row: {
          anuncio_id: string;
          token: string;
          criado_em: string;
          expira_em: string;
          aberto_em: string | null;
          aberturas: number;
        };
        Insert: SemTabela;
        Update: SemTabela;
        Relationships: [];
      };
      anuncio_visitas: {
        Row: { anuncio_id: string; total: number; atualizado_em: string };
        Insert: SemTabela;
        Update: SemTabela;
        Relationships: [];
      };
      vaga_triagem: {
        Row: { anuncio_id: string; criterios: Json; atualizado_em: string };
        Insert: { anuncio_id: string; criterios: Json; atualizado_em?: string };
        Update: { criterios?: Json; atualizado_em?: string };
        Relationships: [];
      };
      /** clientes das agências (só a agência vê; na vaga aparece só o nome) */
      clientes_agencia: {
        Row: {
          id: string;
          agencia_id: string;
          nome: string;
          cnpj: string | null;
          confidencial: boolean;
          cidade: string | null;
          bairro: string | null;
          cep: string | null;
          endereco: string | null;
          lat: number | null;
          lng: number | null;
          responsavel: string | null;
          telefone: string | null;
          email: string | null;
          nota: string | null;
          arquivado_em: string | null;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          nome: string;
          cnpj?: string | null;
          confidencial?: boolean;
          cidade?: string | null;
          bairro?: string | null;
          cep?: string | null;
          endereco?: string | null;
          lat?: number | null;
          lng?: number | null;
          responsavel?: string | null;
          telefone?: string | null;
          email?: string | null;
          nota?: string | null;
        };
        Update: {
          nome?: string;
          cnpj?: string | null;
          confidencial?: boolean;
          cidade?: string | null;
          bairro?: string | null;
          cep?: string | null;
          endereco?: string | null;
          lat?: number | null;
          lng?: number | null;
          responsavel?: string | null;
          telefone?: string | null;
          email?: string | null;
          nota?: string | null;
          arquivado_em?: string | null;
        };
        Relationships: [];
      };
      perfis: {
        Row: {
          /** as vagas no arquivo para outros sites (migração 20270310120000) */
          vagas_em_outros_sites?: boolean;
          id: string;
          nome: string;
          tipo: string;
          foto: string | null;
          cidade: string;
          bairro: string | null;
          sobre: string | null;
          servicos: string[];
          verificado: boolean;
          criado_em: string;
          atualizado_em: string;
          /** conta suspensa até esta data (banimento = daqui a 100 anos) */
          suspenso_ate: string | null;
          /** só agências: 14 caracteres, sem pontuação (aceita o CNPJ com letras) */
          cnpj: string | null;
        };
        Insert: {
          id: string;
          nome: string;
          tipo?: string;
          foto?: string | null;
          cidade?: string;
          bairro?: string | null;
          sobre?: string | null;
          servicos?: string[];
          cnpj?: string | null;
        };
        Update: {
          vagas_em_outros_sites?: boolean;
          nome?: string;
          tipo?: string;
          foto?: string | null;
          cidade?: string;
          bairro?: string | null;
          sobre?: string | null;
          servicos?: string[];
          cnpj?: string | null;
        };
        Relationships: [];
      };
      contatos: {
        Row: {
          perfil_id: string;
          whatsapp: string | null;
          email: string | null;
          receber_emails: boolean;
          atualizado_em: string;
        };
        Insert: {
          perfil_id: string;
          whatsapp?: string | null;
          email?: string | null;
          receber_emails?: boolean;
        };
        Update: {
          whatsapp?: string | null;
          email?: string | null;
          receber_emails?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "contatos_perfil_id_fkey";
            columns: ["perfil_id"];
            isOneToOne: true;
            referencedRelation: "perfis";
            referencedColumns: ["id"];
          },
        ];
      };
      /** "Eu recomendo": só aparece no perfil depois que a pessoa aprova (oculta e decidida) */
      recomendacoes: {
        Row: {
          id: number;
          profissional_id: string;
          autor_id: string;
          relacao: string;
          texto: string;
          oculta: boolean;
          decidida: boolean;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: Record<PropertyKey, never>;
        Update: Record<PropertyKey, never>;
        Relationships: [];
      };
      seguindo: {
        Row: {
          id: number;
          perfil_id: string;
          alvo_perfil: string | null;
          cidade: string | null;
          bairro: string | null;
          bairro_chave: string | null;
          criado_em: string;
        };
        Insert: Record<PropertyKey, never>;
        Update: Record<PropertyKey, never>;
        Relationships: [];
      };
      /** "Me avise de vagas assim": cada busca com aviso de vaga nova */
      buscas_salvas: {
        Row: {
          id: number;
          perfil_id: string;
          texto: string | null;
          categoria: string | null;
          regime: string | null;
          turno: string | null;
          lat: number;
          lng: number;
          raio_km: number;
          rotulo: string;
          caminho: string;
          criado_em: string;
        };
        Insert: Record<PropertyKey, never>;
        Update: Record<PropertyKey, never>;
        Relationships: [];
      };
      salvas: {
        Row: { perfil_id: string; anuncio_id: string; criado_em: string };
        Insert: { anuncio_id: string };
        Update: Record<PropertyKey, never>;
        Relationships: [];
      };
      dispensas: {
        Row: { perfil_id: string; anuncio_id: string; criado_em: string };
        Insert: { anuncio_id: string };
        Update: Record<PropertyKey, never>;
        Relationships: [];
      };
      /** CEP de casa de quem procura: só a própria pessoa lê; ponto arredondado (~300 m) */
      casas: {
        Row: { perfil_id: string; cep: string; cidade: string; bairro: string; local: unknown; atualizado_em: string };
        Insert: { cep: string; cidade: string; bairro?: string; local: string };
        Update: { cep?: string; cidade?: string; bairro?: string; local?: string };
        Relationships: [];
      };
      preferencias: {
        Row: {
          perfil_id: string;
          procuro: string | null;
          atualizado_em: string;
          home_vista_em: string | null;
          home_marca_em: string | null;
          home_aba: string | null;
          fundo: string;
          fundo_arquivo: string | null;
          home_viu_servicos_em: string | null;
          home_viu_posts_em: string | null;
        };
        Insert: {
          procuro?: string | null;
          home_vista_em?: string | null;
          home_marca_em?: string | null;
          home_aba?: string | null;
          fundo?: string;
          fundo_arquivo?: string | null;
          home_viu_servicos_em?: string | null;
          home_viu_posts_em?: string | null;
        };
        Update: {
          procuro?: string | null;
          home_vista_em?: string | null;
          home_marca_em?: string | null;
          home_aba?: string | null;
          fundo?: string;
          fundo_arquivo?: string | null;
          home_viu_servicos_em?: string | null;
          home_viu_posts_em?: string | null;
        };
        Relationships: [];
      };
      moderadores: {
        Row: { perfil_id: string; criado_em: string };
        Insert: { perfil_id: string };
        Update: { perfil_id?: string };
        Relationships: [];
      };
      anuncios: {
        Row: {
          id: string;
          autor_id: string;
          tipo: string;
          titulo: string;
          descricao: string;
          categoria: string;
          regime: string | null;
          pagamento_valor: number | null;
          pagamento_unidade: string | null;
          beneficios: string | null;
          horario: string | null;
          vagas: number;
          cidade: string;
          bairro: string;
          local: unknown;
          status: string;
          criado_em: string;
          atualizado_em: string;
          expira_em: string;
          busca: unknown;
          nota_moderacao: string | null;
          oficio: string | null;
          fotos: string[];
          atende: string[];
          pede_curriculo: boolean;
          contato_direto: boolean;
          sempre_aberta: boolean;
          /** depois do match: 'ambos' (chat e o contato de quem publicou) ou 'chat' (só o chat do Publike) */
          contato_por: string;
          /** quem pode se candidatar ao estágio (migração 20271120120000; estagio.ts) */
          estagio?: Json | null;
          /** vaga afirmativa: o grupo, declarado com o aceite (migração 20271121120000; exigencias.ts) */
          afirmativa?: string | null;
          /** a natureza da atividade exige o que a vaga diz: a justificativa (a equipe confere) */
          natureza_da_atividade?: string | null;
          dia_a_dia?: string[];
          /** a vaga precisa de alguém para começar logo (migração 20261212) */
          comeca_ja: boolean;
          /** como recebe os candidatos: 'publike' ou 'site' (migração 20270513120000) */
          candidatura?: string;
          /** no site da empresa: o link da vaga lá (só https) */
          link_candidatura?: string | null;
          /** vaga vista no Instagram (migração 20280130120000): o @ da página e o link do post */
          fonte_handle?: string | null;
          fonte_link?: string | null;
          /** migração 20280207120000: o link da vaga no site, além do WhatsApp */
          fonte_site?: string | null;
          /** migração 20280213120000: o e-mail do post e o assunto que ele pede */
          fonte_email?: string | null;
          fonte_assunto?: string | null;
          /** migração 20270112120000: a latitude e a longitude de `local`, geradas ao gravar */
          geo_lat: number | null;
          geo_lng: number | null;
          preenchida_em: string | null;
          prazo_dias: number | null;
          /** vaga de agência: a empresa que contrata (null se confidencial) */
          contratante: string | null;
          contratante_confidencial: boolean;
          /** vaga de agência: o cliente (clientes_agencia), também na confidencial */
          cliente_id: string | null;
          /** CEP e endereço (só comércio, empresa e agência; senão null) */
          cep: string | null;
          endereco: string | null;
          /** o ponto é o endereço exato (senão é uma área de ~500 m) */
          local_exato: boolean;
          /** vaga: fim da faixa salarial (o começo é pagamento_valor) */
          pagamento_ate: number | null;
          /** vaga: paga comissão além do valor */
          comissao: boolean;
          /** vaga: benefícios marcados (BENEFICIOS); os outros ficam em beneficios */
          beneficios_lista: string[];
          escolaridade_minima: string | null;
          /** sem = aceita sem experiência; null = não informado */
          experiencia: string | null;
          cnh: string | null;
          jornada: string | null;
          modelo: string | null;
          /** tambem = também para PCD; exclusiva = só PCD */
          pcd: string | null;
          perguntas: Json;
          beneficios_extras: string[];
          horario_detalhe: Json | null;
          /** ganhos a mais junto do valor: [{ nome, detalhe }] */
          ganhos_extras: Json;
        };
        Insert: {
          /** quem publica (padrão: quem está logado; o admin informa ao publicar em nome da conta) */
          autor_id?: string;
          tipo: string;
          titulo: string;
          descricao: string;
          categoria: string;
          regime?: string | null;
          pagamento_valor?: number | null;
          pagamento_unidade?: string | null;
          beneficios?: string | null;
          horario?: string | null;
          vagas?: number;
          cidade: string;
          bairro: string;
          /** EWKT, por exemplo: SRID=4326;POINT(-49.25 -16.68) */
          local: string;
          oficio?: string | null;
          fotos?: string[];
          atende?: string[];
          pede_curriculo?: boolean;
          contato_direto?: boolean;
          sempre_aberta?: boolean;
          contato_por?: string;
          estagio?: Json | null;
          afirmativa?: string | null;
          natureza_da_atividade?: string | null;
          dia_a_dia?: string[];
          comeca_ja?: boolean;
          prazo_dias?: number | null;
          candidatura?: string;
          link_candidatura?: string | null;
          fonte_handle?: string | null;
          fonte_link?: string | null;
          /** migração 20280207120000: o link da vaga no site, além do WhatsApp */
          fonte_site?: string | null;
          /** migração 20280213120000: o e-mail do post e o assunto que ele pede */
          fonte_email?: string | null;
          fonte_assunto?: string | null;
          preenchida_em?: string | null;
          contratante?: string | null;
          contratante_confidencial?: boolean;
          cliente_id?: string | null;
          cep?: string | null;
          endereco?: string | null;
          /** vaga: fim da faixa salarial (o começo é pagamento_valor) */
          pagamento_ate?: number | null;
          /** vaga: paga comissão além do valor */
          comissao?: boolean;
          /** vaga: benefícios marcados (BENEFICIOS); os outros ficam em beneficios */
          beneficios_lista?: string[];
          escolaridade_minima?: string | null;
          /** sem = aceita sem experiência; null = não informado */
          experiencia?: string | null;
          cnh?: string | null;
          jornada?: string | null;
          modelo?: string | null;
          /** tambem = também para PCD; exclusiva = só PCD */
          pcd?: string | null;
          perguntas?: Json;
          beneficios_extras?: string[];
          horario_detalhe?: Json | null;
          ganhos_extras?: Json;
        };
        Update: {
          titulo?: string;
          descricao?: string;
          categoria?: string;
          regime?: string | null;
          pagamento_valor?: number | null;
          pagamento_unidade?: string | null;
          beneficios?: string | null;
          horario?: string | null;
          vagas?: number;
          cidade?: string;
          bairro?: string;
          local?: string;
          status?: string;
          oficio?: string | null;
          fotos?: string[];
          atende?: string[];
          pede_curriculo?: boolean;
          contato_direto?: boolean;
          sempre_aberta?: boolean;
          contato_por?: string;
          estagio?: Json | null;
          afirmativa?: string | null;
          natureza_da_atividade?: string | null;
          dia_a_dia?: string[];
          comeca_ja?: boolean;
          prazo_dias?: number | null;
          candidatura?: string;
          link_candidatura?: string | null;
          fonte_handle?: string | null;
          fonte_link?: string | null;
          /** migração 20280207120000: o link da vaga no site, além do WhatsApp */
          fonte_site?: string | null;
          /** migração 20280213120000: o e-mail do post e o assunto que ele pede */
          fonte_email?: string | null;
          fonte_assunto?: string | null;
          preenchida_em?: string | null;
          contratante?: string | null;
          contratante_confidencial?: boolean;
          cliente_id?: string | null;
          cep?: string | null;
          endereco?: string | null;
          /** vaga: fim da faixa salarial (o começo é pagamento_valor) */
          pagamento_ate?: number | null;
          /** vaga: paga comissão além do valor */
          comissao?: boolean;
          /** vaga: benefícios marcados (BENEFICIOS); os outros ficam em beneficios */
          beneficios_lista?: string[];
          escolaridade_minima?: string | null;
          /** sem = aceita sem experiência; null = não informado */
          experiencia?: string | null;
          cnh?: string | null;
          jornada?: string | null;
          modelo?: string | null;
          /** tambem = também para PCD; exclusiva = só PCD */
          pcd?: string | null;
          perguntas?: Json;
          beneficios_extras?: string[];
          horario_detalhe?: Json | null;
          ganhos_extras?: Json;
        };
        Relationships: [
          {
            foreignKeyName: "anuncios_autor_id_fkey";
            columns: ["autor_id"];
            isOneToOne: false;
            referencedRelation: "perfis";
            referencedColumns: ["id"];
          },
        ];
      };
      resumos_candidato: {
        Row: {
          anuncio_id: string;
          perfil_id: string;
          curriculo_em: string;
          conteudo: Json;
          modelo: string;
          criado_em: string;
        };
        Insert: {
          anuncio_id: string;
          perfil_id: string;
          curriculo_em: string;
          conteudo: Json;
          modelo: string;
          criado_em?: string;
        };
        Update: { curriculo_em?: string; conteudo?: Json; modelo?: string; criado_em?: string };
        Relationships: [];
      };
      curriculo_visivel: {
        Row: { perfil_id: string; desde: string };
        Insert: { perfil_id: string };
        Update: SemTabela;
        Relationships: [];
      };
      /** quem aparece na aba Talentos da busca (só o resumo, aberto) */
      curriculo_na_vitrine: {
        Row: { perfil_id: string; desde: string };
        Insert: { perfil_id: string };
        Update: SemTabela;
        Relationships: [];
      };
      /** buscas salvas de Talentos (migração 20270308120000) */
      buscas_talentos: {
        Row: {
          id: string;
          conta_id: string;
          nome: string;
          texto: string | null;
          cidade: string | null;
          avisar: boolean;
          avisado_em: string | null;
          criado_em: string;
        };
        Insert: SemTabela;
        Update: { avisar?: boolean };
        Relationships: [];
      };
      convites_vaga: {
        Row: { anuncio_id: string; perfil_id: string; criado_em: string; recado?: string | null };
        Insert: SemTabela;
        Update: SemTabela;
        Relationships: [];
      };
      curriculos: {
        Row: {
          perfil_id: string;
          escolaridade: string | null;
          curso: string | null;
          experiencias: Json;
          cursos: string[];
          cnh: string | null;
          disponibilidade: string[];
          arquivo: string | null;
          /** o que a pessoa faz ("Auxiliar de cozinha") e as habilidades: a vitrine de Talentos */
          titulo: string | null;
          habilidades: string[];
          /** outros estudos: [{ nivel, curso }] */
          estudos: Json;
          /** o que estuda agora (migração 20271120120000; estagio.ts) */
          estudando?: Json | null;
          /** o jeito de trabalhar (migração 20270309120000) */
          jeito?: string[];
          /** o resumo para as empresas que a pessoa escreveu (migração 20270901120000); null: o automático */
          resumo?: string | null;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          perfil_id: string;
          escolaridade?: string | null;
          curso?: string | null;
          experiencias?: Json;
          cursos?: string[];
          cnh?: string | null;
          disponibilidade?: string[];
          arquivo?: string | null;
          titulo?: string | null;
          habilidades?: string[];
          estudos?: Json;
          estudando?: Json | null;
        };
        Update: {
          escolaridade?: string | null;
          curso?: string | null;
          experiencias?: Json;
          cursos?: string[];
          cnh?: string | null;
          disponibilidade?: string[];
          arquivo?: string | null;
          titulo?: string | null;
          habilidades?: string[];
          estudos?: Json;
          estudando?: Json | null;
          jeito?: string[];
        };
        Relationships: [];
      };
      curtidas: {
        Row: {
          anuncio_id: string;
          perfil_id: string;
          mensagem: string | null;
          status: string;
          criado_em: string;
          respondida_em: string | null;
          desfeito_por: string | null;
          desfeito_motivo: string | null;
          desfeito_em: string | null;
          desfeito_futuro: boolean | null;
          respostas: Json;
          aceita_em: string | null;
          reserva_desde: string | null;
          reserva_chamada_em: string | null;
          // interesse sem currículo numa vaga que pede currículo; desde quando vale para o retorno (migração
          // 20271212120000)
          interesse_em: string | null;
          vale_desde: string | null;
        };
        Insert: {
          anuncio_id: string;
          mensagem?: string | null;
          respostas?: Json;
        };
        Update: SemTabela;
        Relationships: [
          {
            foreignKeyName: "curtidas_anuncio_id_fkey";
            columns: ["anuncio_id"];
            isOneToOne: false;
            referencedRelation: "anuncios";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "curtidas_perfil_id_fkey";
            columns: ["perfil_id"];
            isOneToOne: false;
            referencedRelation: "perfis";
            referencedColumns: ["id"];
          },
        ];
      };
      denuncias: {
        Row: {
          id: number;
          anuncio_id: string;
          autor_id: string | null;
          motivo: string;
          detalhes: string | null;
          status: string;
          criado_em: string;
        };
        Insert: {
          anuncio_id: string;
          motivo: string;
          detalhes?: string | null;
        };
        Update: SemTabela;
        Relationships: [];
      };
      config_site: {
        Row: {
          id: boolean;
          emails_ativos: boolean;
          remetente_nome: string;
          responder_para: string | null;
          email_curtida: boolean;
          email_match: boolean;
          email_moderacao: boolean;
          email_conta: boolean;
          /** e-mail de boas-vindas para quem cria a conta */
          email_boas_vindas: boolean;
          /** 20261119120000: vagas e talentos que combinam, toda semana */
          combinam_semana?: boolean;
          /** 20270130120000: "Volte a contratar", para as empresas sem vaga no ar */
          reativar_empresas?: boolean;
          avisos_para: string[];
          aviso_denuncia: boolean;
          aviso_cadastro: boolean;
          aviso_retirado: boolean;
          /** aviso para a equipe quando publicar vaga ou salvar currículo falha (sem a migração: undefined) */
          aviso_falha?: boolean;
          ia_moderacao: boolean;
          ia_melhorar_texto: boolean;
          ia_resumo: boolean;
          ia_modelo: string;
          /** {funcionalidade: modelo} (20270208120000) */
          ia_modelos?: Json;
          /** {uso: {ligado, modelo}} (migração 20270907120000) */
          ia_usos?: Json;
          ia_apelido?: string | null;
          /** com a escolhida sem chave, sem créditos ou fora do ar, usa o par na outra IA (migração 20261201120000) */
          ia_reserva?: boolean;
          /** a IA procura notícias sobre trabalho (rascunhos para o admin aprovar) */
          ia_noticias?: boolean;
          noticias_ultima_busca?: string | null;
          noticias_ultimo_erro?: string | null;
          email_logo: boolean;
          email_logo_url: string | null;
          chat_ativo: boolean;
          atualizado_em: string;
          atualizado_por: string | null;
          /** 20270403120000: as metas do Painel do admin e o e-mail de segunda (sem a migração, não vêm) */
          metas?: Json;
          numeros_semana?: boolean;
        };
        Insert: SemTabela;
        Update: { ia_noticias?: boolean };
        Relationships: [];
      };
      notificacoes: {
        Row: {
          id: number;
          destinatario_id: string;
          tipo: string;
          anuncio_id: string | null;
          texto: string;
          lida: boolean;
          criado_em: string;
          ator_id: string | null;
          /** o recado do aviso (Força, no ar, não publicado) */
          recado_id: string | null;
          /** o link do comunicado da equipe (migração 20261129120000; antes dela, não vem) */
          link?: string | null;
        };
        Insert: SemTabela;
        Update: { lida?: boolean };
        Relationships: [];
      };
      /** a conversa de duas contas (só pelas funções) */
      conversas: {
        Row: {
          id: string;
          conta_a: string;
          conta_b: string;
          criado_em: string;
        };
        Insert: SemTabela;
        Update: SemTabela;
        Relationships: [];
      };
      mensagens: {
        Row: {
          id: number;
          /** a conversa da dupla (uma por pessoa) */
          conversa_id: string | null;
          /** a vaga de onde a mensagem veio (null: mandada direto na conversa) */
          anuncio_id: string | null;
          perfil_id: string | null;
          autor_id: string;
          texto: string;
          criado_em: string;
          lida_em: string | null;
          anexo: string | null;
          anexo_nome: string | null;
          /** o Publike mandou em nome de quem publicou (as perguntas do match) */
          automatica: boolean;
          /** a pergunta do match: {chave, rotulo, opcoes, resposta} */
          pergunta: Json | null;
          /** a entrevista da mensagem, com a situação (migração 20270206120000) */
          entrevista: Json | null;
          /** o aviso de golpe: "pagamento" e/ou "documento", na mensagem de quem contrata (migração 20271124120000) */
          alerta: string[] | null;
        };
        Insert: SemTabela;
        Update: SemTabela;
        Relationships: [];
      };
      /** convites às empresas (só o admin, com service_role) */
      /** acesso pelo link (WhatsApp): só o admin (service_role) cria; a página usa as funções */
      acessos_conta: {
        Row: {
          token: string;
          perfil_id: string;
          criado_em: string;
          expira_em: string;
          usado_em: string | null;
          email: string | null;
        };
        Insert: { token: string; perfil_id: string };
        Update: SemTabela;
        Relationships: [];
      };
      convites: {
        Row: {
          id: string;
          nome: string;
          tipo: string;
          vagas: string[];
          whatsapp: string[];
          telefones: string[];
          email: string | null;
          observacao: string | null;
          status: string;
          nota: string | null;
          enviada_em: string | null;
          enviada_por: string | null;
          indicada_por: string | null;
          indicacoes: number;
          usuario_id: string | null;
          criado_em: string;
          atualizado_em: string;
          token: string;
          rascunho: Json | null;
          origem: string | null;
          aceite_em: string | null;
          anuncio_id: string | null;
          cnpj_receita: string | null;
          /** a página de vagas da empresa e a mensagem escolhida (migração 20270724120000) */
          link_vagas: string | null;
          mensagem: string | null;
          /** o último contato e o motivo que a empresa deu (migração 20270810120000) */
          contato_em: string | null;
          contato_motivo: string | null;
          /** a vaga nova da empresa que já estava na lista (migração 20271110120000) */
          vaga_nova_em?: string | null;
        };
        Insert: {
          nome: string;
          tipo?: string;
          vagas?: string[];
          whatsapp?: string[];
          telefones?: string[];
          email?: string | null;
          observacao?: string | null;
          rascunho?: Json | null;
          origem?: string | null;
          cnpj_receita?: string | null;
          status?: string;
          enviada_em?: string | null;
          enviada_por?: string | null;
          link_vagas?: string | null;
        };
        Update: {
          status?: string;
          nota?: string | null;
          // o contato corrigido à mão (Admin › Convites › Ajustar contato)
          email?: string | null;
          whatsapp?: string[];
          telefones?: string[];
          enviada_em?: string | null;
          enviada_por?: string | null;
          usuario_id?: string | null;
          anuncio_id?: string | null;
          aceite_em?: string | null;
          link_vagas?: string | null;
          mensagem?: string | null;
          contato_em?: string | null;
          contato_motivo?: string | null;
          // a vaga nova da empresa que já estava na lista (migração 20271110120000)
          rascunho?: Json | null;
          vagas?: string[];
          vaga_nova_em?: string | null;
        };
        Relationships: [];
      };
      /** notícias: o site lê só as aprovadas que já chegaram no horário (RLS) */
      noticias: {
        Row: {
          id: string;
          slug: string;
          titulo: string;
          resumo: string;
          corpo: string;
          pratico: string | null;
          tema: string;
          cidade: string | null;
          fonte_nome: string;
          fonte_url: string;
          fonte_data: string | null;
          status: string;
          publicar_em: string | null;
          criado_em: string;
          atualizado_em: string;
          foto_url: string | null;
          foto_autor: string | null;
          foto_autor_url: string | null;
          foto_link: string | null;
          foto_alt: string | null;
          foto_fonte: string | null;
          foto_licenca: string | null;
          foto_licenca_url: string | null;
        };
        Insert: SemTabela;
        Update: {
          titulo?: string;
          resumo?: string;
          corpo?: string;
          pratico?: string | null;
          tema?: string;
          cidade?: string | null;
          status?: string;
          publicar_em?: string | null;
        };
        Relationships: [];
      };
      banners: {
        Row: {
          id: string;
          titulo: string;
          texto: string | null;
          botao: string;
          acao: string;
          link: string | null;
          publico: string;
          repetir_dias: number | null;
          ativo: boolean;
          inicio: string | null;
          fim: string | null;
          paginas: string[];
          atraso_segundos: number;
          busca_da_area: boolean;
          /** a imagem no alto da janela (Storage, pasta banners; migração 20261213) */
          imagem: string | null;
          /** para quem (migração 20261214) */
          tipos_conta: string[];
          categorias: string[];
          curriculo: "com" | "sem" | null;
          cidades: string[];
          conta_ate_dias: number | null;
          so_contas: boolean;
          /** "janela", "cartao" (o cartão Do Publike na lista e na linha do tempo; migração 20270118) ou "destaque" (no alto
           * da inicial, no computador; migração 20270123) */
          formato: "janela" | "cartao" | "destaque" | "topo";
          formatos: string[] | null;
          /** também em /novidades (migração 20270118) */
          em_novidades: boolean;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          titulo: string;
          texto?: string | null;
          botao: string;
          acao: string;
          link?: string | null;
          publico?: string;
          repetir_dias?: number | null;
          ativo?: boolean;
          inicio?: string | null;
          fim?: string | null;
          paginas?: string[];
          atraso_segundos?: number;
          busca_da_area?: boolean;
          imagem?: string | null;
          tipos_conta?: string[];
          categorias?: string[];
          curriculo?: "com" | "sem" | null;
          cidades?: string[];
          conta_ate_dias?: number | null;
          so_contas?: boolean;
          formato?: "janela" | "cartao" | "destaque" | "topo";
          formatos?: string[] | null;
          em_novidades?: boolean;
        };
        Update: {
          titulo?: string;
          texto?: string | null;
          botao?: string;
          acao?: string;
          link?: string | null;
          publico?: string;
          repetir_dias?: number | null;
          ativo?: boolean;
          inicio?: string | null;
          fim?: string | null;
          paginas?: string[];
          atraso_segundos?: number;
          busca_da_area?: boolean;
          imagem?: string | null;
          tipos_conta?: string[];
          categorias?: string[];
          curriculo?: "com" | "sem" | null;
          cidades?: string[];
          conta_ate_dias?: number | null;
          so_contas?: boolean;
          formato?: "janela" | "cartao" | "destaque" | "topo";
          formatos?: string[] | null;
          em_novidades?: boolean;
        };
        Relationships: [];
      };
      banners_contas: {
        Row: { banner_id: string; perfil_id: string };
        Insert: { banner_id: string; perfil_id: string };
        Update: { banner_id?: string; perfil_id?: string };
        Relationships: [];
      };
      banners_vistos: {
        Row: { banner_id: string; pessoa_id: string; visto_em: string; clicou: boolean };
        Insert: SemTabela;
        Update: SemTabela;
        Relationships: [];
      };
      banner_numeros: {
        Row: { banner_id: string; dia: string; vistos: number; cliques: number; fechados: number };
        Insert: SemTabela;
        Update: SemTabela;
        Relationships: [];
      };
    };
    Views: SemTabela;
    Functions: {
      /** migração 20270117120000: a página de carreiras da conta (liberada, vagas publicadas, a personalização) */
      minha_pagina_de_vagas: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      novidades_do_publike: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          titulo: string;
          texto: string | null;
          botao: string;
          acao: string;
          link: string | null;
          imagem: string | null;
          quando: string;
          /** migração 20270122120000: todos, pessoas ou empresas */
          para?: string;
        }[];
      };
      pagina_de_vagas_publica: {
        Args: { p_conta: string };
        Returns: {
          cor: string | null;
          capa: string | null;
          texto: string | null;
          beneficios: string[];
          apelido: string | null;
          /** migração 20270120120000 */
          titulo: string | null;
          fotos: string[];
          /** migração 20270301120000 */
          chamada?: string | null;
          subchamada?: string | null;
          destaques?: string[] | null;
        }[];
      };
      salvar_banner_e_destaques: {
        Args: { p_chamada: string | null; p_subchamada: string | null; p_destaques: string[] };
        Returns: undefined;
      };
      conta_do_apelido: {
        Args: { p_apelido: string };
        Returns: string | null;
      };
      admin_pagina_de_vagas: {
        Args: { p_conta: string };
        Returns: Json;
      };
      admin_liberar_pagina_de_vagas: {
        Args: { p_conta: string; p_liberar: boolean };
        Returns: undefined;
      };
      salvar_pagina_de_vagas: {
        Args: {
          p_cor: string | null;
          p_titulo: string | null;
          p_fotos: string[];
          p_texto: string | null;
          p_beneficios: string[];
          p_apelido: string | null;
        };
        Returns: undefined;
      };
      buscar_anuncios: {
        Args: {
          p_lat?: number;
          p_lng?: number;
          p_raio_km?: number;
          p_tipo?: string | null;
          p_categoria?: string | null;
          p_regime?: string | null;
          p_texto?: string | null;
          p_ordem?: string;
          p_limite?: number;
          p_cidade?: string | null;
          p_bairro?: string | null;
          p_bairros_regiao?: string[] | null;
          p_regiao?: string | null;
          p_por_distancia?: boolean;
        };
        Returns: {
          id: string;
          tipo: string;
          titulo: string;
          categoria: string;
          regime: string | null;
          pagamento_valor: number | null;
          pagamento_unidade: string | null;
          beneficios: string | null;
          cidade: string;
          bairro: string;
          lat: number;
          lng: number;
          distancia_km: number;
          criado_em: string;
          autor_id: string;
          autor_nome: string;
          autor_tipo: string;
          autor_verificado: boolean;
          minha_curtida: string | null;
          /** 0 = no bairro de quem busca, 1 = na região (ou atende a região), 2 = na cidade, 3 = o resto */
          prioridade: number;
          oficio: string | null;
          /** primeira foto de trabalho (serviço) */
          foto: string | null;
          /** média das avaliações publicadas do profissional (só serviço) */
          autor_nota: number | null;
          autor_avaliacoes: number;
          /** vaga: fim da faixa salarial */
          pagamento_ate: number | null;
          comissao: boolean;
          /** 'site': a candidatura é no site da empresa (migração 20270513120000; antes dela, não vem) */
          candidatura?: string;
        }[];
      };
      obter_anuncio: {
        Args: { p_id: string };
        Returns: {
          id: string;
          autor_id: string;
          tipo: string;
          titulo: string;
          descricao: string;
          categoria: string;
          regime: string | null;
          pagamento_valor: number | null;
          pagamento_unidade: string | null;
          beneficios: string | null;
          horario: string | null;
          vagas: number;
          cidade: string;
          bairro: string;
          lat: number;
          lng: number;
          status: string;
          criado_em: string;
          atualizado_em: string;
          expira_em: string;
          autor_nome: string;
          autor_tipo: string;
          autor_foto: string | null;
          autor_verificado: boolean;
          autor_desde: string;
          minha_curtida: string | null;
          minha_mensagem: string | null;
          oficio: string | null;
          fotos: string[];
          atende: string[];
          pede_curriculo: boolean;
          contratante: string | null;
          contratante_confidencial: boolean;
          /** CNPJ de quem publicou, quando é agência */
          autor_cnpj: string | null;
          cep: string | null;
          endereco: string | null;
          local_exato: boolean;
          /** vaga: fim da faixa salarial (o começo é pagamento_valor) */
          pagamento_ate: number | null;
          /** vaga: paga comissão além do valor */
          comissao: boolean;
          /** vaga: benefícios marcados (BENEFICIOS); os outros ficam em beneficios */
          beneficios_lista: string[];
          escolaridade_minima: string | null;
          /** sem = aceita sem experiência; null = não informado */
          experiencia: string | null;
          cnh: string | null;
          jornada: string | null;
          modelo: string | null;
          /** tambem = também para PCD; exclusiva = só PCD */
          pcd: string | null;
          perguntas: Json;
          beneficios_extras: string[];
          horario_detalhe: Json | null;
          minhas_respostas: Json | null;
          contato_direto: boolean;
          preenchida_em: string | null;
          prazo_dias: number | null;
          ganhos_extras: Json;
          /** 'publike' ou 'site' (migração 20270513120000; antes dela, não vem) */
          candidatura?: string;
          /** no site da empresa: o link da vaga lá */
          link_candidatura?: string | null;
          /** quem pode se candidatar ao estágio (migração 20271120120000) */
          estagio?: Json | null;
          afirmativa?: string | null;
          natureza_da_atividade?: string | null;
        }[];
      };
      meus_anuncios: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string;
          tipo: string;
          titulo: string;
          categoria: string;
          regime: string | null;
          pagamento_valor: number | null;
          pagamento_unidade: string | null;
          beneficios: string | null;
          cidade: string;
          bairro: string;
          status: string;
          criado_em: string;
          expira_em: string;
          curtidas_total: number;
          curtidas_novas: number;
          matches: number;
        }[];
      };
      interessados: {
        Args: { p_anuncio: string };
        Returns: {
          perfil_id: string;
          nome: string;
          tipo: string;
          foto: string | null;
          cidade: string;
          bairro: string | null;
          sobre: string | null;
          servicos: string[];
          verificado: boolean;
          membro_desde: string;
          mensagem: string | null;
          status: string;
          curtido_em: string;
          whatsapp: string | null;
          email: string | null;
        }[];
      };
      etapas_dos_candidatos: {
        Args: { p_anuncio: string };
        Returns: { perfil_id: string; etapa: string; nota: string | null; atualizado_em: string }[];
      };
      bloquear_pessoa: {
        Args: { p_outro: string; p_bloquear: boolean };
        Returns: undefined;
      };
      minha_intencao: {
        Args: Record<PropertyKey, never>;
        Returns: string | null;
      };
      salvar_intencao: {
        Args: { p_intencao: string };
        Returns: undefined;
      };
      /** os passos dos candidatos da vaga (migração 20270228120000) */
      trilha_da_vaga: {
        Args: { p_anuncio: string };
        Returns: { perfil_id: string; o_que: string; em: string }[];
      };
      /** a reputação da conta (migração 20270227120000) */
      minha_reputacao: {
        Args: Record<PropertyKey, never>;
        Returns: {
          curtidas: number;
          responde: number | null;
          base_resposta: number;
          horas: number | null;
          acompanha: number | null;
          base_acompanha: number;
          retorno: number | null;
          base_retorno: number;
          melhor_responde: number | null;
          melhor_rapidez: number | null;
          melhor_acompanha: number | null;
          melhor_retorno: number | null;
          comparadas: number;
        }[];
      };
      servidor_reputacao: {
        Args: { p_chave: string; p_contas: string[] };
        Returns: ({
          conta_id: string;
          curtidas: number;
          responde: number | null;
          base_resposta: number;
          horas: number | null;
          acompanha: number | null;
          base_acompanha: number;
          retorno: number | null;
          base_retorno: number;
          melhor_responde: number | null;
          melhor_rapidez: number | null;
          melhor_acompanha: number | null;
          melhor_retorno: number | null;
          comparadas: number;
        })[];
      };
      curtidas_das_vagas: {
        Args: { p_ids: string[] };
        Returns: { anuncio_id: string; curtidas: number | null; matches?: number | null; ultima: string }[];
      };
      // as visitas das vagas sem curtir, no cartão da linha (20280131120000_visitas_na_linha)
      visitas_das_vagas: {
        Args: { p_ids: string[] };
        Returns: {
          anuncio_id: string;
          visitas: number;
          ultima_em: string;
          chamaram: number;
          pelo_whatsapp: boolean;
        }[];
      };
      meus_modos: {
        Args: Record<PropertyKey, never>;
        Returns: string[] | null;
      };
      // os avisos por tipo (20261120120000_avisos_por_tipo)
      meus_avisos_desligados: { Args: Record<PropertyKey, never>; Returns: { grupo: string; canal: string }[] };
      mudar_aviso: { Args: { p_grupo: string; p_canal: string; p_ligado: boolean }; Returns: undefined };
      mudar_receber_emails: { Args: { p_ligado: boolean }; Returns: undefined };
      sair_dos_avisos: { Args: { p_chave: string; p_grupo?: string | null }; Returns: string | null };
      salvar_meus_modos: {
        Args: { p_modos: string[] };
        Returns: string[];
      };
      // quem tem vaga publicada contrata (migração 20270627120000)
      tenho_vaga_publicada: { Args: Record<PropertyKey, never>; Returns: boolean };
      admin_situacao_push: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_marcar_empresa_avisada: { Args: { p_conta: string; p_pessoas?: number }; Returns: string };
      admin_empresas_avisadas: {
        Args: { p_contas: string[] };
        Returns: { conta_id: string; avisada_em: string; pessoas: number }[];
      };
      posso_ver_painel_no_site: { Args: Record<PropertyKey, never>; Returns: boolean };
      minhas_telas_do_admin: { Args: Record<PropertyKey, never>; Returns: string[] };
      registrar_aviso_csp: { Args: { p_diretiva: string; p_bloqueado: string; p_pagina: string }; Returns: undefined };
      admin_avisos_csp: {
        Args: { p_limite?: number };
        Returns: { diretiva: string; bloqueado: string; pagina: string; vezes: number; primeira: string; ultima: string }[];
      };
      admin_limpar_avisos_csp: { Args: Record<PropertyKey, never>; Returns: undefined };
      admin_telas_do_admin: {
        Args: Record<PropertyKey, never>;
        Returns: { rota: string; somente_publike: boolean; mudado_em: string }[];
      };
      admin_marcar_tela: { Args: { p_rota: string; p_somente: boolean }; Returns: undefined };
      painel_no_site: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_contas_painel_no_site: {
        Args: Record<PropertyKey, never>;
        Returns: {
          usuario_id: string;
          email: string;
          nome: string | null;
          liberado: boolean;
          liberado_em: string | null;
          ultimo_acesso: string | null;
        }[];
      };
      admin_liberar_painel_no_site: { Args: { p_usuario: string; p_liberar: boolean }; Returns: undefined };
      admin_liberar_copiloto: { Args: { p_conta: string; p_liberar: boolean }; Returns: undefined };
      admin_liberar_testes: { Args: { p_conta: string; p_liberar: boolean }; Returns: undefined };
      /** migração 20270108120000: etapas próprias e horários livres */
      /** migração 20270113120000: o rastro das contas apagadas */
      admin_conta_apagada: { Args: { p_id: string }; Returns: Json };
      admin_contas_apagadas: { Args: { p_dias?: number }; Returns: Json[] };
      /** migração 20270111120000: mais automações */
      salvar_regras_automacao: { Args: { p_anuncio: string; p_regras: Json }; Returns: undefined };
      salvar_regra: { Args: { p_id: string | null; p_regra: Json }; Returns: string };
      ligar_regra: { Args: { p_id: string; p_ligar: boolean }; Returns: undefined };
      apagar_regra: { Args: { p_id: string }; Returns: undefined };
      regra_rodar_agora: { Args: { p_id: string }; Returns: number };
      regras_feitas_da_vaga: { Args: { p_anuncio: string; p_perfil?: string | null }; Returns: Json };
      regra_marcar_desfeita: { Args: { p_feita: number }; Returns: Json };
      regras_previa_dados: { Args: { p_anuncios: string[] }; Returns: Json };
      regras_agiram: { Args: Record<string, never>; Returns: Json };
      copiar_automacoes: { Args: { p_anuncio: string }; Returns: number };
      usar_automacoes_nas_novas: { Args: { p_anuncio: string; p_usar: boolean }; Returns: undefined };
      automacao_anotar_horarios: { Args: { p_anuncio: string; p_perfil: string }; Returns: boolean };
      /** migração 20270110120000: a proposta */
      fazer_proposta: { Args: { p_anuncio: string; p_perfil: string; p_dados: Json }; Returns: string };
      cancelar_proposta: { Args: { p_anuncio: string; p_perfil: string }; Returns: undefined };
      propostas_da_vaga: { Args: { p_anuncio: string }; Returns: Json[] };
      minha_proposta: { Args: { p_anuncio: string }; Returns: Json };
      responder_proposta: { Args: { p_anuncio: string; p_aceitar: boolean; p_motivo?: string }; Returns: string };
      /** migração 20270109120000: as automações e os números */
      automacoes_da_vaga: { Args: { p_anuncio: string }; Returns: Json };
      salvar_automacoes: {
        Args: { p_anuncio: string; p_dispensar: boolean; p_mensagens: Json; p_parado_dias: number | null };
        Returns: undefined;
      };
      automacao_mensagem_ao_mover: {
        Args: { p_anuncio: string; p_perfis: string[]; p_etapa: string };
        Returns: number;
      };
      servidor_automacoes_parados: { Args: { p_chave: string; p_agora?: string }; Returns: number };
      numeros_do_processo: {
        Args: { p_dias?: number | null };
        Returns: {
          anuncio_id: string;
          titulo: string;
          status: string;
          criado_em: string;
          candidatos: number;
          respondidos: number;
          analise: number;
          entrevista: number;
          contratados: number;
          nao_seguiu: number;
          horas_resposta: number | null;
          dias_entrevista: number | null;
          dias_contratar: number | null;
        }[];
      };
      numeros_origem: {
        Args: { p_dias?: number | null; p_anuncio?: string | null };
        Returns: { origem: string; candidatos: number; entrevista: number; contratados: number }[];
      };
      etapas_proprias: { Args: Record<string, never>; Returns: Json };
      salvar_etapas_proprias: { Args: { p_etapas: Json }; Returns: undefined };
      marcar_subetapa: { Args: { p_anuncio: string; p_perfis: string[]; p_subetapa: string | null }; Returns: number };
      onde_esta_desde: {
        Args: { p_anuncio: string };
        Returns: { perfil_id: string; subetapa: string | null; desde: string }[];
      };
      meus_horarios_livres: { Args: Record<string, never>; Returns: Json };
      salvar_horarios_livres: { Args: { p_faixas: Json }; Returns: undefined };
      horarios_ocupados: { Args: { p_dias?: number }; Returns: { inicio: string; fim: string }[] };
      /** migração 20270107120000: a avaliação em time */
      ficha_avaliacao: { Args: { p_anuncio: string }; Returns: Json };
      salvar_ficha_avaliacao: { Args: { p_anuncio: string; p_competencias: string[] }; Returns: undefined };
      avaliar_candidato: {
        Args: {
          p_anuncio: string;
          p_perfil: string;
          p_notas: Json;
          p_recomendacao: string;
          p_comentario?: string | null;
        };
        Returns: undefined;
      };
      avaliacoes_do_candidato: { Args: { p_anuncio: string; p_perfil: string }; Returns: Json };
      avaliacoes_time_da_vaga: {
        Args: { p_anuncio: string };
        Returns: {
          perfil_id: string;
          total: number;
          avaliei: boolean;
          media: number | null;
          seguir: number | null;
          talvez: number | null;
          nao_seguir: number | null;
        }[];
      };
      avaliar_pelo_link: {
        Args: {
          p_token: string;
          p_id: string;
          p_quem: string;
          p_notas: Json;
          p_recomendacao: string;
          p_comentario?: string | null;
        };
        Returns: string;
      };
      /** migração 20270106120000: a entrevista ao vivo */
      entrevista_para_entrar: { Args: { p_id: string }; Returns: Json };
      entrevista_guardar_sala: { Args: { p_id: string; p_sala: string }; Returns: undefined };
      /** migração 20270105120000: a entrevista gravada */
      video_config: { Args: { p_anuncio: string }; Returns: Json };
      video_salvar_config: {
        Args: {
          p_anuncio: string;
          p_perguntas: string[];
          p_segundos: number;
          p_segunda_chance: boolean;
          p_aceita_texto: boolean;
          p_pedir_a_todos: boolean;
        };
        Returns: undefined;
      };
      video_pedir: { Args: { p_anuncio: string; p_perfis: string[] }; Returns: number };
      video_da_vaga: {
        Args: { p_anuncio: string };
        Returns: {
          id: string;
          perfil_id: string;
          situacao: string;
          pedida_em: string;
          prazo: string;
          enviada_em: string | null;
          resumo: Json | null;
          videos_apagados: boolean;
          cancelada_em?: string | null;
        }[];
      };
      video_da_entrevista: { Args: { p_id: string }; Returns: Json };
      video_minha: { Args: { p_anuncio: string }; Returns: Json };
      video_ver_pergunta: { Args: { p_id: string; p_pergunta: string }; Returns: string };
      video_registrar: {
        Args: { p_id: string; p_pergunta: string; p_caminho: string; p_duracao: number };
        Returns: string | null;
      };
      video_responder_texto: { Args: { p_id: string; p_pergunta: string; p_texto: string }; Returns: string | null };
      video_enviar: { Args: { p_id: string }; Returns: string[] };
      video_apagar: { Args: { p_id: string }; Returns: string[] };
      video_cancelar: { Args: { p_id: string }; Returns: string[] };
      video_vencidos: { Args: { p_limite?: number }; Returns: { entrevista_id: string; caminho: string }[] };
      video_marcar_apagados: { Args: { p_ids: string[] }; Returns: undefined };
      servidor_video_guardar_ia: {
        Args: { p_chave: string; p_id: string; p_transcricoes: Json; p_resumo: Json | null };
        Returns: undefined;
      };
      servidor_video_prazos: { Args: { p_chave: string; p_agora?: string }; Returns: number };
      /** migração 20270104120000 */
      admin_liberar_video: { Args: { p_conta: string; p_liberar: boolean }; Returns: undefined };
      admin_liberar_automacoes: { Args: { p_conta: string; p_liberar: boolean }; Returns: undefined };
      video_liberado: { Args: Record<string, never>; Returns: boolean };
      admin_recursos_da_conta: { Args: { p_conta: string }; Returns: Json };
      admin_experimentos: {
        Args: Record<string, never>;
        Returns: {
          conta_id: string;
          nome: string;
          tipo: string;
          recurso: string;
          inicio: string;
          fim: string;
          quer_continuar_em: string | null;
          ativo: boolean;
        }[];
      };
      admin_corrigir_nome: { Args: { p_usuario: string; p_nome: string }; Returns: string };
      /** o admin muda o tipo da conta e o CNPJ (migração 20270320120000) */
      admin_mudar_tipo_e_cnpj: { Args: { p_usuario: string; p_tipo: string; p_cnpj: string | null }; Returns: Json };
      admin_avaliacoes_modelos: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          tipo: string;
          area: string | null;
          titulo: string;
          publicado: boolean;
          questoes: number;
          vagas: number;
          pedidas: number;
          feitas: number;
          media: number | null;
        }[];
      };
      admin_avaliacao_modelo: { Args: { p_modelo: string }; Returns: Json };
      admin_publicar_avaliacao: { Args: { p_modelo: string; p_publicado: boolean }; Returns: undefined };
      admin_avaliacoes_uso: { Args: Record<string, never>; Returns: Json };
      admin_copiloto_contas: {
        Args: Record<string, never>;
        Returns: {
          conta_id: string;
          nome: string;
          tipo: string;
          liberado_em: string;
          vagas: number;
          leituras_30d: number;
          convites_30d: number;
        }[];
      };
      admin_emails_por_dia: {
        Args: { p_dias?: number };
        Returns: { dia: string; enviados: number; falharam: number; na_fila: number }[];
      };
      admin_aparelho_do_usuario: {
        Args: { p_usuario: string };
        Returns: { navegador: string; app: boolean; quando: string }[];
      };
      admin_presenca: { Args: Record<string, never>; Returns: Json };
      admin_metricas_produto: { Args: Record<string, never>; Returns: Json };
      admin_tempo_paginas: { Args: Record<string, never>; Returns: Json };
      admin_empresas_resumo: { Args: Record<string, never>; Returns: Json };
      admin_empresas: {
        Args: { p_busca?: string | null; p_filtro?: string; p_limite?: number; p_pagina?: number };
        Returns: Json;
      };
      admin_empresas_repetidas: { Args: { p_limite?: number }; Returns: Json };
      admin_empresa_juntar: { Args: { p_de: number; p_para: number }; Returns: string };
      admin_empresa_tipo: { Args: { p_id: number; p_tipo: string }; Returns: undefined };
      admin_empresa_nome: { Args: { p_id: number; p_nome: string }; Returns: string };
      admin_empresa_ligar_perfil: { Args: { p_id: number; p_perfil: string | null }; Returns: string | null };
      admin_empresas_diferentes: { Args: { p_a: number; p_b: number }; Returns: undefined };
      admin_empresas_contas_para_ligar: { Args: Record<string, never>; Returns: Json };
      admin_empresa_conta_dispensar: { Args: { p_perfil: string; p_empresa: number }; Returns: undefined };
      admin_empresas_para_ia: {
        Args: { p_limite?: number };
        Returns: { id: number; nome: string; pessoas: number; com_conta: boolean }[];
      };
      admin_contar_comunicado: { Args: { p_publico: string; p_link?: string | null }; Returns: number };
      admin_enviar_comunicado: {
        Args: { p_publico: string; p_texto: string; p_link?: string | null };
        Returns: number;
      };
      admin_comunicados: {
        Args: { p_limite?: number };
        Returns: {
          id: number;
          publico: string;
          texto: string;
          link: string | null;
          total: number;
          criado_em: string;
        }[];
      };
      admin_numeros_teste_app: {
        Args: { p_dias?: number };
        Returns: { evento: string; origem: string; total: number; hoje: number }[];
      };
      /** migração 20270119120000: quem já abriu pelo app Android */
      admin_contas_no_app: {
        Args: Record<PropertyKey, never>;
        Returns: {
          conta_id: string;
          nome: string | null;
          tipo: string | null;
          email: string | null;
          primeiro_em: string;
          ultimo_em: string;
          vezes: number;
        }[];
      };
      admin_creditos_email: {
        Args: Record<string, never>;
        Returns: {
          emails: number;
          total: number | null;
          vence_em: string | null;
          contado_em: string;
          enviados: number;
        }[];
      };
      admin_salvar_creditos_email: {
        Args: { p_emails: number; p_total: number | null; p_vence_em: string | null };
        Returns: undefined;
      };
      salvar_inscricao_push: {
        Args: { p_endpoint: string; p_p256dh: string; p_auth: string; p_navegador?: string | null };
        Returns: undefined;
      };
      remover_inscricao_push: { Args: { p_endpoint: string }; Returns: undefined };
      servidor_pegar_push: {
        Args: { p_chave: string; p_limite?: number };
        Returns: {
          id: number;
          tipo: string;
          texto: string;
          anuncio_id: string | null;
          ator_id: string | null;
          recado_id: string | null;
          conta_id: string;
          inscricoes: Json;
        }[];
      };
      servidor_marcar_push: {
        Args: { p_chave: string; p_id: number; p_ok: boolean; p_erro?: string | null };
        Returns: undefined;
      };
      servidor_inscricao_expirada: { Args: { p_chave: string; p_endpoint: string }; Returns: undefined };
      servidor_liberar_contatos_parados: { Args: { p_chave: string }; Returns: number };
      servidor_lembrar_respostas: { Args: { p_chave: string }; Returns: Json };
      admin_ligar_combinam: { Args: { p_ligado: boolean }; Returns: undefined };
      servidor_combinam_situacao: {
        Args: { p_chave: string };
        Returns: { ligado: boolean; semana: string; pode: boolean }[];
      };
      servidor_combinam_vagas: {
        Args: { p_chave: string; p_dias?: number };
        Returns: {
          id: string;
          autor_id: string;
          autor_nome: string;
          titulo: string;
          descricao: string;
          escolaridade_minima: string | null;
          experiencia: string | null;
          cnh: string | null;
          cidade: string;
          bairro: string | null;
          jornada: string | null;
          horario_detalhe: Json | null;
          horario: string | null;
          criado_em: string;
          regime: string | null;
          estagio: Json | null;
        }[];
      };
      servidor_combinam_pessoas: {
        Args: { p_chave: string; p_semana: string; p_limite?: number };
        Returns: { perfil_id: string; cidade: string | null; bairro: string | null; curriculo: Json; ja: string[] }[];
      };
      servidor_combinam_empresas: {
        Args: { p_chave: string; p_semana: string; p_limite?: number };
        Returns: { perfil_id: string; vagas: Json | null; ja: string[] }[];
      };
      servidor_combinam_talentos: {
        Args: { p_chave: string };
        Returns: { perfil_id: string; nome: string; cidade: string | null; bairro: string | null; curriculo: Json }[];
      };
      servidor_combinam_registrar: {
        Args: {
          p_chave: string;
          p_semana: string;
          p_conta: string;
          p_tipo: string;
          p_ids: string[];
          p_texto: string;
          p_dados: Json;
        };
        Returns: boolean;
      };
      /** 20270130120000: "Volte a contratar" (as empresas sem vaga no ar) */
      admin_ligar_reativar: { Args: { p_ligado: boolean }; Returns: undefined };
      /** 20270201120000: todos os e-mails em Admin › E-mails */
      admin_ligar_email: { Args: { p_modelo: string; p_ligado: boolean }; Returns: undefined };
      admin_intervalo_email: { Args: { p_modelo: string; p_minutos: number | null }; Returns: undefined };
      admin_email_ligado: { Args: { p_modelo: string }; Returns: boolean };
      admin_registrar_email_direto: {
        Args: { p_modelo: string; p_para: string; p_usuario?: string | null };
        Returns: undefined;
      };
      admin_parametros_email: { Args: Record<string, never>; Returns: Json };
      servidor_parametros_email: { Args: { p_chave: string }; Returns: Json };
      admin_salvar_parametros_email: {
        Args: {
          p_por_dia: number;
          p_semana_dia: number;
          p_semana_hora: number;
          p_reativar_sem_vaga_dias: number;
          p_reativar_janela_dias: number;
          p_reativar_intervalo_dias: number;
          p_reativar_max_seguidos: number;
          p_reativar_minimo_talentos: number;
        };
        Returns: undefined;
      };
      admin_emails_catalogo: {
        Args: Record<string, never>;
        Returns: {
          chave: string;
          grupo: string;
          ordem: number;
          nome: string;
          descricao: string;
          assunto: string;
          ligado: boolean;
          intervalo_min: number | null;
          enviados_7: number;
          enviados_30: number;
          falhas_30: number;
          cancelados_30: number;
          na_fila: number;
          ultimo: string | null;
        }[];
      };
      servidor_reativar_situacao: { Args: { p_chave: string }; Returns: boolean };
      admin_metricas_crescimento: { Args: Record<string, never>; Returns: Json };
      /** 20270131120000: o salário do mercado (Novo Caged) */
      servidor_salarios_salvar: {
        Args: { p_chave: string; p_de: string; p_ate: string; p_linhas: Json };
        Returns: number;
      };
      servidor_salarios_situacao: { Args: { p_chave: string }; Returns: Json };
      servidor_empresas_situacao: { Args: { p_chave: string }; Returns: Json };
      servidor_empresas_lote: { Args: { p_chave: string; p_mes: string; p_linhas: Json }; Returns: number };
      servidor_empresas_meis: { Args: { p_chave: string; p_mes: string; p_linhas: Json }; Returns: number };
      servidor_ramos_nomes: { Args: { p_chave: string; p_linhas: Json }; Returns: number };
      servidor_ramos_salvar: { Args: { p_chave: string; p_linhas: Json }; Returns: number };
      servidor_empresas_fim: { Args: { p_chave: string; p_mes: string; p_resumo: Json }; Returns: Json };
      admin_empresas_receita: { Args: Record<string, never>; Returns: Json };
      admin_convites_com_conta: { Args: Record<string, never>; Returns: Json };
      servidor_whatsapp_resposta_automatica: {
        Args: { p_chave: string; p_conversa: string; p_wamid: string | null };
        Returns: undefined;
      };
      servidor_agradecimentos_de_publicacao: {
        Args: { p_chave: string; p_limite?: number; p_agora?: boolean };
        Returns: {
          id: string;
          conversa: string;
          numero: string;
          nome: string | null;
          anuncio_id: string | null;
          titulo: string | null;
          vagas: number;
          candidatos: number;
        }[];
      };
      servidor_agradecimento_mandado: { Args: { p_chave: string; p_id: string; p_falhou: string | null }; Returns: undefined };
      admin_agenda_receita: { Args: Record<string, never>; Returns: Json };
      admin_agenda_receita_salvar: { Args: { p_dias: number[]; p_pausada: boolean }; Returns: undefined };
      admin_receita_pedir: { Args: { p_refazer: boolean; p_cancelar?: boolean }; Returns: undefined };
      contato_do_lugar: { Args: { p_cnpj: string }; Returns: Json };
      demonstrar_interesse: { Args: { p_cnpj: string }; Returns: Json };
      abriu_perto_do_ponto: {
        Args: { p_lat: number; p_lng: number; p_cbos: string[]; p_dias?: number; p_limite?: number };
        Returns: {
          cnpj: string;
          nome: string;
          ramo: string | null;
          bairro: string | null;
          cidade: string;
          abertura: string;
          distancia_m: number;
          cbo: string;
        }[];
      };
      servidor_numeros_do_mes_receita: { Args: { p_chave: string; p_mes?: string | null }; Returns: Json };
      servidor_rascunhos_receita: { Args: { p_chave: string; p_mes: string; p_itens: Json }; Returns: number };
      sair_dos_convites: { Args: { p_token: string }; Returns: Json };
      admin_receita_sem_convite: { Args: { p_cnpj: string }; Returns: boolean };
      admin_divulgar_contatos: {
        Args: { p_publico: string; p_cidade?: string | null; p_mostrar?: string; p_limite?: number; p_pagina?: number };
        Returns: Json;
      };
      admin_divulgar_convites: {
        Args: { p_mostrar?: string; p_limite?: number; p_pagina?: number };
        Returns: Json;
      };
      admin_divulgar_limite: {
        Args: { p_mostrar?: string; p_limite?: number; p_pagina?: number };
        Returns: Json;
      };
      admin_divulgar_marcar: { Args: { p_cnpj: string; p_publico: string; p_mandado?: boolean }; Returns: string | null };
      abriu_perto_de_mim: {
        Args: { p_cbos: string[]; p_dias?: number; p_limite?: number };
        Returns: {
          cnpj: string;
          nome: string;
          ramo: string | null;
          bairro: string | null;
          cidade: string;
          abertura: string;
          distancia_m: number;
          cbo: string;
        }[];
      };
      servidor_abriu_perto: { Args: { p_chave: string; p_pessoas: Json }; Returns: Json };
      servidor_perguntar_rotas: { Args: { p_chave: string; p_limite?: number }; Returns: number };
      responder_rota_curriculo: { Args: { p_rota: string; p_resposta: string }; Returns: boolean };
      admin_numeros_do_mes_receita: { Args: { p_mes?: string | null }; Returns: Json };
      admin_numeros_da_rota: { Args: Record<string, never>; Returns: Json };
      admin_rascunhos_receita: { Args: { p_itens: Json }; Returns: number };
      lugares_da_rota: {
        Args: { p_cbo: string; p_lat: number; p_lng: number; p_raio_km?: number; p_limite?: number };
        Returns: {
          cnpj: string;
          nome: string;
          ramo: string | null;
          cnae: string | null;
          endereco: string | null;
          bairro: string | null;
          cidade: string;
          lat: number;
          lng: number;
          distancia_m: number;
          /** migração 20270622120000: a data de abertura na Receita (o selo "Lugar novo") */
          aberta_em: string | null;
          /** a empresa (o mesmo CNPJ básico) tem conta no Publike */
          no_publike: boolean;
          /** quantos lugares há no raio (a lista vem cortada em 30 sem conta e 100 com conta) */
          total: number;
        }[];
      };
      /** migração 20270624120000: quantos lugares a até X km costumam contratar cada função (até 4), para a home */
      meu_bairro_sugerido: { Args: Record<string, never>; Returns: string | null };
      quantos_contratam: {
        Args: { p_lat: number; p_lng: number; p_raio_km?: number; p_cbos?: string[] };
        Returns: { cbo: string; total: number }[];
      };
      criar_rota_curriculo: {
        Args: {
          p_cbo: string;
          p_funcao: string;
          p_lat: number;
          p_lng: number;
          p_raio_km: number;
          p_cnpjs: string[];
          p_curriculo: Json;
        };
        Returns: Json;
      };
      minha_rota_curriculo: { Args: { p_rota: string }; Returns: Json };
      minhas_rotas_curriculo: { Args: Record<string, never>; Returns: Json };
      mudar_copia_curriculo: {
        Args: { p_codigo: string; p_entregue?: boolean | null; p_desligada?: boolean | null };
        Returns: boolean;
      };
      abrir_copia_curriculo: { Args: { p_codigo: string; p_contar?: boolean }; Returns: Json };
      // Admin › Curtidas: o WhatsApp das vagas vistas (20280204120000_vistas_nas_curtidas)
      moderacao_idas_as_vagas_vistas: { Args: { p_desde?: string | null }; Returns: Json };
      // a cópia do currículo para a vaga vista (20280203120000_curriculo_na_vaga_vista)
      curriculo_para_a_vaga: { Args: { p_anuncio: string; p_curriculo: Json }; Returns: string };
      admin_lista_receita: {
        Args: {
          p_lista: string;
          p_cidade?: string | null;
          p_cnaes?: string[] | null;
          p_dias?: number | null;
          p_limite?: number;
          p_pagina?: number;
        };
        Returns: Json;
      };
      buscar_empresas_receita: {
        Args: { p_texto: string; p_limite?: number };
        Returns: {
          cnpj: string;
          nome: string;
          razao_social: string | null;
          cnae: string | null;
          ramo: string | null;
          agencia: boolean;
          matriz: boolean;
          mei: boolean;
          logradouro: string | null;
          numero: string | null;
          complemento: string | null;
          bairro: string | null;
          cep: string | null;
          cidade: string;
          uf: string;
          lat: number | null;
          lng: number | null;
          precisao: string | null;
          data_abertura: string | null;
        }[];
      };
      funcoes_do_ramo: {
        Args: { p_cnae: string; p_regiao?: string; p_limite?: number };
        Returns: {
          cbo: string;
          contratacoes: number;
          p25: number | null;
          p50: number | null;
          p75: number | null;
          regiao: string | null;
        }[];
      };
      admin_salarios_salvar: { Args: { p_de: string; p_ate: string; p_linhas: Json }; Returns: number };
      admin_salarios_situacao: { Args: Record<string, never>; Returns: Json };
      admin_salarios_de: {
        Args: { p_cbos: string[] };
        Returns: {
          regiao: string;
          cbo: string;
          de: string;
          ate: string;
          n: number;
          p25: number;
          p50: number;
          p75: number;
        }[];
      };
      media_da_funcao_no_publike: {
        Args: { p_cbo: string; p_cidades: string[]; p_sem_autor?: string | null };
        Returns: { n: number; media: number | null }[];
      };
      servidor_vagas_do_mercado: {
        Args: { p_chave: string; p_dias?: number };
        Returns: {
          id: string;
          autor_id: string;
          titulo: string;
          descricao: string;
          escolaridade_minima: string | null;
          experiencia: string | null;
          cnh: string | null;
          cidade: string;
          bairro: string | null;
          jornada: string | null;
          horario_detalhe: Json | null;
          horario: string | null;
          pagamento_valor: number | null;
          pagamento_unidade: string | null;
          cbo: string | null;
          criado_em: string;
          no_ar: boolean;
          regime: string | null;
          estagio: Json | null;
        }[];
      };
      definir_funcao_da_vaga: { Args: { p_anuncio: string; p_cbo: string | null }; Returns: undefined };
      funcoes_das_vagas: {
        Args: { p_ids: string[] };
        Returns: { anuncio_id: string; cbo: string; origem: string }[];
      };
      // a vaga que saiu do ar leva para as parecidas (migração 20270427120000)
      destino_do_anuncio_fora_do_ar: {
        Args: { p_id: string };
        Returns: { tipo: string; cidade: string; categoria: string | null; cbo: string | null }[];
      };
      servidor_vagas_sem_funcao: {
        Args: { p_chave: string; p_limite?: number; p_com_contexto?: boolean };
        Returns: { id: string; titulo: string; descricao: string | null }[];
      };
      servidor_definir_funcao: {
        Args: { p_chave: string; p_anuncio: string; p_cbo: string | null; p_origem: string; p_contexto?: boolean };
        Returns: undefined;
      };
      funcoes_das_experiencias: {
        Args: { p_chaves: string[] };
        Returns: { chave: string; cbo: string }[];
      };
      servidor_curriculos_para_ler: {
        Args: { p_chave: string; p_limite?: number };
        Returns: { perfil_id: string; atualizado_em: string; experiencias: Json }[];
      };
      servidor_guardar_funcoes_das_experiencias: {
        Args: { p_chave: string; p_linhas: Json };
        Returns: undefined;
      };
      servidor_marcar_curriculo_lido: {
        Args: { p_chave: string; p_perfil: string; p_em: string };
        Returns: undefined;
      };
      servidor_contar_uso_da_ia: {
        Args: {
          p_chave: string;
          p_funcionalidade: string;
          p_modelo: string;
          p_falhou?: boolean;
          p_entrada?: number;
          p_saida?: number;
          p_buscas?: number;
        };
        Returns: undefined;
      };
      admin_avisar_liberacao: {
        Args: { p_conta: string; p_funcionalidade: string };
        Returns: boolean;
      };
      servidor_avisar_liberacoes: {
        Args: { p_chave: string };
        Returns: number;
      };
      servidor_talentos_mudados: {
        Args: { p_chave: string; p_limite?: number };
        Returns: {
          perfil_id: string;
          nome: string;
          cidade: string | null;
          bairro: string | null;
          curriculo: Json;
          atualizado_em: string;
        }[];
      };
      servidor_talentos_lidos_ate: {
        Args: { p_chave: string; p_ate: string };
        Returns: undefined;
      };
      servidor_contas_com_vagas: {
        Args: { p_chave: string };
        Returns: { conta_id: string; vagas: Json; ja: string[] | null }[];
      };
      servidor_avisar_talento: {
        Args: { p_chave: string; p_conta: string; p_anuncio: string; p_perfil: string; p_texto: string };
        Returns: boolean;
      };
      // os toques nos botões de contato (migração 20270219120000)
      admin_contatos_das_curtidas: {
        Args: { p_anuncios: string[] };
        Returns: { anuncio_id: string; perfil_id: string; lado: string; canal: string; em: string }[];
      };
      admin_ultimos_acessos: {
        Args: { p_ids: string[] };
        Returns: { id: string; ultimo_acesso: string | null }[];
      };
      /** o currículo das pessoas sem currículo em Admin › Usuários (migração 20270503120000) */
      admin_curriculo_das_contas: {
        Args: { p_ids: string[] };
        Returns: { perfil_id: string; curtidas: number; matches: number; lembretes: number; lembrete_em: string | null }[];
      };
      /** de cada semana de contas novas de quem procura, quantas fizeram o currículo (migração 20270503120000) */
      admin_curriculos_por_semana: { Args: { p_semanas?: number }; Returns: Json };
      admin_uso_da_ia: {
        Args: { p_dias?: number };
        Returns: {
          funcionalidade: string;
          modelo: string;
          chamadas: number;
          falhas: number;
          tokens_entrada: number;
          tokens_saida: number;
          buscas: number;
        }[];
      };
      servidor_funcao_guardada: {
        Args: { p_chave: string; p_titulo: string };
        Returns: { cbo: string | null; origem: string }[];
      };
      servidor_guardar_funcao: {
        Args: { p_chave: string; p_titulo: string; p_cbo: string | null; p_origem: string };
        Returns: undefined;
      };
      // a consulta de salários (migração 20270218120000)
      // a pergunta do match ao entrar (20270220120000_pergunta_do_match_ao_entrar.sql)
      match_para_perguntar: { Args: Record<string, never>; Returns: Json };
      marcar_match_perguntado: { Args: { p_anuncio: string }; Returns: undefined };
      salarios_da_conta: { Args: Record<string, never>; Returns: Json };
      consultar_salario: { Args: { p_cbo: string }; Returns: Json };
      consulta_de_salario: { Args: { p_cbo: string; p_cidades: string[] }; Returns: Json };
      experiencias_da_vitrine: { Args: { p_cidades: string[] }; Returns: { perfil_id: string; experiencias: Json }[] };
      servidor_creditos_salario: { Args: { p_chave: string }; Returns: number };
      // avisar o Google das vagas (20270222120000_google_vagas.sql)
      servidor_vagas_para_o_google: {
        Args: { p_chave: string; p_limite?: number };
        Returns: { anuncio_id: string; no_ar: boolean }[];
      };
      servidor_vaga_avisada_ao_google: {
        Args: { p_chave: string; p_anuncio: string; p_no_ar: boolean };
        Returns: undefined;
      };
      // o IndexNow (migração 20270426120000)
      servidor_anuncios_para_indexnow: {
        Args: { p_chave: string; p_limite?: number };
        Returns: { anuncio_id: string; no_ar: boolean }[];
      };
      servidor_anuncios_avisados_ao_indexnow: { Args: { p_chave: string; p_itens: Json }; Returns: undefined };
      // o impulso automático do Publike (migração 20270428120000)
      servidor_impulsos_automaticos: { Args: { p_chave: string }; Returns: number };
      // a conta do Google Ads de um impulso de antes (migração 20270429120000)
      servidor_impulso_conta: { Args: { p_chave: string; p_id: string; p_conta: string }; Returns: undefined };
      // a campanha do cliente: várias vagas numa campanha só (migração 20270430120000)
      servidor_campanhas_para_cuidar: { Args: { p_chave: string }; Returns: Json };
      servidor_campanha_criada: { Args: { p_chave: string; p_id: string; p_ids: Json }; Returns: undefined };
      servidor_campanha_orcamento: { Args: { p_chave: string; p_id: string; p_verba: number }; Returns: undefined };
      servidor_campanha_encerrada: { Args: { p_chave: string; p_id: string }; Returns: undefined };
      servidor_campanha_erro: { Args: { p_chave: string; p_id: string; p_erro: string }; Returns: Json };
      salario_da_funcao: {
        Args: { p_cbo: string; p_regiao?: string };
        Returns: {
          regiao: string;
          cbo: string;
          de: string;
          ate: string;
          n: number;
          p25: number;
          p50: number;
          p75: number;
        }[];
      };
      servidor_resumo_das_vagas: {
        Args: { p_chave: string; p_contas: string[] };
        Returns: {
          conta_id: string;
          anuncio_id: string;
          titulo: string;
          visitas: number;
          curtidas: number;
          esperando: number;
          movimento: boolean;
        }[];
      };
      servidor_reativar_empresas: {
        Args: { p_chave: string; p_semana: string; p_limite?: number };
        Returns: { perfil_id: string; vagas: Json | null; ja: string[] }[];
      };
      admin_mandar_mensagem_equipe: {
        Args: { p_conta: string; p_assunto: string; p_texto: string; p_email: boolean };
        Returns: { id: number; email_id: number | null };
      };
      admin_mensagens_equipe: {
        Args: { p_conta: string };
        Returns: {
          id: number;
          assunto: string;
          texto: string;
          por_email: boolean;
          criado_em: string;
          lida_em: string | null;
          /** a partir de 20261111120000_resposta_da_equipe */
          respostas?: Json;
        }[];
      };
      admin_respostas_equipe: {
        Args: { p_limite?: number };
        Returns: {
          id: number;
          conta_id: string;
          nome: string | null;
          assunto: string;
          texto: string;
          criado_em: string;
        }[];
      };
      admin_ver_respostas_equipe: { Args: { p_conta: string }; Returns: undefined };
      minhas_mensagens_equipe: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: number;
          assunto: string;
          texto: string;
          criado_em: string;
          lida_em: string | null;
          /** a partir de 20261111120000_resposta_da_equipe */
          respostas?: Json;
        }[];
      };
      ler_mensagens_equipe: { Args: Record<PropertyKey, never>; Returns: undefined };
      responder_mensagem_equipe: { Args: { p_mensagem: number; p_texto: string }; Returns: number };
      registrar_motivo_encerramento: {
        Args: { p_anuncio: string; p_motivo: string; p_detalhe?: string | null };
        Returns: undefined;
      };
      registrar_passo_publicar: {
        Args: { p_passo: number };
        Returns: undefined;
      };
      admin_funil_publicar: {
        Args: { p_dias?: number };
        Returns: { passo: number; total: number }[];
      };
      /** o funil de quem chega sem conta (migração 20270124120000) */
      registrar_funil_visitante: {
        Args: { p_evento: string };
        Returns: undefined;
      };
      admin_funil_visitante: {
        Args: { p_dias?: number };
        Returns: { etapa: string; total: number }[];
      };
      admin_portas_de_entrada: {
        Args: { p_dias?: number };
        Returns: { porta: string; visitantes: number; ficaram: number; entraram: number }[];
      };
      admin_motivos_encerramento: {
        Args: { p_dias?: number };
        Returns: { tipo: string; motivo: string; total: number; ultimo: string }[];
      };
      meu_responsavel: {
        Args: Record<PropertyKey, never>;
        Returns: { responsavel: string; mostrar: boolean }[];
      };
      salvar_meu_responsavel: {
        Args: { p_responsavel: string; p_mostrar: boolean };
        Returns: undefined;
      };
      meus_bloqueios: {
        Args: Record<PropertyKey, never>;
        Returns: { outro_id: string; eu_bloqueei: boolean; me_bloqueou: boolean }[];
      };
      seguir_perfil: { Args: { p_perfil: string }; Returns: undefined };
      contar_banner: { Args: { p_banner: string; p_evento: string }; Returns: undefined };
      servidor_avisar_noticias: { Args: { p_chave: string }; Returns: number };
      contar_teste_app: { Args: { p_evento: string; p_origem: string }; Returns: undefined };
      contar_tempo: { Args: { p_pagina: string; p_de: number; p_ate: number }; Returns: undefined };
      /** a velocidade de verdade (migração 20270709120000) */
      registrar_velocidade: {
        Args: {
          p_visita: string;
          p_pagina: string;
          p_celular: boolean;
          p_conexao: string | null;
          p_navegacao: string | null;
          p_medidas: Json;
        };
        Returns: undefined;
      };
      admin_velocidade: { Args: { p_dias?: number }; Returns: Json };
      empresas_sugeridas: { Args: { p_texto: string }; Returns: { nome: string; com_conta: boolean }[] };
      empresas_do_curriculo: {
        Args: { p_nomes: string[] };
        Returns: { pedido: string; perfil_id: string; nome: string; foto_url: string | null }[];
      };
      marcar_online: { Args: { p_ip: string; p_navegador: string; p_caminho?: string | null }; Returns: undefined };
      marcar_aparelho: { Args: { p_navegador: string; p_app?: boolean }; Returns: undefined };
      marcar_banner_visto: { Args: { p_banner: string; p_clicou?: boolean }; Returns: undefined };
      registrar_visita: { Args: { p_perfil: string; p_onde: string; p_anuncio?: string | null }; Returns: undefined };
      quem_viu_meu_perfil: {
        Args: { p_dias?: number };
        Returns: {
          visitante_id: string | null;
          nome: string | null;
          tipo: string;
          foto: string | null;
          cidade: string | null;
          bairro: string | null;
          verificado: boolean;
          titulo: string | null;
          curriculo_aberto: boolean;
          onde: string;
          anuncio_id: string | null;
          anuncio_titulo: string | null;
          ultima: string;
          vezes: number;
        }[];
      };
      resumo_das_visitas: {
        Args: Record<PropertyKey, never>;
        Returns: { semana: number; semana_passada: number; novas: number; anonimas: number }[];
      };
      marcar_visitas_vistas: { Args: Record<PropertyKey, never>; Returns: undefined };
      minhas_opcoes_de_visitas: {
        Args: Record<PropertyKey, never>;
        Returns: { avisar: boolean; sem_aparecer: boolean }[];
      };
      mudar_opcoes_de_visitas: { Args: { p_avisar: boolean; p_sem_aparecer: boolean }; Returns: undefined };
      minhas_candidaturas_vistas: {
        Args: Record<PropertyKey, never>;
        Returns: { anuncio_id: string; vista_em: string }[];
      };
      salvar_busca: {
        Args: {
          p_texto: string | null;
          p_categoria: string | null;
          p_regime: string | null;
          p_turno: string | null;
          p_lat: number;
          p_lng: number;
          p_raio_km: number;
          p_rotulo: string;
          p_caminho: string;
        };
        Returns: number;
      };
      /** a parte das curtidas que cada um responde (0 a 1) e a mediana em horas; só com 5 curtidas ou mais */
      moderacao_curtidas: { Args: { p_desde: string | null }; Returns: Json };
      resposta_de_quem_publica: {
        Args: { p_autores: string[] };
        Returns: {
          autor_id: string;
          taxa: number;
          horas: number | null;
          automaticas?: number;
          diretas?: number;
          parado?: boolean | null;
          te_taxa?: number | null;
          te_respostas?: number | null;
        }[];
      };
      seguir_bairro: { Args: { p_cidade: string; p_bairro: string }; Returns: undefined };
      recomendar: { Args: { p_profissional: string; p_relacao: string; p_texto: string }; Returns: undefined };
      mostrar_recomendacao: { Args: { p_id: number; p_mostrar: boolean }; Returns: undefined };
      recomendacoes_do_perfil: {
        Args: { p_perfil: string };
        Returns: {
          id: number;
          autor_id: string;
          autor_nome: string;
          autor_foto: string | null;
          relacao: string;
          texto: string;
          oculta: boolean;
          decidida: boolean;
          criado_em: string;
        }[];
      };
      registrar_aceite: { Args: { p_versao: string }; Returns: undefined };
      /** quem está logado ainda não aceitou esta versão das regras (conta criada pela equipe) */
      aceite_pendente: { Args: { p_versao: string }; Returns: boolean };
      servidor_noticias_contexto: { Args: { p_chave: string }; Returns: Json };
      servidor_salvar_noticias: { Args: { p_chave: string; p_itens: Json; p_erro?: string | null }; Returns: number };
      servidor_fotos_noticias: { Args: { p_chave: string; p_fotos: Json }; Returns: number };
      servidor_guardar_foto_noticia: {
        Args: { p_chave: string; p_id: string; p_tipo: string; p_dados: string };
        Returns: undefined;
      };
      foto_noticia: { Args: { p_id: string }; Returns: { tipo: string; dados: string }[] };
      convite_do_token: {
        Args: { p_token: string };
        Returns: { nome: string; tipo: string; rascunho: Json | null; status: string }[];
      };
      marcar_vaga_preenchida: { Args: { p_id: string; p_preenchida: boolean }; Returns: number };
      aceitar_convite: { Args: { p_token: string; p_anuncio: string }; Returns: boolean };
      acesso_do_link: { Args: { p_token: string }; Returns: { nome: string; vaga: string | null; situacao: string }[] };
      vincular_email_do_link: { Args: { p_token: string; p_email: string }; Returns: string };
      recusar_convite: { Args: { p_token: string }; Returns: boolean };
      /** conta nova que veio pela página de serviços: as boas-vindas viram as de prestador */
      quero_oferecer_servicos: { Args: Record<string, never>; Returns: undefined };
      registrar_origem: {
        Args: { p_origem?: string | null; p_chegada?: string | null; p_entrada?: string | null };
        Returns: undefined;
      };
      ponto_conhecido: {
        Args: { p_cep: string; p_numero: string };
        Returns: { lat: number; lng: number; vezes: number }[];
      };
      admin_origens: {
        Args: { p_desde?: string };
        Returns: {
          origem: string;
          /** a origem é a campanha do link (false: a chegada sem campanha ou "sem-registro"), desde 20270802120000 */
          campanha?: boolean;
          contas: number;
          publicaram_vaga: number;
          publicaram_servico: number;
          anuncios_no_ar: number;
          primeira: string;
          ultima: string;
        }[];
      };
      admin_entradas: {
        Args: { p_desde?: string };
        Returns: { origem: string; entrada: string; contas: number; publicaram_vaga: number }[];
      };
      autorizar_contratacao_publica: {
        Args: { p_anuncio: string; p_perfil: string; p_sim: boolean };
        Returns: undefined;
      };
      minhas_contratacoes_publicas: {
        Args: Record<PropertyKey, never>;
        Returns: { anuncio_id: string; perfil_id: string; ok_empresa: boolean; ok_pessoa: boolean }[];
      };
      contratacoes_recentes: {
        Args: { p_empresa?: string | null; p_pessoa?: string | null; p_limite?: number };
        Returns: {
          anuncio_id: string;
          titulo: string;
          pessoa_id: string;
          pessoa_nome: string;
          empresa_id: string;
          empresa_nome: string;
          bairro: string | null;
          cidade: string;
          publicado_em: string;
        }[];
      };
      minhas_etapas: {
        Args: Record<PropertyKey, never>;
        Returns: { anuncio_id: string; etapa: string; atualizado_em: string }[];
      };
      enviar_mensagem: {
        Args: { p_anuncio: string; p_perfil: string; p_texto: string };
        Returns: number;
      };
      enviar_curriculo_na_conversa: {
        Args: { p_anuncio: string; p_arquivo: string; p_nome: string };
        Returns: number;
      };
      marcar_conversa_lida: {
        Args: { p_anuncio: string; p_perfil: string };
        Returns: undefined;
      };
      minhas_conversas: {
        Args: Record<PropertyKey, never>;
        Returns: {
          anuncio_id: string;
          perfil_id: string;
          anuncio_titulo: string;
          anuncio_tipo: string;
          papel: string;
          outro_id: string;
          outro_nome: string;
          outro_foto: string | null;
          etapa: string;
          ultima_texto: string | null;
          ultima_em: string | null;
          ultima_minha: boolean | null;
          nao_lidas: number;
          match_em: string | null;
        }[];
      };
      meus_candidatos: {
        Args: Record<PropertyKey, never>;
        Returns: {
          anuncio_id: string;
          anuncio_titulo: string;
          anuncio_status: string;
          perfil_id: string;
          nome: string;
          tipo: string;
          foto: string | null;
          cidade: string;
          bairro: string | null;
          verificado: boolean;
          mensagem: string | null;
          status: string;
          curtido_em: string;
          whatsapp: string | null;
          email: string | null;
          tem_curriculo: boolean;
          etapa: string;
          nota: string | null;
          etapa_em: string | null;
        }[];
      };
      // o painel simples e o completo (migração 20280103120000)
      minha_visao_do_painel: { Args: Record<PropertyKey, never>; Returns: string | null };
      escolher_visao_do_painel: { Args: { p_visao: string }; Returns: string };
      chamar_candidato: { Args: { p_anuncio: string; p_perfil: string }; Returns: Json };
      chamar_da_reserva: { Args: { p_anuncio: string; p_perfis: string[] }; Returns: number };
      responder_reserva: { Args: { p_anuncio: string; p_tenho: boolean }; Returns: string };
      salvar_etapa_candidato: {
        Args: { p_anuncio: string; p_perfil: string; p_etapa: string; p_nota: string | null };
        Returns: undefined;
      };
      // a API pública (migração 20270713120000)
      minha_api: { Args: Record<PropertyKey, never>; Returns: Json };
      criar_chave_api: { Args: { p_nome: string }; Returns: string };
      apagar_chave_api: { Args: { p_id: string }; Returns: undefined };
      limites_da_api: { Args: Record<PropertyKey, never>; Returns: Json };
      // os avisos pelo WhatsApp por mês de quem contrata, no grátis e nos planos (migração 20270714120000)
      limites_do_whatsapp: { Args: Record<PropertyKey, never>; Returns: Json };
      servidor_api_conta: { Args: { p_chave: string; p_hash: string }; Returns: Json };
      servidor_api_vagas: { Args: { p_chave: string; p_hash: string; p_status?: string | null }; Returns: Json };
      servidor_api_candidaturas: {
        Args: {
          p_chave: string;
          p_hash: string;
          p_vaga?: string | null;
          p_desde?: string | null;
          p_depois?: string | null;
          p_limite?: number;
        };
        Returns: Json;
      };
      servidor_api_candidato: {
        Args: { p_chave: string; p_hash: string; p_vaga: string; p_perfil: string };
        Returns: Json;
      };
      servidor_api_responder: {
        Args: {
          p_chave: string;
          p_hash: string;
          p_vaga: string;
          p_perfil: string;
          p_acao: string;
          p_etapa?: string | null;
          p_motivo?: string | null;
          p_nota?: string | null;
        };
        Returns: Json;
      };
      curriculos_dos_interessados: {
        Args: { p_anuncio: string };
        Returns: {
          perfil_id: string;
          escolaridade: string | null;
          curso: string | null;
          experiencias: Json;
          cursos: string[];
          cnh: string | null;
          disponibilidade: string[];
          arquivo: string | null;
          atualizado_em: string;
          titulo: string | null;
          habilidades: string[];
          estudos: Json;
          estudando?: Json | null;
        }[];
      };
      desfazer_match: {
        Args: { p_anuncio: string; p_perfil: string; p_motivo: string; p_justificativa: string; p_futuro: boolean };
        Returns: undefined;
      };
      curtir_de_novo: {
        Args: { p_anuncio: string; p_mensagem?: string | null };
        Returns: undefined;
      };
      admin_matches_desfeitos: {
        Args: { p_perfil: string };
        Returns: {
          id: number;
          anuncio_id: string | null;
          titulo: string;
          tipo_anuncio: string;
          fez: boolean;
          outro_id: string | null;
          outro_nome: string | null;
          motivo: string;
          justificativa: string;
          futuro: boolean;
          match_em: string | null;
          criado_em: string;
        }[];
      };
      pode_ver_curriculo: {
        Args: { p_perfil: string };
        Returns: boolean;
      };
      minhas_curtidas: {
        Args: Record<PropertyKey, never>;
        Returns: {
          anuncio_id: string;
          titulo: string;
          tipo: string;
          categoria: string;
          regime: string | null;
          pagamento_valor: number | null;
          pagamento_unidade: string | null;
          beneficios: string | null;
          cidade: string;
          bairro: string;
          anuncio_status: string;
          expira_em: string;
          autor_id: string;
          autor_nome: string;
          autor_tipo: string;
          autor_foto: string | null;
          status: string;
          mensagem: string | null;
          curtido_em: string;
          respondida_em: string | null;
          autor_whatsapp: string | null;
          autor_email: string | null;
          /** a vaga é só pelo chat do Publike (sem o contato de quem publicou; migração 20270221120000) */
          so_chat?: boolean;
        }[];
      };
      meus_matches: {
        Args: Record<PropertyKey, never>;
        Returns: {
          anuncio_id: string;
          anuncio_titulo: string;
          anuncio_tipo: string;
          papel: string;
          outro_id: string;
          outro_nome: string;
          outro_tipo: string;
          outro_foto: string | null;
          outro_cidade: string;
          outro_bairro: string | null;
          outro_whatsapp: string | null;
          outro_email: string | null;
          match_em: string;
          /** do lado de quem curtiu, a vaga é só pelo chat do Publike (migração 20270221120000) */
          so_chat?: boolean;
        }[];
      };
      marcar_entrevista: {
        Args: {
          p_anuncio: string;
          p_perfil: string;
          p_quando: string;
          p_formato: string;
          p_local?: string | null;
          p_obs?: string | null;
          p_duracao?: number;
        };
        Returns: string;
      };
      /** migração 20270102120000: o candidato escolhe o horário */
      oferecer_horarios: {
        Args: {
          p_anuncio: string;
          p_perfil: string;
          p_opcoes: string[];
          p_formato: string;
          p_local?: string | null;
          p_obs?: string | null;
          p_duracao?: number;
        };
        Returns: string;
      };
      escolher_horario: { Args: { p_id: string; p_quando: string }; Returns: undefined };
      /** migração 20270103120000: quem já se candidatou a outra vaga da conta (Chamar de novo) */
      candidatos_de_antes: {
        Args: { p_anuncio: string };
        Returns: {
          perfil_id: string;
          nome: string;
          foto: string | null;
          cidade: string;
          bairro: string | null;
          vaga: string;
          ate_onde: string;
          candidatou_em: string;
          convidado: boolean;
          /** só de quem já deu match, fora do "só pelo chat" (migração 20270305120000) */
          whatsapp?: string | null;
        }[];
      };
      mudar_entrevista: { Args: { p_id: string; p_situacao: string }; Returns: undefined };
      responder_entrevista: { Args: { p_id: string; p_resposta: string }; Returns: undefined };
      contar_visita: { Args: { p_anuncio: string }; Returns: undefined };
      desafio_proximo: { Args: Record<string, never>; Returns: { abre_em: string; areas: string[] }[] };
      contar_visita_tela: { Args: { p_tela: string; p_ip: string; p_navegador: string }; Returns: undefined };
      admin_visitas_tela: {
        Args: { p_dias?: number };
        Returns: { dia: string; tela: string; pessoas: number; com_conta: number; aberturas: number }[];
      };
      contar_acesso: { Args: { p_ip: string; p_navegador: string; p_caminho?: string | null }; Returns: undefined };
      contar_abertura: { Args: { p_anuncio: string; p_ip: string; p_navegador: string }; Returns: undefined };
      adicionar_finalistas: { Args: { p_anuncio: string; p_perfis: string[] }; Returns: number };
      tirar_finalista: { Args: { p_anuncio: string; p_perfil: string }; Returns: undefined };
      salvar_parecer_finalista: {
        Args: { p_anuncio: string; p_perfil: string; p_parecer: string };
        Returns: undefined;
      };
      link_dos_finalistas: {
        Args: { p_anuncio: string; p_acao?: string };
        Returns: { token: string; expira_em: string }[];
      };
      finalistas_do_link: { Args: { p_token: string }; Returns: Json };
      salvar_colocacao: {
        Args: {
          p_anuncio: string;
          p_perfil: string;
          p_inicio: string;
          p_taxa?: number | null;
          p_paga?: boolean;
          p_garantia_dias?: number;
          p_saiu_em?: string | null;
          p_nota?: string | null;
        };
        Returns: undefined;
      };
      apagar_colocacao: { Args: { p_anuncio: string; p_perfil: string }; Returns: undefined };
      criar_convite_candidato: {
        Args: { p_anuncio: string; p_nome: string; p_curriculo?: Json | null };
        Returns: { id: string; token: string; expira_em: string }[];
      };
      cancelar_convite_candidato: { Args: { p_id: string }; Returns: undefined };
      convite_candidato_do_token: { Args: { p_token: string }; Returns: Json };
      aceitar_convite_candidato: { Args: { p_token: string; p_respostas?: Json }; Returns: string };
      recusar_convite_candidato: { Args: { p_token: string }; Returns: string };
      curriculo_do_convite: { Args: { p_token: string }; Returns: Json };
      conta_atual: { Args: Record<PropertyKey, never>; Returns: string };
      papel_na_conta: { Args: Record<PropertyKey, never>; Returns: string };
      // migração 20270925120000 (o uso dos recursos pagos)
      admin_uso_recursos_pagos: { Args: { p_dias?: number }; Returns: Json };
      // migração 20270924120000 (a comparação da escolha das vagas)
      servidor_guardar_escolha_de_vagas: { Args: { p_chave: string; p_dados: Json }; Returns: undefined };
      // migração 20270923120000 (o e-mail dos candidatos novos)
      meu_email_candidatos: { Args: Record<PropertyKey, never>; Returns: string | null };
      mudar_email_candidatos: { Args: { p_jeito: string }; Returns: undefined };
      // migração 20270922120000 (a chamada dos prontos para assumir)
      prontos_das_minhas_vagas: {
        Args: Record<PropertyKey, never>;
        Returns: { anuncio_id: string; total: number; estagio?: boolean }[];
      };
      // migração 20270921120000 (os currículos que ficaram sem abrir)
      servidor_curriculos_sem_abrir: { Args: { p_chave: string; p_limite?: number }; Returns: Json };
      servidor_curriculo_relido: { Args: { p_chave: string; p_conversa: string; p_resultado: string }; Returns: undefined };
      // migração 20270926120000 (o lembrete da vaga preparada que não foi ao ar)
      servidor_vagas_sem_publicar: { Args: { p_chave: string; p_limite?: number }; Returns: Json };
      servidor_vaga_lembrada: { Args: { p_chave: string; p_conversa: string }; Returns: undefined };
      // migração 20271227120000 (a vaga parada)
      servidor_vagas_paradas: { Args: { p_chave: string; p_limite?: number }; Returns: Json };
      servidor_vaga_parada_avisar: {
        Args: { p_chave: string; p_anuncio: string; p_texto: string; p_etapa?: string };
        Returns: boolean;
      };
      // migração 20270920120000 (entrar com um toque pelo WhatsApp)
      servidor_criar_entrada_whatsapp: { Args: { p_chave: string; p_numero: string; p_destino: string }; Returns: string };
      servidor_ver_entrada_whatsapp: { Args: { p_chave: string; p_token: string }; Returns: Json };
      servidor_usar_entrada_whatsapp: { Args: { p_chave: string; p_token: string; p_numero_do_login: string }; Returns: Json };
      servidor_guardar_codigo_pego: { Args: { p_chave: string; p_numero: string; p_codigo: string }; Returns: boolean };
      servidor_pegar_codigo: { Args: { p_chave: string; p_numero: string }; Returns: string | null };
      // migração 20271002120000 (entrar pelo botão do aviso)
      servidor_entrada_para_aviso: {
        Args: { p_chave: string; p_conta: string; p_numero: string; p_destino: string; p_horas?: number };
        Returns: string | null;
      };
      servidor_destino_da_entrada: { Args: { p_chave: string; p_token: string }; Returns: Json };
      servidor_ultimo_destino_de_entrada: { Args: { p_chave: string; p_numero: string }; Returns: string | null };
      admin_login_pelo_whatsapp: {
        Args: { p_ids: string[] };
        Returns: { id: string; ultimo_acesso?: string | null }[];
      };
      // migração 20270919120000 (ver como o dono)
      equipe_comecar_a_olhar: { Args: { p_conta: string }; Returns: undefined };
      parar_de_olhar: { Args: Record<PropertyKey, never>; Returns: string | null };
      criar_convite_equipe: {
        Args: { p_papel: string; p_nome?: string | null };
        Returns: { id: string; token: string; expira_em: string }[];
      };
      cancelar_convite_equipe: { Args: { p_id: string }; Returns: undefined };
      convite_equipe_do_token: { Args: { p_token: string }; Returns: Json };
      aceitar_convite_equipe: { Args: { p_token: string }; Returns: string };
      escolher_conta: { Args: { p_conta: string | null }; Returns: undefined };
      mudar_papel_equipe: { Args: { p_membro: string; p_papel: string }; Returns: undefined };
      tirar_da_equipe: { Args: { p_membro: string }; Returns: undefined };
      sair_da_equipe: { Args: { p_agencia: string }; Returns: undefined };
      minhas_contas: {
        Args: Record<PropertyKey, never>;
        Returns: { conta_id: string; nome: string; foto: string | null; tipo: string; papel: string; atual: boolean }[];
      };
      equipe_da_conta: {
        Args: Record<PropertyKey, never>;
        Returns: {
          membro_id: string;
          nome: string;
          foto: string | null;
          papel: string;
          desde: string;
          ultima_atividade: string | null;
          sou_eu: boolean;
        }[];
      };
      atividades_da_equipe: {
        Args: { p_limite?: number };
        Returns: {
          id: number;
          criado_em: string;
          membro_id: string | null;
          quem: string;
          texto: string;
          anuncio_id: string | null;
          perfil_id: string | null;
        }[];
      };
      /** recados (só pelas funções) */
      escrever_recado: {
        Args: {
          p_texto: string;
          p_foto?: string | null;
          p_anuncio?: string | null;
          p_lat?: number | null;
          p_lng?: number | null;
          p_cidade?: string | null;
          p_bairro?: string | null;
          p_talento?: string | null;
          /** migração 20270323120000 */
          p_modelo?: string;
        };
        Returns: { id: string; status: string }[];
      };
      /** o modelo de cada post e o "Procurando agora" de Talentos (migração 20270323120000) */
      modelos_dos_recados: { Args: { p_ids: string[] }; Returns: { id: string; modelo: string }[] };
      procurando_agora: { Args: { p_ids: string[] }; Returns: { perfil_id: string }[] };
      /** trabalhando, aberto a propostas (migração 20271204120000) */
      minha_vitrine: { Args: Record<string, never>; Returns: Json | null };
      marcar_aberto_a_propostas: { Args: { p_aberto: boolean }; Returns: boolean | null };
      abertos_a_propostas: { Args: { p_ids: string[] }; Returns: { perfil_id: string }[] };
      /** responde devagar (migração 20271205120000) */
      responde_devagar: { Args: { p_anuncio: string }; Returns: boolean };
      vagas_que_respondem_devagar: { Args: { p_ids: string[] }; Returns: string[] };
      emprego_da_conquista_no_curriculo: { Args: { p_anuncio: string; p_aberto?: boolean | null }; Returns: Json };
      /** a resposta de quem publicou que vira notícia no feed (migração 20270324120000) */
      respostas_recentes_das_vagas: {
        Args: { p_ids: string[] };
        Returns: {
          anuncio_id: string;
          titulo: string;
          empresa_id: string;
          empresa_nome: string;
          empresa_foto: string | null;
          empresa_tipo: string;
          pergunta_nome: string;
          pergunta_texto: string;
          resposta_texto: string;
          quando: string;
        }[];
      };
      apagar_recado: { Args: { p_recado: string }; Returns: string | null };
      editar_recado: { Args: { p_recado: string; p_texto: string }; Returns: { status: string }[] };
      dar_forca: { Args: { p_recado: string }; Returns: { forcas: number; dei: boolean }[] };
      /** as conquistas (migração 20270322120000) */
      servidor_perguntar_conquistas: { Args: { p_chave: string; p_limite?: number }; Returns: number };
      /** o lembrete do currículo (migração 20270503120000) */
      servidor_lembrar_curriculos: { Args: { p_chave: string }; Returns: number };
      minhas_conquistas_pendentes: {
        Args: Record<string, never>;
        Returns: { anuncio_id: string; titulo: string; empresa_nome: string; resposta: string | null; categoria: string }[];
      };
      responder_conquista: { Args: { p_anuncio: string; p_resposta: string }; Returns: undefined };
      mostrar_conquista: { Args: { p_anuncio: string; p_mostrar: boolean }; Returns: undefined };
      conquistas_para_confirmar: {
        Args: { p_anuncio?: string | null };
        Returns: {
          anuncio_id: string;
          perfil_id: string;
          titulo: string;
          nome: string;
          foto: string | null;
          respondida_em: string;
          /** confirmar (a pessoa disse que começou), comecou (a empresa pôs em Contratado há 7 dias), chamaria */
          pergunta: string;
        }[];
      };
      confirmar_conquista: { Args: { p_anuncio: string; p_perfil: string; p_sim: boolean }; Returns: undefined };
      // as três perguntas do retorno (migração 20270526120000)
      chamaria_de_novo: { Args: { p_anuncio: string; p_perfil: string; p_sim: boolean }; Returns: undefined };
      servidor_perguntar_se_respondeu: { Args: { p_chave: string; p_limite?: number }; Returns: number };
      // o aviso do vencimento da vaga (migração 20270529120000)
      servidor_avisar_vencimentos: { Args: { p_chave: string; p_limite?: number }; Returns: number };
      // A vaga ainda está aberta? (migração 20271003120000)
      confirmacao_das_vagas: {
        Args: { p_ids: string[] };
        Returns: { anuncio_id: string; estado: string | null; confirmada_em: string | null; pedi: boolean }[];
      };
      perguntar_se_vaga_continua: { Args: { p_anuncio: string }; Returns: string };
      confirmar_vaga_continua: { Args: { p_anuncio: string }; Returns: number };
      situacao_da_vaga_continua: { Args: { p_anuncio: string }; Returns: Json };
      servidor_perguntar_se_continua: { Args: { p_chave: string; p_limite?: number; p_agora?: boolean }; Returns: number };
      // A resposta no prazo: o alerta, a suspensão e a volta ao ar (migração 20271008120000)
      servidor_respostas_no_prazo: {
        Args: { p_chave: string; p_limite?: number; p_agora?: boolean };
        Returns: { alertas: number; devagar?: number; suspensas: number; resolvidas: number; religadas: number; avisados: number };
      };
      // Mais empresas publicando (migração 20271011120000): a vaga indicada e o convite pelo WhatsApp oficial
      servidor_vaga_indicada: { Args: { p_chave: string; p_conversa: string; p_empresa: Json; p_vagas: Json }; Returns: Json };
      servidor_convites_para_whatsapp: {
        Args: { p_chave: string; p_limite?: number; p_agora?: boolean };
        // motivo e grupo: migração 20271110120000 (o novo contato e o teste com os números)
        Returns: {
          id: string;
          nome: string;
          vaga: string;
          numero: string;
          token: string;
          motivo: string;
          grupo: string;
        }[];
      };
      servidor_convite_whatsapp_mandado: {
        Args: {
          p_chave: string;
          p_convite: string;
          p_numero: string;
          p_wamid: string | null;
          p_falhou: string | null;
          p_texto: string | null;
          p_vaga?: string | null;
          p_motivo?: string;
          p_com_numeros?: boolean | null;
          p_numeros?: Json | null;
        };
        Returns: undefined;
      };
      // os números de quem procura para a vaga do convite (migração 20271110120000)
      servidor_numeros_do_convite: {
        Args: { p_chave: string; p_convite: string; p_cbo?: string | null };
        Returns: Json;
      };
      // O convite publica com um toque e o e-mail da conta do WhatsApp (migração 20271012120000)
      servidor_convite_vaga_whatsapp: { Args: { p_chave: string; p_convite: string; p_numero: string }; Returns: Json };
      servidor_whatsapp_email_da_conta: { Args: { p_chave: string; p_conversa: string; p_email: string }; Returns: Json };
      servidor_whatsapp_nome_dito: { Args: { p_chave: string; p_conversa: string; p_nome: string }; Returns: boolean };
      servidor_email_a_confirmar: { Args: { p_chave: string; p_token: string; p_usar?: boolean }; Returns: Json };
      servidor_whatsapp_conta_sem_email: { Args: { p_chave: string; p_conversa: string }; Returns: boolean };
      // A entrevista marcada pelo WhatsApp (migração 20271013120000)
      admin_agenda_vagas: { Args: { p_busca?: string | null }; Returns: Json };
      admin_aceites_da_vaga: {
        Args: { p_anuncio: string };
        Returns: {
          tipo: string;
          grupo: string | null;
          justificativa: string | null;
          versao: string;
          texto: string;
          quem: string | null;
          quem_id: string | null;
          criado_em: string;
        }[];
      };
      // O selo de verificado com base: o pedido da conta e a página Selos do Admin (migração 20271123120000)
      meu_selo: { Args: Record<string, never>; Returns: Json };
      pedir_selo: { Args: Record<string, never>; Returns: Json };
      admin_selos: { Args: Record<string, never>; Returns: Json };
      admin_base_do_selo: { Args: { p_usuario: string }; Returns: Json };
      admin_recusar_selo: { Args: { p_usuario: string; p_motivo: string }; Returns: undefined };
      admin_tirar_selo: { Args: { p_usuario: string; p_motivo: string }; Returns: undefined };
      admin_manter_selo: { Args: { p_usuario: string }; Returns: undefined };
      admin_avisar_selos_sem_base: { Args: Record<string, never>; Returns: Json };
      // A verificação em duas etapas da equipe (migração 20271126120000)
      duas_etapas_da_equipe: { Args: Record<string, never>; Returns: Json };
      admin_duas_etapas: { Args: Record<string, never>; Returns: Json };
      admin_exigir_duas_etapas: { Args: { p_exigir: boolean }; Returns: undefined };
      admin_agenda_criar: {
        Args: {
          p_anuncio: string;
          p_horarios: string[];
          p_formato: string;
          p_local?: string | null;
          p_obs?: string | null;
          p_duracao?: number;
        };
        Returns: string;
      };
      admin_agenda_horarios: {
        Args: { p_agenda: string; p_mais?: string[] | null; p_tirar?: number[] | null };
        Returns: number;
      };
      admin_agendas: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_agenda: { Args: { p_agenda: string }; Returns: Json };
      admin_agenda_aprovar: { Args: { p_agenda: string; p_perfis: string[] }; Returns: number };
      admin_agenda_tirar: { Args: { p_convite: number }; Returns: boolean };
      admin_agenda_resultado: { Args: { p_convite: number; p_resultado: string }; Returns: boolean };
      admin_agenda_encerrar: { Args: { p_agenda: string }; Returns: boolean };
      servidor_agenda_a_convidar: {
        Args: { p_chave: string; p_agora?: string; p_limite?: number; p_so_janela?: boolean };
        Returns: {
          convite_id: number;
          token: string;
          numero: string;
          nome: string;
          empresa: string;
          vaga: string;
          formato: string;
          na_janela: boolean;
        }[];
      };
      servidor_agenda_lembretes: {
        Args: { p_chave: string; p_agora?: string; p_limite?: number; p_so_janela?: boolean };
        Returns: {
          convite_id: number;
          tipo: string;
          token: string;
          numero: string;
          nome: string;
          empresa: string;
          vaga: string;
          quando: string;
          formato: string;
          como: string;
          entrevista_id: string;
          local: string | null;
          na_janela: boolean;
        }[];
      };
      agenda_da_vaga: { Args: { p_anuncio: string }; Returns: Json
      };
      servidor_agenda_enviada: {
        Args: {
          p_chave: string;
          p_convite: number;
          p_tipo: string;
          p_wamid: string | null;
          p_falhou: string | null;
          p_texto: string | null;
          p_numero?: string | null;
        };
        Returns: undefined;
      };
      servidor_agenda_resposta: {
        Args: {
          p_chave: string;
          p_conversa: string;
          p_acao: string;
          p_token: string;
          p_horario?: number | null;
          p_agora?: string;
        };
        Returns: Json;
      };
      admin_convites_whatsapp: {
        Args: {
          p_ligado?: boolean | null;
          p_por_dia?: number | null;
          p_novo_contato?: boolean | null;
          p_novo_contato_por_dia?: number | null;
        };
        Returns: Json;
      };
      // O vencimento com um toque (migração 20271010120000)
      vencimento_pelo_link: { Args: { p_token: string }; Returns: Json };
      responder_vencimento_pelo_link: { Args: { p_token: string; p_resposta: string; p_dias?: number }; Returns: Json };
      minhas_vagas_no_prazo: {
        Args: Record<string, never>;
        Returns: { anuncio_id: string; titulo: string; estado: "alerta" | "suspensa"; prazo_ate: string | null; esperando: number }[];
      };
      // Quem espera a conta, pessoa por pessoa: a resposta ou o retorno (migração 20271211120000)
      quem_espera_a_conta: {
        Args: Record<string, never>;
        Returns: { anuncio_id: string; perfil_id: string; motivo: string; desde: string }[];
      };
      // Os selos de reputação de quem publica (migração 20271004120000)
      selos_das_vagas: {
        Args: { p_ids: string[] };
        Returns: {
          anuncio_id: string;
          responde_rapido: boolean;
          responde_por: string | null;
          bem_avaliada: boolean;
          nota: number | null;
          avaliacoes: number;
          contratou: number;
        }[];
      };
      selos_das_contas: {
        Args: { p_contas: string[] };
        Returns: {
          conta_id: string;
          responde_rapido: boolean;
          responde_por: string | null;
          bem_avaliada: boolean;
          nota: number | null;
          avaliacoes: number;
          contratou: number;
        }[];
      };
      meus_selos: { Args: Record<string, never>; Returns: Json };
      servidor_calcular_selos: { Args: { p_chave: string; p_agora?: boolean }; Returns: number };
      // O aviso de vaga nova pelo WhatsApp e as vagas que já foram (migração 20271005120000)
      servidor_whatsapp_vagas_da_conversa: { Args: { p_chave: string; p_conversa: string }; Returns: string[] };
      servidor_whatsapp_vagas_no_ar: { Args: { p_chave: string; p_conversa: string }; Returns: Json };
      servidor_aviso_de_vaga_resposta: {
        Args: { p_chave: string; p_conversa: string; p_anuncio: string; p_resposta: string };
        Returns: Json;
      };
      servidor_guardar_procura_whatsapp: {
        Args: {
          p_chave: string;
          p_conversa: string;
          p_funcoes: string[];
          p_cidade: string | null;
          p_regiao: string | null;
          p_bairro: string | null;
          p_lat?: number | null;
          p_lng?: number | null;
        };
        Returns: number;
      };
      servidor_avisos_de_vaga_ligado: { Args: { p_chave: string; p_conversa?: string | null }; Returns: boolean };
      servidor_avisos_de_vaga_para_mandar: {
        Args: { p_chave: string; p_limite?: number; p_agora?: boolean };
        Returns: {
          conversa: string;
          numero: string;
          nome: string | null;
          anuncio_id: string;
          titulo: string;
          funcao: string;
          bairro: string | null;
          cidade: string | null;
          outras: number;
          na_janela: boolean;
        }[];
      };
      servidor_aviso_de_vaga_mandado: {
        Args: {
          p_chave: string;
          p_conversa: string;
          p_anuncio: string;
          p_pelo_modelo: boolean;
          p_wamid?: string | null;
          p_falhou?: string | null;
        };
        Returns: undefined;
      };
      // o convite para quem está pronto (migração 20271104120000)
      servidor_convidar_prontos: {
        Args: { p_chave: string; p_limite?: number; p_agora?: boolean };
        Returns: {
          perfil_id: string;
          nome: string | null;
          anuncio_id: string;
          titulo: string;
          bairro: string | null;
          cidade: string | null;
          km: number | null;
          conversa: string;
          numero: string;
        }[];
      };
      servidor_convite_pronto_mandado: {
        Args: { p_chave: string; p_perfil: string; p_anuncio: string; p_ok: boolean; p_wamid?: string | null };
        Returns: undefined;
      };
      admin_convite_prontos: { Args: Record<string, never>; Returns: Json };
      admin_convite_prontos_config: { Args: { p_ligado: boolean | null; p_por_dia: number | null }; Returns: undefined };
      // quem chama primeiro depois do match (migração 20271109120000): o link de um toque, o lembrete e o Admin
      servidor_link_de_chamar: {
        Args: { p_chave: string; p_codigo: string; p_tocar?: boolean; p_agente?: string | null };
        Returns: Json;
      };
      servidor_lembrar_de_chamar: { Args: { p_chave: string; p_limite?: number; p_agora?: boolean }; Returns: number };
      meu_link_de_chamar: { Args: { p_anuncio: string }; Returns: string | null };
      servidor_lembrar_equipe_janela: { Args: { p_chave: string }; Returns: number };
      servidor_alertar_avisos_criticos: { Args: { p_chave: string }; Returns: number };
      servidor_sms_da_entrevista: {
        Args: { p_chave: string; p_limite?: number };
        Returns: { id: number; numero: string; empresa: string; quando: string | null; link: string }[];
      };
      servidor_sms_resultado: { Args: { p_chave: string; p_id: number; p_erro: string }; Returns: undefined };
      admin_whatsapp_resposta_guardar: { Args: { p_conversa: string; p_texto: string }; Returns: number };
      servidor_whatsapp_respostas_guardadas: {
        Args: { p_chave: string; p_conversa: string };
        Returns: { id: number; texto: string }[];
      };
      servidor_whatsapp_resposta_entregue: {
        Args: { p_chave: string; p_conversa: string; p_texto: string; p_wamid: string };
        Returns: undefined;
      };
      equipe_quem_chamou: { Args: { p_semanas?: number }; Returns: Json };
      // o painel simples e o completo lado a lado (migração 20280103120000)
      equipe_painel_por_visao: { Args: { p_dias?: number }; Returns: Json };
      equipe_lembrete_chamar: { Args: { p_ligado: boolean | null; p_por_dia?: number | null }; Returns: undefined };
      admin_avisos_de_vaga_whatsapp: { Args: Record<string, never>; Returns: Json };
      admin_salvar_avisos_de_vaga_whatsapp: { Args: { p_por_dia: number; p_freio_pct?: number }; Returns: undefined };
      // o freio do aviso de vaga nova e a nota do número (migração 20271006120000)
      admin_religar_avisos_de_vaga_whatsapp: { Args: Record<string, never>; Returns: undefined };
      servidor_guardar_qualidade_do_numero: { Args: { p_chave: string; p_qualidade: string }; Returns: undefined };
      // "Quem você contratou?" com os nomes e um toque (migração 20271006120000)
      servidor_perguntar_quem_contratou: {
        Args: { p_chave: string; p_limite?: number; p_agora?: boolean };
        Returns: number;
      };
      quem_contratou_pelo_link: { Args: { p_token: string }; Returns: Json };
      responder_quem_contratou_pelo_link: {
        Args: { p_token: string; p_resposta: string; p_perfis?: string[]; p_preencher?: boolean };
        Returns: Json;
      };
      minhas_perguntas_quem_contratou: {
        Args: Record<string, never>;
        Returns: {
          anuncio_id: string;
          titulo: string;
          token: string;
          aceitos: number;
          contato_direto: boolean;
          perguntada_em: string;
        }[];
      };
      // Procuradas sem vaga (migração 20270822120000)
      servidor_procura_sem_vaga: {
        Args: { p_chave: string; p_funcoes: string[]; p_cidade: string | null; p_regiao: string | null; p_quem: string; p_origem?: string };
        Returns: number;
      };
      servidor_avisar_procuradas: { Args: { p_chave: string; p_limite?: number; p_agora?: boolean }; Returns: number };
      admin_procuradas: { Args: { p_dias?: number | null }; Returns: Json };
      admin_procuradas_config: { Args: { p_ligado: boolean | null; p_minimo: number | null; p_dias: number | null }; Returns: undefined };
      servidor_meta_conversao_da_vaga: { Args: { p_chave: string; p_anuncio: string }; Returns: Json };
      servidor_meta_conversao_da_candidatura: {
        Args: { p_chave: string; p_anuncio: string; p_perfil?: string | null; p_conversa?: string | null };
        Returns: Json;
      };
      servidor_lembretes_de_curriculo: {
        Args: { p_chave: string; p_limite?: number; p_agora?: boolean };
        Returns: {
          conversa: string;
          numero: string;
          nome: string | null;
          anuncio_id: string | null;
          titulo: string | null;
          candidatou: boolean;
          sem_email: boolean;
        }[];
      };
      servidor_lembrete_de_curriculo_mandado: {
        Args: { p_chave: string; p_conversa: string; p_falhou: string | null };
        Returns: undefined;
      };
      servidor_meta_conversao_resultado: { Args: { p_chave: string; p_clique: string; p_resultado: string }; Returns: undefined };
      admin_meta_conversoes: { Args: Record<string, never>; Returns: Json };
      servidor_meta_dataset: { Args: { p_chave: string }; Returns: string | null };
      admin_salvar_meta_dataset: { Args: { p_id: string }; Returns: undefined };
      servidor_config_leitura: { Args: { p_chave: string }; Returns: Json };
      servidor_curriculos_para_leitura: {
        Args: { p_chave: string; p_limite?: number };
        Returns: {
          perfil_id: string;
          impressao: string;
          titulo: string | null;
          experiencias: Json;
          escolaridade: string | null;
          curso: string | null;
          estudos: Json;
          cursos: string[] | null;
          habilidades: string[] | null;
          cnh: string | null;
          disponibilidade: string[] | null;
          tiradas: string[];
        }[];
      };
      servidor_guardar_leitura: {
        Args: {
          p_chave: string;
          p_perfil: string;
          p_impressao: string;
          p_funcoes: Json;
          p_nota: number;
          p_melhorar: string[];
          p_modelo: string;
          /** o resumo para as empresas (migração 20270901120000) */
          p_resumo?: string;
        };
        Returns: undefined;
      };
      minha_leitura_do_curriculo: { Args: Record<string, never>; Returns: Json };
      mudar_meu_resumo: { Args: { p_resumo: string | null }; Returns: undefined };
      servidor_curriculo_whatsapp_ligado: { Args: { p_chave: string; p_numero: string }; Returns: boolean };
      servidor_curriculo_para_contar: { Args: { p_chave: string; p_numero: string }; Returns: Json };
      servidor_guardar_curriculo_preparado: {
        Args: { p_chave: string; p_conversa: string; p_dados: Json; p_nome?: string; p_telefone?: string };
        Returns: string;
      };
      servidor_ultimo_curriculo_preparado: { Args: { p_chave: string; p_conversa: string }; Returns: string | null };
      curriculo_preparado_para_arquivo: { Args: { p_token: string; p_com_telefone?: boolean }; Returns: Json };
      servidor_funcoes_para_perguntas: { Args: { p_chave: string; p_limite?: number }; Returns: Json };
      servidor_guardar_perguntas_da_funcao: {
        Args: { p_chave: string; p_cbo: string; p_perguntas: Json; p_vagas: number; p_modelo: string };
        Returns: undefined;
      };
      servidor_perguntas_das_funcoes: { Args: { p_chave: string; p_cbos: string[] }; Returns: { cbo: string; perguntas: Json }[] };
      admin_perguntas_das_funcoes: {
        Args: Record<string, never>;
        Returns: { cbo: string; perguntas: Json; vagas: number; modelo: string | null; gerado_em: string }[];
      };
      admin_refazer_perguntas_da_funcao: { Args: { p_cbo: string }; Returns: undefined };
      servidor_avisar_curriculos_da_semana: { Args: { p_chave: string; p_limite?: number; p_agora?: boolean }; Returns: number };
      // Desafio Publike (migração 20271214120000)
      desafio_da_semana: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          funcao: string;
          numero: number;
          titulo: string;
          cartaz: string;
          texto: string;
          semana: string;
          aberto: boolean;
          fim: string;
          respostas: number;
          cartas: Json | null;
          extra: string | null;
        }[];
      };
      // Desafio Publike, o banco de situações (migração 20280106120000)
      desafio_do_banco: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          funcao: string;
          numero: number;
          titulo: string;
          cartaz: string;
          texto: string;
          semana: string | null;
          da_semana: boolean;
          valendo: boolean;
          jogadas: number;
          respostas: number;
          cartas: Json | null;
          extra: string | null;
        }[];
      };
      servidor_desafio_respostas_hoje: { Args: { p_chave: string; p_perfil: string }; Returns: number };
      admin_desafio_aprovar_area: { Args: { p_funcao: string }; Returns: number };
      admin_desafio_trocar_da_semana: { Args: { p_situacao: string; p_semana: string }; Returns: undefined };
      // Desafio Publike, os pontos e o ranking (migração 20280108120000)
      desafio_ranking: {
        Args: { p_periodo?: string; p_funcao?: string | null; p_cidade?: string | null };
        Returns: { posicao: number; nome: string; cidade: string | null; pontos: number; eu: boolean; total: number }[];
      };
      desafio_ranking_cidades: {
        Args: { p_periodo?: string; p_funcao?: string | null };
        Returns: { cidade: string; pessoas: number }[];
      };
      desafio_meus_pontos: { Args: Record<string, never>; Returns: Json };
      desafio_mostrar_nome: { Args: { p_mostrar: boolean }; Returns: undefined };
      desafio_meu_album: { Args: Record<string, never>; Returns: Json[] };
      desafio_meus_votos: { Args: Record<string, never>; Returns: number };
      desafio_jogar_cartas: { Args: { p_situacao: string; p_escolhas: boolean[]; p_acertos: number }; Returns: boolean };
      desafio_minhas_cartas: {
        Args: Record<string, never>;
        Returns: {
          situacao_id: string;
          funcao: string;
          numero: number;
          titulo: string;
          semana: string | null;
          acertos: number;
          total: number;
          escolhas: boolean[];
        }[];
      };
      desafio_empresas_podem_ver: { Args: { p_resposta: string; p_pode: boolean }; Returns: undefined };
      servidor_desafio_salvar_resposta: {
        Args: {
          p_chave: string;
          p_perfil: string;
          p_situacao: string;
          p_texto: string;
          p_falada: boolean;
          p_segundos: number | null;
          p_nota: number;
          p_criterios: Json;
          p_bem: string[];
          p_faltou: string;
        };
        Returns: string;
      };
      servidor_desafio_ja_respondeu: { Args: { p_chave: string; p_perfil: string; p_situacao: string }; Returns: boolean };
      servidor_desafio_situacao: {
        Args: { p_chave: string; p_situacao: string };
        Returns: {
          id: string;
          funcao: string;
          titulo: string;
          texto: string;
          referencia: string;
          semana: string | null;
          aberto: boolean;
          extra: string | null;
          extra_referencia: string | null;
        }[];
      };
      desafio_duelo: {
        Args: { p_situacao: string };
        Returns: { resposta_id: string; texto: string; falada: boolean; segundos: number | null; votos_feitos: number }[];
      };
      desafio_votar: { Args: { p_a: string; p_b: string; p_escolhida: string }; Returns: Json };
      servidor_desafio_avisos: { Args: { p_chave: string; p_limite?: number }; Returns: Json };
      desafio_destaques: {
        Args: { p_perfis: string[] };
        Returns: { perfil_id: string; funcao: string; nome_da_funcao: string; semana: string; resolvidas: number }[];
      };
      desafio_respostas_do_candidato: {
        Args: { p_perfil: string };
        Returns: {
          titulo: string;
          nome_da_funcao: string;
          semana: string;
          nota: number;
          dourada: boolean;
          texto: string;
          situacao_id: string;
          extra: string | null;
        }[];
      };
      admin_desafio: { Args: Record<string, never>; Returns: Json };
      admin_desafio_salvar: {
        Args: {
          p_id: string | null;
          p_funcao: string;
          p_numero: number;
          p_titulo: string;
          p_cartaz: string;
          p_texto: string;
          p_referencia: string;
          p_semana: string | null;
          p_estado: string;
          p_cartas?: Json | null;
          p_extra?: string;
          p_extra_referencia?: string;
        };
        Returns: string;
      };
      admin_desafio_avisos: { Args: { p_ligados: boolean }; Returns: undefined };
      // Desafio Publike, a prévia da equipe (migração 20271216120000)
      desafio_previa: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          funcao: string;
          numero: number;
          titulo: string;
          cartaz: string;
          texto: string;
          semana: string | null;
          estado: string;
          cartas: Json | null;
          extra: string | null;
        }[];
      };
      servidor_desafio_situacao_previa: {
        Args: { p_chave: string; p_situacao: string };
        Returns: {
          id: string;
          funcao: string;
          titulo: string;
          texto: string;
          referencia: string;
          extra: string | null;
          extra_referencia: string | null;
        }[];
      };
      // Desafio Publike, fase 2 (migração 20271215120000)
      desafio_minhas_referencias: { Args: Record<string, never>; Returns: { funcao: string; meses: number }[] };
      desafio_referencias: { Args: { p_perfis: string[] }; Returns: { perfil_id: string; funcao: string; meses: number }[] };
      desafio_dar_dica: { Args: { p_resposta: string; p_texto: string }; Returns: string };
      servidor_desafio_dica: {
        Args: { p_chave: string; p_dica: string };
        Returns: { texto: string; situacao: string; resposta: string; estado: string }[];
      };
      servidor_desafio_moderar_dica: {
        Args: { p_chave: string; p_dica: string; p_publicar: boolean; p_motivo: string };
        Returns: undefined;
      };
      // a comunidade (migração 20280114120000)
      comunidade_perguntas: {
        Args: { p_area?: string | null; p_limite?: number };
        Returns: {
          id: string;
          area: string;
          tema: string | null;
          texto: string;
          respondida_em: string | null;
          respostas: number;
          quem: string;
          da_equipe: boolean;
          funcao: string | null;
        }[];
      };
      comunidade_pergunta: { Args: { p_id: string }; Returns: Json };
      comunidade_fazer_pergunta: { Args: { p_area: string; p_texto: string; p_tema?: string | null }; Returns: string };
      comunidade_responder: { Args: { p_pergunta: string; p_texto: string }; Returns: string };
      comunidade_ajudou: { Args: { p_resposta: string }; Returns: Json };
      comunidade_minhas_perguntas: {
        Args: Record<string, never>;
        Returns: { id: string; area: string; texto: string; estado: string; criada_em: string; respostas: number }[];
      };
      comunidade_para_responder: {
        Args: { p_limite?: number };
        Returns: { id: string; area: string; tema: string | null; texto: string; criada_em: string; respostas: number }[];
      };
      servidor_comunidade_item: {
        Args: { p_chave: string; p_tipo: string; p_id: string };
        Returns: { texto: string; pergunta: string; area: string; estado: string }[];
      };
      servidor_comunidade_moderar: {
        Args: { p_chave: string; p_tipo: string; p_id: string; p_publicar: boolean; p_motivo: string };
        Returns: undefined;
      };
      servidor_comunidade_respondidas: {
        Args: { p_chave: string; p_limite?: number };
        Returns: { id: string; area: string; texto: string; resposta: string | null }[];
      };
      admin_comunidade: { Args: Record<string, never>; Returns: Json };
      admin_comunidade_pergunta: {
        Args: { p_id: string; p_estado: string; p_texto?: string | null; p_area?: string | null; p_tema?: string | null };
        Returns: undefined;
      };
      admin_comunidade_responder: { Args: { p_pergunta: string; p_texto: string }; Returns: string };
      admin_comunidade_resposta: {
        Args: { p_id: string; p_estado: string; p_texto?: string | null };
        Returns: undefined;
      };
      desafio_minhas_dicas: {
        Args: Record<string, never>;
        Returns: { resposta_id: string; texto: string; funcao: string; meses: number | null; criada_em: string }[];
      };
      desafio_pode_nas_redes: { Args: { p_resposta: string; p_pode: boolean }; Returns: undefined };
      desafio_meu_cartao: {
        Args: { p_resposta: string };
        Returns: {
          funcao: string;
          numero: number;
          titulo: string;
          cartaz: string;
          nota: number;
          dourada: boolean;
          cidade: string | null;
        }[];
      };
      desafio_liga: {
        Args: Record<string, never>;
        Returns: { semana: string; fechada: boolean; cidade: string; respostas: number; media: number; douradas: number }[];
      };
      admin_desafio_post: {
        Args: { p_situacao: string };
        Returns: { resposta_id: string; texto: string; nota: number; falada: boolean; cidade: string | null }[];
      };
      admin_desafio_dicas: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          texto: string;
          estado: string;
          motivo: string | null;
          situacao: string;
          resposta: string;
          criada_em: string;
        }[];
      };
      admin_desafio_decidir_dica: { Args: { p_dica: string; p_publicar: boolean }; Returns: undefined };
      desafio_sugerir: { Args: { p_area: string; p_situacao: string }; Returns: undefined };
      admin_desafio_sugestoes: {
        Args: Record<string, never>;
        Returns: { id: string; area: string; situacao: string | null; conta: string; criada_em: string }[];
      };
      admin_desafio_sugestoes_lidas: { Args: { p_ids: string[] }; Returns: undefined };
      admin_curriculo_semana: { Args: Record<string, never>; Returns: Json };
      admin_curriculo_semana_ligar: { Args: { p_ligado: boolean }; Returns: undefined };
      servidor_whatsapp_pergunta_curriculo: {
        Args: { p_chave: string; p_marcas_vagas: string[]; p_marca_pergunta: string };
        Returns: Json;
      };
      curriculo_preparado: { Args: { p_token: string }; Returns: Json };
      admin_curriculo_whatsapp: { Args: Record<string, never>; Returns: Json };
      admin_modo_curriculo_whatsapp: { Args: { p_modo: string }; Returns: undefined };
      resumos_dos_curriculos: { Args: { p_perfis: string[] }; Returns: { perfil_id: string; resumo: string }[] };
      tirar_funcao_indicada: { Args: { p_cbo: string }; Returns: undefined };
      admin_qualificados: { Args: Record<string, never>; Returns: Json };
      servidor_config_atividades: { Args: { p_chave: string }; Returns: Json };
      servidor_dados_para_atividades: { Args: { p_chave: string }; Returns: Json };
      servidor_guardar_atividades: {
        Args: {
          p_chave: string;
          p_anuncio: string;
          p_perfil: string;
          p_impressao: string;
          p_resultado: string;
          p_trecho: string;
          p_modelo: string;
        };
        Returns: undefined;
      };
      atividades_da_vaga: { Args: { p_anuncio: string }; Returns: { perfil_id: string; resultado: string; trecho: string }[] };
      minhas_atividades: { Args: Record<string, never>; Returns: { anuncio_id: string; resultado: string; trecho: string }[] };
      admin_config_atividades: { Args: { p_ligado: boolean | null; p_modelo: string | null }; Returns: undefined };
      admin_atividades: { Args: Record<string, never>; Returns: Json };
      admin_dados_para_atividades: { Args: Record<string, never>; Returns: Json };
      prontos_para_a_vaga: { Args: { p_anuncio: string }; Returns: Json };
      prontos_da_triagem: { Args: { p_anuncio: string }; Returns: { perfil_id: string; mesma: boolean }[] };
      copiloto_abriu: { Args: { p_anuncio: string; p_liberado: boolean }; Returns: undefined };
      admin_uso_da_triagem: { Args: { p_dias?: number }; Returns: Json };
      admin_config_leitura: { Args: { p_ligado: boolean | null; p_modelo: string | null }; Returns: undefined };
      admin_curriculos_para_comparar: {
        Args: { p_limite?: number };
        Returns: {
          perfil_id: string;
          titulo: string | null;
          experiencias: Json;
          escolaridade: string | null;
          curso: string | null;
          estudos: Json;
          cursos: string[] | null;
          habilidades: string[] | null;
          cnh: string | null;
          disponibilidade: string[] | null;
        }[];
      };
      minhas_perguntas_de_resposta: {
        Args: Record<string, never>;
        Returns: { anuncio_id: string; titulo: string; empresa_nome: string; perguntas: number }[];
      };
      responder_se_respondeu: { Args: { p_anuncio: string; p_resposta: string }; Returns: undefined };
      registrar_quem_contratou: {
        Args: { p_anuncio: string; p_perfis: string[] | null; p_ninguem: boolean; p_quando: string };
        Returns: undefined;
      };
      admin_respostas_do_retorno: { Args: { p_dias?: number }; Returns: Json };
      admin_lista_te_respondeu: { Args: { p_dias?: number }; Returns: Json };
      equipe_retorno: { Args: { p_desde: string | null; p_conta: string | null; p_dias?: number }; Returns: Json };
      // o histórico da moderação (migração 20270527120000)
      moderacao_historico: { Args: { p_dias?: number; p_limite?: number }; Returns: Json };
      reabrir_denuncias: { Args: { p_anuncio: string }; Returns: number };
      conquistas_perto: {
        Args: { p_lat: number; p_lng: number; p_raio_km?: number; p_limite?: number };
        Returns: {
          anuncio_id: string;
          perfil_id: string;
          pessoa_nome: string;
          pessoa_foto: string | null;
          pessoa_tipo: string;
          categoria: string;
          bairro: string | null;
          cidade: string;
          empresa_id: string;
          empresa_nome: string;
          empresa_foto: string | null;
          titulo: string;
          confirmada: boolean;
          parabens: number;
          dei_parabens: boolean;
          minha: boolean;
          quando: string;
        }[];
      };
      dar_parabens: { Args: { p_anuncio: string; p_perfil: string }; Returns: { parabens: number; dei: boolean }[] };
      denunciar_recado: {
        Args: { p_recado: string; p_motivo: string; p_detalhes?: string | null };
        Returns: undefined;
      };
      linha_recados: {
        Args: { p_lat: number; p_lng: number; p_raio_km?: number; p_limite?: number };
        Returns: {
          id: string;
          autor_id: string;
          autor_nome: string;
          autor_tipo: string;
          autor_foto: string | null;
          autor_verificado: boolean;
          texto: string;
          foto: string | null;
          cidade: string;
          bairro: string | null;
          distancia_km: number | null;
          status: string;
          motivo: string | null;
          forcas: number;
          dei_forca: boolean;
          meu: boolean | null;
          quando: string;
          anuncio_id: string | null;
          anuncio_tipo: string | null;
          anuncio_titulo: string | null;
          anuncio_autor: string | null;
          anuncio_valor: number | null;
          anuncio_unidade: string | null;
          anuncio_regime: string | null;
          anuncio_bairro: string | null;
          anuncio_cidade: string | null;
          talento_id: string | null;
          talento_nome: string | null;
          talento_titulo: string | null;
          talento_foto: string | null;
          talento_bairro: string | null;
          talento_cidade: string | null;
          seguindo: boolean;
        }[];
      };
      recados_do_perfil: {
        Args: { p_perfil: string; p_limite?: number };
        Returns: {
          id: string;
          autor_id: string;
          autor_nome: string;
          autor_tipo: string;
          autor_foto: string | null;
          autor_verificado: boolean;
          texto: string;
          foto: string | null;
          cidade: string;
          bairro: string | null;
          distancia_km: number | null;
          status: string;
          motivo: string | null;
          forcas: number;
          dei_forca: boolean;
          meu: boolean | null;
          quando: string;
          anuncio_id: string | null;
          anuncio_tipo: string | null;
          anuncio_titulo: string | null;
          anuncio_autor: string | null;
          anuncio_valor: number | null;
          anuncio_unidade: string | null;
          anuncio_regime: string | null;
          anuncio_bairro: string | null;
          anuncio_cidade: string | null;
          talento_id: string | null;
          talento_nome: string | null;
          talento_titulo: string | null;
          talento_foto: string | null;
          talento_bairro: string | null;
          talento_cidade: string | null;
        }[];
      };
      recado: {
        Args: { p_id: string };
        Returns: {
          id: string;
          autor_id: string;
          autor_nome: string;
          autor_tipo: string;
          autor_foto: string | null;
          autor_verificado: boolean;
          texto: string;
          foto: string | null;
          cidade: string;
          bairro: string | null;
          distancia_km: number | null;
          status: string;
          motivo: string | null;
          forcas: number;
          dei_forca: boolean;
          meu: boolean | null;
          quando: string;
          anuncio_id: string | null;
          anuncio_tipo: string | null;
          anuncio_titulo: string | null;
          anuncio_autor: string | null;
          anuncio_valor: number | null;
          anuncio_unidade: string | null;
          anuncio_regime: string | null;
          anuncio_bairro: string | null;
          anuncio_cidade: string | null;
          talento_id: string | null;
          talento_nome: string | null;
          talento_titulo: string | null;
          talento_foto: string | null;
          talento_bairro: string | null;
          talento_cidade: string | null;
        }[];
      };
      servidor_pegar_recados_ia: {
        Args: { p_chave: string; p_limite?: number };
        Returns: { recado_id: string; versao: string; texto: string; citado: string | null; modelo: string }[];
      };
      servidor_resultado_recado: {
        Args: {
          p_chave: string;
          p_recado: string;
          p_versao: string;
          p_decisao: string;
          p_categorias?: string[];
          p_explicacao?: string | null;
          p_modelo?: string | null;
        };
        Returns: string;
      };
      fila_recados: {
        Args: Record<PropertyKey, never>;
        Returns: {
          recado_id: string;
          situacao: string;
          texto: string;
          foto: string | null;
          status: string;
          autor_id: string;
          autor_nome: string;
          cidade: string;
          bairro: string | null;
          anuncio_titulo: string | null;
          denuncias_abertas: number;
          motivos: string[];
          detalhes: string[];
          ia_categorias: string[];
          ia_explicacao: string | null;
          criado_em: string;
        }[];
      };
      moderar_recado: {
        Args: { p_recado: string; p_decisao: string; p_nota?: string | null };
        Returns: undefined;
      };
      pedir_conexao: {
        Args: { p_com: string; p_mensagem?: string | null };
        // contato_liberado e motivo: o contato no convite (migração 20270626120000)
        Returns: { id: string; status: string; contato_liberado: boolean | null; motivo: string | null }[];
      };
      responder_conexao: {
        Args: { p_conexao: string; p_aceitar: boolean };
        Returns: undefined;
      };
      desfazer_conexao: {
        Args: { p_conexao: string };
        Returns: undefined;
      };
      minhas_conexoes: {
        Args: { p_outro?: string | null };
        Returns: {
          id: string;
          status: string;
          pedi: boolean;
          outro_id: string;
          outro_nome: string;
          outro_foto: string | null;
          outro_tipo: string;
          outro_cidade: string;
          outro_bairro: string | null;
          outro_na_vitrine: boolean;
          mensagem: string | null;
          criado_em: string;
          respondida_em: string | null;
          whatsapp: string | null;
          email: string | null;
          ultima_texto: string | null;
          ultima_em: string | null;
          ultima_minha: boolean | null;
          nao_lidas: number;
          contato_liberado: boolean | null;
        }[];
      };
      conversas_por_pessoa: {
        Args: { p_outro?: string | null };
        Returns: {
          outro_id: string;
          outro_nome: string;
          outro_foto: string | null;
          outro_tipo: string;
          outro_na_vitrine: boolean;
          conversa_id: string | null;
          conectados: boolean;
          vagas: Json;
          desde: string | null;
          ultima_texto: string | null;
          ultima_em: string | null;
          ultima_minha: boolean | null;
          nao_lidas: number;
          /** 20270204120000: marcada como não lida (conta como uma em nao_lidas) */
          marcada_nao_lida?: boolean | null;
        }[];
      };
      marcar_conversa_nao_lida_com: { Args: { p_outro: string }; Returns: undefined };
      minha_confirmacao_de_leitura: { Args: Record<PropertyKey, never>; Returns: boolean };
      mudar_confirmacao_de_leitura: { Args: { p_ligada: boolean }; Returns: undefined };
      abrir_conversa_com: {
        Args: { p_outro: string };
        Returns: string | null;
      };
      enviar_mensagem_para: {
        Args: { p_outro: string; p_texto: string };
        Returns: number;
      };
      marcar_conversa_lida_com: {
        Args: { p_outro: string };
        Returns: undefined;
      };
      estado_conexoes: {
        Args: { p_outros: string[] };
        Returns: { outro_id: string; conexao_id: string; status: string; pedi: boolean; contato_liberado: boolean }[];
      };
      responder_finalista: {
        Args: {
          p_token: string;
          p_id: string;
          p_decisao: string | null;
          p_comentario?: string | null;
          p_quem?: string | null;
        };
        Returns: string;
      };
      responder_perguntas: {
        Args: { p_anuncio: string; p_respostas: Json };
        Returns: undefined;
      };
      responder_curtida: {
        Args: { p_anuncio: string; p_perfil: string; p_decisao: string };
        Returns: string;
      };
      renovar_anuncio: {
        Args: { p_id: string };
        Returns: string;
      };
      meus_servicos: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string;
          oficio: string | null;
          categoria: string;
          titulo: string;
          descricao: string;
          pagamento_valor: number | null;
          pagamento_unidade: string | null;
          fotos: string[];
          atende: string[];
          horario: string | null;
          cidade: string;
          bairro: string;
          lat: number;
          lng: number;
          status: string;
          expira_em: string;
        }[];
      };
      avaliar: {
        Args: { p_anuncio: string; p_nota: number; p_comentario?: string | null };
        /** "publicada" ou "pendente" (esperando a IA) */
        Returns: string;
      };
      responder_avaliacao: {
        Args: { p_avaliacao: number; p_resposta: string };
        Returns: string;
      };
      denunciar_avaliacao: {
        Args: { p_avaliacao: number; p_motivo: string };
        Returns: undefined;
      };
      avaliacoes_publicas: {
        Args: { p_profissional: string; p_limite?: number };
        Returns: {
          id: number;
          nota: number;
          comentario: string | null;
          titulo_servico: string;
          anuncio_id: string | null;
          criado_em: string;
          autor_nome: string;
          autor_foto: string | null;
          resposta: string | null;
          respondida_em: string | null;
        }[];
      };
      minhas_avaliacoes_recebidas: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: number;
          nota: number;
          comentario: string | null;
          titulo_servico: string;
          anuncio_id: string | null;
          criado_em: string;
          autor_nome: string;
          autor_foto: string | null;
          resposta: string | null;
          resposta_status: string | null;
          denunciada: boolean;
        }[];
      };
      minha_avaliacao: {
        Args: { p_anuncio: string };
        Returns: { id: number; nota: number; comentario: string | null; status: string; criado_em: string }[];
      };
      nota_do_profissional: {
        Args: { p_profissional: string };
        Returns: { media: number | null; total: number }[];
      };
      /** a nota do processo seletivo de quem contrata (migração 20270928120000) */
      nota_do_processo: {
        Args: { p_empresa: string };
        Returns: { media: number | null; total: number }[];
      };
      /** as avaliações do processo seletivo, anônimas (migração 20270928120000) */
      avaliacoes_do_processo: {
        Args: { p_empresa: string; p_limite?: number };
        Returns: {
          id: number;
          nota: number;
          comentario: string | null;
          titulo_servico: string;
          anuncio_id: string | null;
          criado_em: string;
          autor_nome: string;
          autor_foto: string | null;
          resposta: string | null;
          respondida_em: string | null;
        }[];
      };
      posso_avaliar_processo: {
        Args: { p_anuncio: string };
        Returns: boolean;
      };
      fila_avaliacoes: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avaliacao_id: number;
          parte: string;
          situacao: string;
          texto: string | null;
          nota: number;
          titulo_servico: string;
          anuncio_id: string | null;
          escritor_id: string;
          escritor_nome: string;
          escritor_advertencias: number;
          profissional_id: string;
          profissional_nome: string;
          ia_categorias: string[];
          ia_explicacao: string | null;
          motivo_denuncia: string | null;
          criado_em: string;
        }[];
      };
      moderar_avaliacao: {
        Args: { p_avaliacao: number; p_parte: string; p_decisao: string };
        Returns: undefined;
      };
      admin_advertencias: {
        Args: { p_usuario: string };
        Returns: { id: number; origem: string; motivo: string; avaliacao_id: number | null; criado_em: string }[];
      };
      servidor_pegar_avaliacoes_ia: {
        Args: { p_chave: string; p_limite?: number };
        Returns: {
          avaliacao_id: number;
          parte: string;
          versao: string;
          texto: string | null;
          nota: number;
          titulo_servico: string;
          modelo: string;
        }[];
      };
      servidor_resultado_avaliacao: {
        Args: {
          p_chave: string;
          p_avaliacao: number;
          p_parte: string;
          p_versao: string;
          p_decisao: string;
          p_categorias?: string[];
          p_explicacao?: string | null;
          p_modelo?: string | null;
        };
        Returns: string;
      };
      salvar_meus_servicos: {
        Args: {
          p_servicos: {
            id?: string;
            oficio: string | null;
            categoria: string;
            titulo: string;
            descricao: string;
            pagamento_valor: number | null;
            pagamento_unidade: string | null;
            fotos: string[];
          }[];
          p_cidade: string;
          p_bairro: string;
          p_lat: number;
          p_lng: number;
          p_atende: string[];
          p_horario: string | null;
        };
        Returns: number;
      };
      salvar_perfil: {
        Args: {
          p_nome: string;
          p_tipo: string;
          p_cidade: string;
          p_bairro: string | null;
          p_sobre: string | null;
          p_servicos: string[];
          p_foto: string | null;
          p_whatsapp: string | null;
          p_email: string | null;
          p_receber_emails?: boolean;
          /** só agências; aceita com ou sem pontuação */
          p_cnpj?: string | null;
        };
        Returns: undefined;
      };
      vagas_para_descobrir: {
        Args: { p_limite?: number };
        Returns: {
          id: string;
          titulo: string;
          /** até 600 letras */
          descricao: string;
          categoria: string;
          regime: string | null;
          pagamento_valor: number | null;
          pagamento_unidade: string | null;
          beneficios: string | null;
          horario: string | null;
          vagas: number;
          cidade: string;
          bairro: string;
          lat: number;
          lng: number;
          criado_em: string;
          autor_id: string;
          autor_nome: string;
          autor_tipo: string;
          autor_verificado: boolean;
          contratante: string | null;
          contratante_confidencial: boolean;
          pede_curriculo: boolean;
          curtidas_7d: number;
          salvas_7d: number;
          minha_curtida: string | null;
          salva: boolean;
          dispensada: boolean;
        }[];
      };
      usar_ia_indicacoes: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      minha_casa: {
        Args: Record<PropertyKey, never>;
        Returns: { cep: string; cidade: string; bairro: string; lat: number; lng: number }[];
      };
      garantir_cliente: { Args: { p_nome: string }; Returns: string };
      meu_ultimo_endereco: {
        Args: Record<PropertyKey, never>;
        Returns: {
          cep: string | null;
          endereco: string | null;
          cidade: string;
          bairro: string;
          lat: number;
          lng: number;
        }[];
      };
      cnpj_valido: {
        Args: { p_cnpj: string };
        Returns: boolean;
      };
      excluir_minha_conta:
        | { Args: Record<PropertyKey, never>; Returns: undefined }
        /** migração 20270113120000: com o motivo (opcional) */
        | { Args: { p_motivo: string | null }; Returns: undefined };
      fila_moderacao: {
        Args: Record<PropertyKey, never>;
        Returns: {
          anuncio_id: string;
          titulo: string;
          tipo: string;
          status: string;
          cidade: string;
          bairro: string;
          criado_em: string;
          autor_id: string;
          autor_nome: string;
          denuncias_abertas: number;
          motivos: string[];
          detalhes: string[];
          ia_retido: boolean;
          ia_falhou: boolean;
          ia_categorias: string[];
          ia_explicacao: string | null;
        }[];
      };
      moderar_anuncio: {
        Args: { p_anuncio: string; p_decisao: string; p_nota?: string | null };
        Returns: undefined;
      };
      eh_moderador: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      admin_salvar_ia_por_funcionalidade: {
        Args: { p_modelos: Json; p_apelido: string | null };
        Returns: undefined;
      };
      admin_convites_email: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      admin_convites_email_por_dia: {
        Args: { p_por_dia: number };
        Returns: undefined;
      };
      servidor_whatsapp_convite_instagram: {
        /** p_marcas_fluxo: os passos em que o convite não sai (migração 20270929120000) */
        Args: { p_chave: string; p_marca: string; p_marcas_ok: string[]; p_marcas_fluxo?: string[] };
        Returns: Json;
      };
      /** o aceite da IA (migração 20271001120000) */
      servidor_ia_aceita: { Args: { p_chave: string; p_conversa: string }; Returns: boolean };
      servidor_ia_aceitar: { Args: { p_chave: string; p_conversa: string; p_origem: string; p_aviso: string }; Returns: boolean };
      servidor_ia_tirar_aceite: { Args: { p_chave: string; p_conversa: string }; Returns: number };
      servidor_whatsapp_midias_esperando: { Args: { p_chave: string; p_conversa: string }; Returns: Json };
      servidor_whatsapp_midias_dispensar: { Args: { p_chave: string; p_conversa: string }; Returns: number };
      aceitar_ia_do_curriculo: { Args: { p_aviso: string }; Returns: boolean };
      /** o lembrete do currículo pela metade (migração 20270929120000) */
      servidor_whatsapp_curriculo_pela_metade: {
        Args: { p_chave: string; p_marcas: string[]; p_marca_lembrete: string };
        Returns: Json;
      };
      admin_whatsapp_instagram: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      admin_whatsapp_publicar_aqui: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      admin_salvar_whatsapp_publicar_aqui: {
        Args: { p_ligado: boolean };
        Returns: undefined;
      };
      servidor_whatsapp_vaga_para_publicar: {
        Args: { p_chave: string; p_conversa: string; p_token: string };
        Returns: Json;
      };
      equipe_buscar_contas: {
        Args: { p_busca: string };
        Returns: { id: string; nome: string; tipo: string; email: string | null; cnpj: string | null; ja_tem: string[] }[];
      };
      equipe_liberar_promocao: { Args: { p_conta: string; p_recursos: string[]; p_ate: string }; Returns: Json };
      equipe_tirar_promocao: { Args: { p_conta: string; p_recurso: string }; Returns: boolean };
      equipe_empresas_esperando: {
        Args: { p_conta?: string };
        Returns: Json;
      };
      equipe_link_de_acesso_esperando: {
        Args: { p_conta: string };
        Returns: string | null;
      };
      equipe_marcar_empresa_avisada: {
        Args: { p_conta: string; p_pessoas?: number };
        Returns: string;
      };
      // Admin › Ainda contratando? (migração 20280120120000)
      equipe_ainda_contratando: { Args: never; Returns: Json };
      equipe_ainda_contratando_chamei: { Args: { p_conta: string }; Returns: string };
      equipe_ainda_contratando_avisar: { Args: never; Returns: number };
      equipe_achar_empresa: { Args: { p_texto: string; p_cidade?: string | null; p_limite?: number }; Returns: Json };
      equipe_achar_empresa_chamei: { Args: { p_cnpj: string; p_vaga?: string | null }; Returns: string };
      admin_whatsapp_modo_teste: { Args: never; Returns: Json };
      admin_whatsapp_mandar_de_novo: { Args: { p_vaga: string }; Returns: Json };
      servidor_whatsapp_reenvios: { Args: { p_chave: string }; Returns: Json };
      servidor_whatsapp_reenvio_feito: { Args: { p_chave: string; p_lote: string; p_resultado: string }; Returns: undefined };
      servidor_whatsapp_lugar_das_vagas: {
        Args: {
          p_chave: string;
          p_conversa: string;
          p_bairro?: string | null;
          p_cidade?: string | null;
          // migração 20270926120000 (o lugar de fora)
          p_fora?: string | null;
          p_trocar?: boolean;
        };
        Returns: Json;
      };
      // migração 20270927120000 (candidatar-se pelo WhatsApp)
      servidor_whatsapp_candidatar_ligado: { Args: { p_chave: string }; Returns: boolean };
      servidor_whatsapp_vaga_para_candidatar: { Args: { p_chave: string; p_conversa: string; p_anuncio: string }; Returns: Json };
      servidor_whatsapp_candidatura_responder: {
        Args: { p_chave: string; p_conversa: string; p_pergunta: string; p_valor: string };
        Returns: Json;
      };
      servidor_whatsapp_candidatura_da_vez: { Args: { p_chave: string; p_conversa: string }; Returns: Json };
      servidor_whatsapp_candidatura_cancelar: { Args: { p_chave: string; p_conversa: string }; Returns: boolean };
      servidor_whatsapp_candidatar: { Args: { p_chave: string; p_conversa: string; p_nome?: string | null }; Returns: Json };
      // migração 20271024120000 (o convite do currículo encaminhado pelo WhatsApp)
      servidor_whatsapp_convite_pelo_codigo: { Args: { p_chave: string; p_codigo: string }; Returns: Json };
      // migração 20271028120000 (os registros de acesso)
      servidor_registrar_acesso: {
        Args: { p_chave: string; p_evento: string; p_ip: string; p_navegador?: string; p_anuncio?: string };
        Returns: undefined;
      };
      admin_registros_de_acesso: {
        Args: { p_conta?: string; p_ip?: string; p_desde?: string; p_ate?: string; p_limite?: number };
        Returns: Json;
      };
      // migração 20271029120000 (conferir o CPF de quem publica vaga sem CNPJ)
      meu_cpf: { Args: Record<string, never>; Returns: Json };
      responsaveis_das_contas: {
        Args: { p_contas: string[] };
        Returns: { conta_id: string; responsavel: string }[];
      };
      contas_com_cpf_conferido: { Args: { p_contas: string[] }; Returns: string[] };
      servidor_tentativas_cpf: { Args: { p_chave: string }; Returns: number };
      servidor_anotar_cpf: {
        Args: {
          p_chave: string;
          p_resultado: string;
          p_fonte?: string;
          p_pedido?: string;
          p_cpf_hash?: string;
          p_motivo?: string;
        };
        Returns: undefined;
      };
      servidor_guardar_cpf: {
        Args: {
          p_chave: string;
          p_cpf_cifrado: string;
          p_cpf_hash: string;
          p_cpf_final: string;
          p_nome: string;
          p_fonte: string;
          p_pedido?: string;
        };
        Returns: Json;
      };
      admin_config_cpf: { Args: Record<string, never>; Returns: Json };
      admin_mudar_config_cpf: { Args: { p_ligado: boolean; p_escopo: string }; Returns: Json };
      admin_cpf_da_conta: { Args: { p_conta: string }; Returns: Json };
      admin_cpf_cifrado: { Args: { p_conta: string }; Returns: string };
      // migração 20271103120000 (quem falta confirmar o CPF)
      admin_cpf_pendentes: { Args: { p_escopo?: string | null }; Returns: Json };
      // migração 20271102120000 (denunciar nas conversas; a equipe no WhatsApp)
      denunciar_conversa: {
        Args: { p_outro: string; p_motivo: string; p_detalhes?: string | null; p_anuncio?: string | null };
        Returns: Json;
      };
      servidor_whatsapp_denuncia: { Args: { p_chave: string; p_conversa: string; p_detalhes: string }; Returns: Json };
      servidor_whatsapp_espera_da_equipe: { Args: { p_chave: string; p_conversa: string }; Returns: Json };
      servidor_whatsapp_voltar_ao_automatico: { Args: { p_chave: string; p_conversa: string }; Returns: boolean };
      admin_denuncias_conversa: { Args: { p_status?: string }; Returns: Json };
      admin_resolver_denuncia_conversa: {
        Args: { p_id: number; p_status: string; p_nota?: string | null };
        Returns: undefined;
      };
      admin_whatsapp_contexto: { Args: { p_conversa: string }; Returns: Json };
      // migração 20280112120000 (a resposta já escrita na conversa)
      admin_whatsapp_rascunho: { Args: { p_conversa: string }; Returns: string | null };
      admin_whatsapp_rascunho_apagar: { Args: { p_conversa: string }; Returns: undefined };
      // migração 20271026120000 (a vaga da candidatura que acabou de sair)
      servidor_whatsapp_vaga_da_candidatura: { Args: { p_chave: string; p_conversa: string }; Returns: Json };
      // migração 20280210120000 (as candidaturas que saíram com o currículo)
      servidor_candidaturas_do_curriculo: {
        Args: { p_chave: string; p_perfil: string };
        Returns: { id: string; titulo: string; status: string }[];
      };
      // migração 20271019120000 (o mês no Publike)
      servidor_avisar_mes_no_publike: {
        Args: { p_chave: string; p_limite?: number; p_agora?: boolean };
        Returns: number;
      };
      // migração 20271018120000 (encaminhar o currículo pelo WhatsApp)
      servidor_whatsapp_vagas_da_conta: { Args: { p_chave: string; p_conversa: string }; Returns: Json };
      servidor_whatsapp_guardar_encaminhado: {
        Args: { p_chave: string; p_conversa: string; p_conta: string; p_nome: string; p_curriculo: Json | null };
        Returns: string;
      };
      servidor_whatsapp_convite_de_fora: {
        Args: { p_chave: string; p_conversa: string; p_anuncio: string; p_encaminhado?: string | null };
        Returns: Json;
      };
      // migração 20270926120000 (o tipo de contratação na conversa)
      servidor_whatsapp_regime_das_vagas: {
        Args: { p_chave: string; p_conversa: string; p_token: string | null; p_regime: string };
        Returns: Json;
      };
      servidor_whatsapp_tokens_do_lote: {
        Args: { p_chave: string; p_conversa: string; p_token: string };
        Returns: string[];
      };
      servidor_whatsapp_aceite_pela_conversa: {
        Args: { p_chave: string; p_conversa: string };
        Returns: Json;
      };
      servidor_whatsapp_publicar_aqui: {
        Args: { p_chave: string; p_conversa: string; p_token: string; p_nome: string; p_registro: Json };
        Returns: Json;
      };
      admin_salvar_instagram_whatsapp: {
        Args: { p_ligado: boolean; p_minutos: number };
        Returns: undefined;
      };
      servidor_registrar_procura: {
        Args: {
          p_chave: string;
          p_funcoes: string[];
          p_cidade: string | null;
          p_regiao: string | null;
          p_quem: string;
          p_origem?: string;
        };
        Returns: number;
      };
      admin_procura_e_oferta: {
        Args: { p_dias?: number; p_minimo?: number };
        Returns: { funcao: string; pessoas: number; vagas: number; por_vaga: number | null; desde: string | null }[];
      };
      servidor_atendem_vagas: {
        Args: { p_chave: string; p_limite?: number; p_agora?: boolean };
        Returns: { anuncio_id: string; conta_id: string; titulo: string; minimo: number }[];
      };
      servidor_atendem_dados: {
        Args: { p_chave: string; p_anuncio: string };
        Returns: Json;
      };
      servidor_atendem_avisar: {
        Args: { p_chave: string; p_anuncio: string; p_perfis: string[]; p_texto: string };
        Returns: boolean;
      };
      admin_atendem: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      admin_atendem_config: {
        Args: { p_ligado: boolean | null; p_minimo: number | null };
        Returns: undefined;
      };
      config_ia_usos: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      admin_salvar_ia_usos: {
        Args: { p_usos: Json };
        Returns: undefined;
      };
      config_publica: {
        Args: Record<PropertyKey, never>;
        Returns: { ia_melhorar_texto: boolean; ia_modelo: string; ia_modelos: Json; ia_apelido: string | null }[];
      };
      logo_emails: {
        Args: Record<PropertyKey, never>;
        Returns: { mostrar: boolean; url: string | null }[];
      };
      enviar_sugestao: {
        Args: { p_tipo: string; p_texto: string; p_pagina: string | null; p_email: string | null };
        Returns: number;
      };
      assistente_ligado: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      servidor_usar_ia_visitante: {
        Args: { p_chave: string; p_quem: string; p_limite: number; p_teto: number };
        Returns: boolean;
      };
      servidor_usar_assistente: {
        Args: { p_chave: string; p_quem: string; p_limite: number };
        Returns: boolean;
      };
      minha_conta_suspensa: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      usar_ia_resumo: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      talentos_para_vaga: {
        Args: { p_anuncio: string };
        Returns: {
          perfil_id: string;
          nome: string;
          foto: string | null;
          cidade: string;
          bairro: string | null;
          escolaridade: string | null;
          curso: string | null;
          experiencias: Json;
          cursos: string[];
          cnh: string | null;
          disponibilidade: string[];
          atualizado_em: string;
          convidado: boolean;
          titulo: string | null;
          habilidades: string[];
          estudos: Json;
          estudando?: Json | null;
        }[];
      };
      convidar_para_vaga: {
        Args: { p_anuncio: string; p_perfil: string };
        Returns: undefined;
      };
      /** desfazer o convite enquanto a pessoa não curtiu (migração 20270629120000) */
      desconvidar: {
        Args: { p_anuncio: string; p_perfil: string };
        Returns: undefined;
      };
      /** o jeito de trabalhar (migração 20270309120000) */
      /** o arquivo de vagas para outros sites (migração 20270310120000) */
      vagas_para_o_feed: { Args: { p_limite?: number }; Returns: Json };
      /** o processo da conta e o padrão das vagas novas (migração 20270315120000) */
      processo_da_conta: { Args: Record<string, never>; Returns: Json };
      salvar_processo: { Args: { p: Json }; Returns: undefined };
      pular_regra: { Args: { p_anuncio: string; p_perfil: string; p_regra: string; p_motivo: string }; Returns: undefined };
      marcar_motivo_saida: { Args: { p_anuncio: string; p_perfis: string[]; p_motivo: string | null }; Returns: number };
      numeros_saidas: {
        Args: { p_dias?: number | null; p_anuncio?: string | null };
        Returns: { motivo: string; pessoas: number }[];
      };
      pedir_documentos: {
        Args: { p_anuncio: string; p_perfil: string; p_inicio: string; p_documentos: string[] };
        Returns: string;
      };
      padroes_da_conta: { Args: Record<string, never>; Returns: Json };
      salvar_padroes: { Args: { p: Json }; Returns: undefined };
      aplicar_padroes: { Args: { p_o_que: string[] }; Returns: number };
      marcar_dispensar_eliminados: { Args: { p_anuncio: string; p_ligado: boolean }; Returns: undefined };
      /** o chat em cada match, no Admin › Curtidas (migração 20270314120000) */
      admin_chat_das_curtidas: {
        Args: { p_anuncios: string[] };
        Returns: {
          anuncio_id: string;
          perfil_id: string;
          empresa_escreveu_em: string | null;
          pessoa_escreveu_em: string | null;
          pessoa_respondeu_em: string | null;
          empresa_respondeu_em: string | null;
          humanas: number;
          automaticas: number;
        }[];
      };
      /** os documentos da admissão (migração 20270312120000) */
      meus_documentos_admissao: { Args: { p_anuncio: string }; Returns: Json };
      aceitar_termo_documentos: { Args: { p_anuncio: string }; Returns: undefined };
      documento_registrar: { Args: { p_anuncio: string; p_item: string; p_caminhos: string[] }; Returns: string[] };
      documento_vou_levar: { Args: { p_anuncio: string; p_item: string; p_levar: boolean }; Returns: string[] };
      documentos_apagar_meus: { Args: { p_anuncio: string }; Returns: string[] };
      documentos_da_vaga: { Args: { p_anuncio: string }; Returns: Json[] };
      documentos_do_contratado: { Args: { p_anuncio: string; p_perfil: string }; Returns: Json };
      documentos_entregues: { Args: { p_anuncio: string; p_perfil: string }; Returns: string };
      documentos_pendentes_da_conta: {
        Args: Record<string, never>;
        Returns: {
          anuncio_id: string;
          perfil_id: string;
          nome: string;
          vaga: string;
          inicio: string;
          total: number;
          enviados: number;
          levar: number;
        }[];
      };
      servidor_lembrete_documentos: { Args: { p_chave: string }; Returns: number };
      servidor_documentos_vencidos: {
        Args: { p_chave: string; p_limite?: number };
        Returns: { proposta_id: string; caminho: string }[];
      };
      servidor_documentos_apagados: { Args: { p_chave: string; p_propostas: string[] }; Returns: number };
      /** quantos comentários cada vaga tem, no feed (migração 20270319120000) */
      comentarios_das_vagas: {
        Args: { p_ids: string[] };
        Returns: {
          anuncio_id: string;
          comentarios: number;
          ligados: boolean;
          ultimo_nome: string | null;
          ultimo_texto: string | null;
          ultimo_em: string | null;
        }[];
      };
      /** os comentários nas vagas (migração 20270318120000) */
      comentarios_da_vaga: { Args: { p_anuncio: string }; Returns: Json };
      comentarios_das_minhas_vagas: {
        Args: { p_anuncios: string[] };
        Returns: { anuncio_id: string; comentarios: number; sem_resposta: number }[];
      };
      comentar: {
        Args: { p_anuncio: string; p_texto: string; p_resposta_a?: string | null };
        Returns: { id: string; status: string }[];
      };
      editar_comentario: { Args: { p_comentario: string; p_texto: string }; Returns: string };
      apagar_comentario: { Args: { p_comentario: string }; Returns: undefined };
      esconder_comentario: { Args: { p_comentario: string; p_esconder?: boolean }; Returns: undefined };
      ligar_comentarios: { Args: { p_anuncio: string; p_ligado: boolean }; Returns: undefined };
      denunciar_comentario: {
        Args: { p_comentario: string; p_motivo: string; p_detalhes?: string | null };
        Returns: undefined;
      };
      servidor_pegar_comentarios_ia: {
        Args: { p_chave: string; p_limite?: number };
        Returns: {
          comentario_id: string;
          versao: string;
          texto: string;
          vaga: string;
          respondendo: string | null;
          de_quem_publicou: boolean;
          modelo: string;
        }[];
      };
      servidor_resultado_comentario: {
        Args: {
          p_chave: string;
          p_comentario: string;
          p_versao: string;
          p_decisao: string;
          p_categorias?: string[];
          p_explicacao?: string | null;
          p_modelo?: string | null;
        };
        Returns: string;
      };
      fila_comentarios: {
        Args: Record<string, never>;
        Returns: {
          comentario_id: string;
          situacao: string;
          texto: string;
          status: string;
          motivo: string | null;
          autor_id: string;
          autor_nome: string;
          anuncio_id: string;
          anuncio_titulo: string;
          denuncias_abertas: number;
          motivos: string[];
          ia_categorias: string[];
          ia_explicacao: string | null;
          criado_em: string;
        }[];
      };
      moderar_comentario: {
        Args: { p_comentario: string; p_decisao: string; p_nota?: string | null };
        Returns: undefined;
      };
      /** a indicação por e-mail e as dicas de novidade (migração 20270317120000) */
      indicar_por_email: { Args: { p_anuncio: string; p_email: string; p_nome?: string | null }; Returns: string };
      ver_indicacao_email: {
        Args: { p_codigo: string };
        Returns: {
          anuncio_id: string;
          titulo: string;
          no_ar: boolean;
          lugar: string;
          valor: string | null;
          empresa: string;
          quem: string;
          indicador_id: string;
          nome: string | null;
          email: string | null;
          valida: boolean;
        }[];
      };
      usar_indicacao_email: { Args: { p_codigo: string }; Returns: { anuncio_id: string; codigo: string }[] };
      sair_das_indicacoes: { Args: { p_codigo: string }; Returns: boolean };
      minhas_dicas_vistas: { Args: Record<string, never>; Returns: string[] };
      marcar_dica_vista: { Args: { p_chave: string; p_usou?: boolean }; Returns: undefined };
      admin_numeros_dicas: {
        Args: Record<string, never>;
        Returns: { chave: string; vistas: number; usaram: number; primeira: string }[];
      };
      /** a indicação (migração 20270311120000) */
      criar_link_indicacao: { Args: { p_anuncio: string; p_nome: string }; Returns: string };
      registrar_indicacao: { Args: { p_anuncio: string; p_codigo: string; p_origem: string }; Returns: boolean };
      links_indicacao_da_vaga: {
        Args: { p_anuncio: string };
        Returns: {
          id: string;
          nome: string;
          codigo: string;
          de_pessoa: boolean;
          indicados: number;
          contratados: number;
          criado_em: string;
        }[];
      };
      indicacoes_da_vaga: { Args: { p_anuncio: string }; Returns: { perfil_id: string; indicado_por: string }[] };
      indicados_das_vagas: {
        Args: { p_anuncios: string[] };
        Returns: { anuncio_id: string; indicados: number; contratados: number }[];
      };
      jeitos_de_trabalhar: { Args: { p_perfis: string[] }; Returns: { perfil_id: string; jeito: string[] }[] };
      /** buscas salvas de Talentos (migração 20270308120000) */
      salvar_busca_talentos: {
        Args: { p_nome: string; p_texto: string | null; p_cidade: string | null; p_avisar?: boolean };
        Returns: string;
      };
      servidor_avisar_buscas_talentos: { Args: { p_chave: string }; Returns: number };
      /** o cliente da agência (migração 20270307120000): sem login, pelo token do link */
      portal_do_cliente: { Args: { p_token: string }; Returns: Json };
      portal_pedir_vaga: {
        Args: {
          p_token: string;
          p_cargo: string;
          p_quantidade?: number;
          p_salario?: string | null;
          p_horario?: string | null;
          p_local?: string | null;
          p_requisitos?: string | null;
          p_para_quando?: string | null;
          p_observacoes?: string | null;
          p_quem?: string | null;
        };
        Returns: string;
      };
      portal_cancelar_pedido: { Args: { p_token: string; p_pedido: string }; Returns: undefined };
      /** a agência: o link do cliente, os pedidos e o que fazer com eles */
      link_do_cliente: { Args: { p_cliente: string; p_acao?: string | null }; Returns: Json };
      pedidos_da_agencia: { Args: { p_cliente?: string | null }; Returns: Json };
      responder_pedido: {
        Args: {
          p_pedido: string;
          p_acao: string;
          p_data?: string | null;
          p_motivo?: string | null;
          p_anuncio?: string | null;
        };
        Returns: Json;
      };
      resumo_dos_pedidos: { Args: Record<string, never>; Returns: Json };
      /** convidar vários (migração 20270305120000): {enviados, fora: [{perfil_id, motivo}], faltam} */
      convidar_varios: {
        Args: { p_anuncio: string; p_perfis: string[]; p_recado?: string | null };
        Returns: Json;
      };
      /** {enviados, curtiram, faltam_hoje} (migração 20270305120000) */
      convites_da_vaga: {
        Args: { p_anuncio: string };
        Returns: Json;
      };
      /** os testes Publike (migração 20261204120000) */
      avaliacoes_biblioteca: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          tipo: string;
          area: string | null;
          titulo: string;
          descricao: string | null;
          questoes: number;
          da_casa: boolean;
        }[];
      };
      avaliacao_modelo: { Args: { p_modelo: string }; Returns: Json };
      avaliacao_salvar_da_casa: {
        Args: { p_id: string | null; p_titulo: string; p_descricao: string | null; p_questoes: Json };
        Returns: string;
      };
      avaliacao_apagar_da_casa: { Args: { p_id: string }; Returns: undefined };
      avaliacoes_salvar_na_vaga: { Args: { p_anuncio: string; p_itens: Json }; Returns: undefined };
      avaliacoes_da_vaga: {
        Args: { p_anuncio: string };
        Returns: {
          modelo_id: string;
          tipo: string;
          titulo: string;
          descricao: string | null;
          questoes: number;
          obrigatoria: boolean;
          da_casa: boolean;
        }[];
      };
      avaliacao_pedir: { Args: { p_anuncio: string; p_perfil: string; p_modelo: string }; Returns: string };
      avaliacoes_resultados: {
        Args: { p_anuncio: string };
        Returns: {
          id: string;
          perfil_id: string;
          modelo_id: string;
          titulo: string;
          tipo: string;
          status: string;
          vencida: boolean;
          pontos: number | null;
          maximo: number | null;
          por_competencia: Json | null;
          pedida_em: string;
          feita_em: string | null;
          /** migração 20261225120000: o tempo que levou, o limite, se passou dele e as saídas da tela */
          tempo_segundos: number | null;
          limite_minutos: number | null;
          fora_do_tempo: boolean;
          saidas: number;
        }[];
      };
      avaliacao_respostas: { Args: { p_id: string }; Returns: Json };
      avaliacao_da_vaga_para_mim: { Args: { p_anuncio: string; p_modelo: string }; Returns: string };
      avaliacao_para_fazer: { Args: { p_id: string }; Returns: Json };
      avaliacao_aceitar: { Args: { p_id: string; p_mais_tempo?: boolean }; Returns: Json };
      avaliacao_enviar: { Args: { p_id: string; p_respostas: Json; p_saidas?: number }; Returns: Json };
      minhas_avaliacoes: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          anuncio_id: string;
          modelo_id: string;
          vaga: string;
          empresa: string;
          titulo: string;
          tipo: string;
          status: string;
          vencida: boolean;
          prazo: string;
          pontos: number | null;
          maximo: number | null;
          feita_em: string | null;
        }[];
      };
      servidor_limpar_avaliacoes: { Args: { p_chave: string }; Returns: number };
      /** o copiloto (migração 20261203120000): só para as contas liberadas no admin */
      copiloto_liberado: { Args: Record<string, never>; Returns: boolean };
      /** migração 20261226120000: a vaga usa a Triagem com IA (o aviso para o candidato) */
      vaga_usa_triagem: { Args: { p_anuncio: string }; Returns: boolean };
      /** migração 20261227120000: a Triagem lê sozinha (só pela chave do servidor) */
      servidor_copiloto_vagas_sem_criterios: {
        Args: { p_chave: string; p_limite?: number };
        Returns: { anuncio_id: string; conta_id: string; vaga: Json }[];
      };
      servidor_copiloto_criterios_automaticos: {
        Args: { p_chave: string; p_anuncio: string; p_criterios: Json };
        Returns: string | null;
      };
      servidor_copiloto_fila: {
        Args: { p_chave: string; p_limite?: number };
        Returns: {
          anuncio_id: string;
          conta_id: string;
          perfil_id: string;
          versao: string;
          criterios: Json;
          vaga_titulo: string;
          vaga_descricao: string | null;
          perguntas: Json;
          curriculo: Json;
          curriculo_em: string;
          nome: string | null;
          bairro: string | null;
          cidade: string | null;
          respostas: Json;
          mensagem: string | null;
        }[];
      };
      servidor_copiloto_vagas_para_ler: {
        Args: { p_chave: string; p_limite?: number; p_anuncio?: string };
        Returns: {
          anuncio_id: string;
          conta_id: string;
          vaga: Json;
          triagem_perguntas: Json;
          criterios: Json;
          versao: string;
          teto: number;
          restam: number;
        }[];
      };
      servidor_copiloto_candidatos_da_vaga: {
        Args: { p_chave: string; p_anuncio: string };
        Returns: {
          perfil_id: string;
          curtido_em: string;
          curriculo: Json;
          curriculo_em: string;
          nome: string | null;
          bairro: string | null;
          cidade: string | null;
          respostas: Json;
          mensagem: string | null;
          lido: boolean;
        }[];
      };
      servidor_copiloto_vaga_conferida: {
        Args: { p_chave: string; p_anuncio: string; p_em: string };
        Returns: undefined;
      };
      servidor_copiloto_guardar: {
        Args: {
          p_chave: string;
          p_anuncio: string;
          p_perfil: string;
          p_versao: string;
          p_curriculo_em: string;
          p_resultado: Json;
          p_atende: number;
          p_obrigatorios_ok: boolean;
          p_modelo: string;
        };
        Returns: boolean;
      };
      testes_liberado: { Args: Record<string, never>; Returns: boolean };
      recursos_pagos: { Args: Record<string, never>; Returns: Json };
      experimentar_recurso: { Args: { p_recurso: string }; Returns: string };
      quero_continuar: { Args: { p_recurso: string }; Returns: undefined };
      // pagamentos (migração 20261218120000)
      pagamentos_da_conta: { Args: Record<string, never>; Returns: Json };
      minhas_faturas: { Args: Record<string, never>; Returns: Json };
      minha_fatura: { Args: { p_id: string }; Returns: Json };
      situacao_da_cobranca: { Args: { p_id: string }; Returns: string | null };
      servidor_pagamento_contexto: { Args: { p_chave: string; p_conta: string }; Returns: Json };
      servidor_pagamento_tentativa: { Args: { p_chave: string; p_conta: string }; Returns: boolean };
      servidor_pagamento_cliente: {
        Args: {
          p_chave: string;
          p_conta: string;
          p_asaas_id: string;
          p_cpf_cnpj: string;
          p_nome: string;
          p_email: string;
          p_sandbox?: boolean;
        };
        Returns: undefined;
      };
      servidor_pagamento_assinatura: {
        Args: {
          p_chave: string;
          p_conta: string;
          p_plano: string;
          p_forma: string;
          p_asaas_id: string;
          p_checkout_id: string;
          p_proxima: string;
          p_sandbox?: boolean;
        };
        Returns: string;
      };
      servidor_pagamento_no_sandbox: { Args: { p_chave: string; p_conta: string }; Returns: boolean };
      servidor_pagamento_vincular: { Args: { p_chave: string; p_sub: Json }; Returns: Json };
      servidor_pagamento_cobranca: { Args: { p_chave: string; p_pag: Json }; Returns: Json };
      // a compra avulsa: os 30 dias, a troca de faixa e o arrependimento (migração 20270416120000)
      servidor_pagamento_avulsa: { Args: { p_chave: string; p_pag: Json }; Returns: Json };
      impulso_da_vaga: { Args: { p_anuncio: string }; Returns: Json };
      meus_impulsos: { Args: Record<PropertyKey, never>; Returns: Json };
      impulsionar_sem_pagar: { Args: { p_anuncio: string; p_jeito: string }; Returns: Json };
      // a origem (o anúncio no Google, o link na geral ou o quadro): migração 20270519120000
      contar_visita_do_impulso: {
        Args: { p_codigo: string; p_anuncio: string; p_visitante: string; p_origem?: string };
        Returns: boolean;
      };
      // pela vaga e pelo navegador (migração 20270519120000) ou, antes, pelo código guardado
      contar_curtida_do_impulso: {
        Args: { p_visitante: string; p_anuncio: string } | { p_codigo: string; p_visitante: string; p_anuncio: string };
        Returns: boolean;
      };
      // o pacote de candidatos (migração 20270519120000)
      parar_pacote: { Args: { p_impulso: string }; Returns: Json };
      usar_saldo_de_candidatos: { Args: { p_anuncio: string; p_candidatos: number }; Returns: Json };
      servidor_compra_pacote: {
        Args: {
          p_chave: string;
          p_conta: string;
          p_anuncio: string;
          p_candidatos: number;
          p_forma: string;
          p_sandbox: boolean;
        };
        Returns: Json;
      };
      servidor_geral_do_dia: { Args: { p_chave: string }; Returns: Json };
      servidor_geral_feita: { Args: { p_chave: string; p_valor: number; p_erro: string | null }; Returns: undefined };
      // os números da campanha geral no mês (migração 20270528120000)
      servidor_medir_geral: { Args: { p_chave: string }; Returns: Json };
      servidor_geral_medida: { Args: { p_chave: string; p_medida: Json }; Returns: undefined };
      admin_medir_geral_agora: { Args: Record<string, never>; Returns: boolean };
      admin_numeros_da_geral: { Args: { p_de?: string | null; p_ate?: string | null }; Returns: Json };
      // os grupos da campanha geral por função e por cidade (migração 20270522120000)
      servidor_grupos_da_geral: { Args: { p_chave: string }; Returns: Json };
      servidor_grupo_da_geral: { Args: { p_chave: string; p_grupo: Json }; Returns: undefined };
      servidor_grupos_feita: { Args: { p_chave: string; p_erro: string | null }; Returns: undefined };
      admin_grupos_da_geral: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_salvar_grupos: { Args: { p_config: Json }; Returns: Json };
      servidor_raios_da_geral: { Args: { p_chave: string }; Returns: Json };
      agendar_remocao: {
        Args: { p_anuncio: string; p_horas: number; p_nota: string | null; p_so_sem_resposta: boolean };
        Returns: Json;
      };
      cancelar_remocao: { Args: { p_anuncio: string }; Returns: undefined };
      remocoes_agendadas: { Args: { p_anuncios: string[] }; Returns: Json };
      servidor_remover_agendados: { Args: { p_chave: string }; Returns: Json };
      servidor_raio_da_geral: { Args: { p_chave: string; p_raio: Json }; Returns: undefined };
      servidor_raios_feita: { Args: { p_chave: string; p_erro: string | null; p_medida: boolean }; Returns: undefined };
      admin_raios_da_geral: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_salvar_raios: { Args: { p_config: Json }; Returns: Json };
      admin_dar_pacotes: {
        Args: { p_anuncios: string[]; p_candidatos: number; p_dias: number | null; p_avisar: boolean };
        Returns: Json;
      };
      servidor_impulso_palavras_ia: { Args: { p_chave: string; p_id: string }; Returns: Json };
      servidor_impulso_salvar_palavras_ia: { Args: { p_chave: string; p_id: string; p_ia: Json }; Returns: undefined };
      servidor_impulso_palavras_em: { Args: { p_chave: string; p_id: string }; Returns: string | null };
      servidor_impulso_palavras_feitas: { Args: { p_chave: string; p_id: string }; Returns: undefined };
      vagas_impulsionadas: {
        Args: Record<PropertyKey, never>;
        // o código do impulso: migração 20270519120000
        Returns: { anuncio_id: string; desde: string; codigo?: string | null }[];
      };
      contar_passo_do_impulso: {
        Args: { p_codigo: string; p_visitante: string; p_anuncio: string; p_passo: string };
        Returns: boolean;
      };
      servidor_compra_impulso: {
        Args: {
          p_chave: string;
          p_conta: string;
          p_anuncio: string;
          p_dias: number;
          p_forma: string;
          p_sandbox: boolean;
          // o Rápido: os dias curtos do plano, com o mesmo preço (migração 20270516120000)
          p_rapido?: boolean;
        };
        Returns: Json;
      };
      servidor_impulso_cancelar: { Args: { p_chave: string; p_conta: string; p_id: string }; Returns: Json };
      servidor_impulsos_para_cuidar: { Args: { p_chave: string }; Returns: Json };
      // o ajuste diário do impulso, em beta (migração 20270509120000)
      servidor_ajustes_para_fazer: { Args: { p_chave: string }; Returns: Json };
      servidor_ajuste_comecou: { Args: { p_chave: string; p_tipo: string; p_id: string }; Returns: boolean };
      servidor_impulsos_pegar_vez: { Args: { p_chave: string; p_vez: string }; Returns: boolean };
      /** a candidatura no site da empresa (migração 20270513120000) */
      registrar_ida_ao_site: { Args: { p_anuncio: string }; Returns: boolean };
      /** a vaga vista no Instagram (migração 20280130120000): o @ da página, o post e o código para assumir */
      fonte_da_vaga: {
        Args: { p_anuncio: string };
        Returns: {
          handle: string;
          link: string;
          codigo: string;
          site: string | null;
          email: string | null;
          assunto: string | null;
        }[];
      };
      tirar_vaga_vista: {
        Args: { p_anuncio: string; p_motivo?: string | null; p_bloquear?: boolean };
        Returns: boolean;
      };
      assumir_vaga_vista: { Args: { p_token: string }; Returns: Json };
      servidor_vaga_vista_pedido: { Args: { p_chave: string; p_numero: string; p_codigo: string }; Returns: Json };
      admin_vagas_vistas: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_vagas_vistas_fonte: { Args: { p_handle: string; p_cidade: string; p_ativa: boolean }; Returns: undefined };
      admin_vagas_vistas_renovar: { Args: { p_anuncio: string }; Returns: boolean };
      // o nome da empresa da vaga vista (20280202120000_empresa_da_vaga_vista)
      admin_vagas_vistas_empresa: { Args: { p_anuncio: string; p_empresa: string }; Returns: boolean };
      admin_vagas_vistas_site: { Args: { p_anuncio: string; p_site: string }; Returns: boolean };
      admin_vagas_vistas_bloquear_empresa: { Args: { p_empresa: string; p_motivo: string }; Returns: boolean };
      admin_vagas_vistas_origem: {
        Args: { p_anuncio: string; p_handle: string; p_link: string };
        Returns: boolean;
      };
      admin_vagas_vistas_contato: {
        Args: { p_anuncio: string; p_whatsapp: string; p_site: string; p_email: string; p_assunto: string };
        Returns: boolean;
      };
      admin_vagas_vistas_tirar: { Args: { p_anuncio: string }; Returns: boolean };
      admin_vagas_vistas_liberar: { Args: { p_id: number }; Returns: undefined };
      admin_vagas_vistas_rejeitar: { Args: { p_id: number }; Returns: boolean };
      admin_vagas_vistas_resolver: { Args: { p_id: number }; Returns: undefined };
      minhas_idas_ao_site: {
        Args: Record<PropertyKey, never>;
        Returns: { anuncio_id: string; titulo: string; empresa: string; status: string; link: string; em: string }[];
      };
      idas_ao_site_das_vagas: {
        Args: { p_ids: string[] };
        Returns: { anuncio_id: string; total: number; semana: number; pessoas: number }[];
      };
      servidor_links_para_conferir: {
        Args: { p_chave: string; p_limite?: number };
        Returns: { anuncio_id: string; link: string; titulo: string }[];
      };
      servidor_link_conferido: {
        Args: { p_chave: string; p_anuncio: string; p_situacao: string; p_motivo: string | null };
        Returns: undefined;
      };
      servidor_alerta: {
        Args: { p_chave: string; p_alerta: string; p_titulo: string; p_detalhe: string };
        Returns: boolean;
      };
      servidor_alerta_resolvido: { Args: { p_chave: string; p_alerta: string }; Returns: undefined };
      admin_alertas_do_sistema: {
        Args: Record<PropertyKey, never>;
        Returns: { chave: string; titulo: string; detalhe: string | null; desde: string; ultima_vez: string; vezes: number }[];
      };
      servidor_teto_do_impulso: { Args: { p_chave: string }; Returns: Json };
      servidor_teto_aplicado: { Args: { p_chave: string; p_tipo: string; p_id: string }; Returns: undefined };
      servidor_impulsos_soltar_vez: { Args: { p_chave: string; p_vez: string }; Returns: undefined };
      servidor_ajuste_feito: {
        Args: {
          p_chave: string;
          p_tipo: string;
          p_id: string;
          p_numeros: Json;
          p_mudancas: Json;
          p_raio_extra: number | null;
          p_buscas: Json;
          p_erro: string | null;
        };
        Returns: undefined;
      };
      admin_impulso_ajustes: { Args: Record<PropertyKey, never>; Returns: Json };
      // o "Atualizar" de Admin › Impulsos: os impulsos no ar voltam para a fila da medida (migração 20270514120000)
      admin_medir_impulsos_agora: { Args: Record<PropertyKey, never>; Returns: number };
      // a campanha geral fora das buscas das funções com impulso no ar (migração 20270504120000)
      servidor_impulsos_sem_disputa: { Args: { p_chave: string }; Returns: Json };
      servidor_impulsos_sem_disputa_feita: { Args: { p_chave: string; p_assinatura: string }; Returns: undefined };
      servidor_impulso_criado: { Args: { p_chave: string; p_id: string; p_ids: Json }; Returns: Json };
      servidor_impulso_erro: { Args: { p_chave: string; p_id: string; p_erro: string }; Returns: Json };
      servidor_impulso_olhado: {
        Args: { p_chave: string; p_id: string; p_aprovacao: string; p_motivo: string | null };
        Returns: Json;
      };
      servidor_impulso_recusado: { Args: { p_chave: string; p_id: string; p_motivo: string }; Returns: Json };
      servidor_impulso_anuncio_trocado: { Args: { p_chave: string; p_id: string; p_anuncio: string }; Returns: undefined };
      servidor_impulso_pausado: { Args: { p_chave: string; p_id: string }; Returns: undefined };
      servidor_impulso_encerrado: { Args: { p_chave: string; p_id: string }; Returns: undefined };
      servidor_impulso_removido: { Args: { p_chave: string; p_id: string }; Returns: undefined };
      servidor_impulso_estorno_pedido: { Args: { p_chave: string; p_id: string }; Returns: undefined };
      servidor_impulso_numeros: { Args: { p_chave: string; p_id: string; p_linhas: Json }; Returns: undefined };
      admin_impulsos: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_impulso_caminho: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_salvar_impulso: { Args: { p_precos: Json; p_config: Json | null }; Returns: undefined };
      // o impulso pelo admin (migração 20270424120000)
      admin_vagas_para_impulso: { Args: { p_busca?: string | null; p_tipo?: string | null; p_conta?: string | null }; Returns: Json };
      // o impulso por cliente e os tipos de vaga (migração 20270430120000)
      admin_impulsionar_cliente: {
        Args: { p_conta: string; p_anuncios: string[]; p_dias: number | null; p_verba: number; p_avisar: boolean };
        Returns: Json;
      };
      admin_parar_campanha: { Args: { p_id: string }; Returns: Json };
      admin_tipos_de_vaga: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_salvar_tipos: { Args: { p_tipos: Json }; Returns: Json };
      admin_impulsionar: { Args: { p_anuncio: string; p_dias: number; p_verba: number; p_avisar: boolean }; Returns: Json };
      admin_parar_impulso: { Args: { p_id: string }; Returns: Json };
      servidor_compra_nova: {
        Args: {
          p_chave: string;
          p_conta: string;
          p_tipo: string;
          p_plano: string;
          p_assinatura: string | null;
          p_forma: string;
          p_sandbox: boolean;
        };
        Returns: Json;
      };
      servidor_compra_asaas: {
        Args: { p_chave: string; p_compra: string; p_asaas_id: string; p_checkout_id: string };
        Returns: undefined;
      };
      servidor_pode_devolver: { Args: { p_chave: string; p_conta: string; p_cobranca: string }; Returns: Json };
      servidor_devolvida: { Args: { p_chave: string; p_cobranca: string }; Returns: undefined };
      servidor_avisar_fim_avulsas: { Args: { p_chave: string }; Returns: number };
      // o mutirão de contratação (migração 20270417120000)
      mutirao_situacao: { Args: Record<string, never>; Returns: Json };
      criar_mutirao: {
        Args: {
          p_dia: string;
          p_inicio: string;
          p_fim: string;
          p_intervalo: number;
          p_por_horario: number;
          p_local: string;
          p_trazer: string | null;
          p_vagas: string[];
        };
        Returns: string;
      };
      chamar_para_mutirao: { Args: { p_mutirao: string; p_anuncio: string; p_pessoas: string[] }; Returns: number };
      cancelar_mutirao: { Args: { p_mutirao: string }; Returns: number };
      meu_mutirao: { Args: { p_entrevista: string }; Returns: Json };
      escolher_horario_mutirao: { Args: { p_entrevista: string; p_quando: string }; Returns: undefined };
      nao_posso_ir_mutirao: { Args: { p_entrevista: string }; Returns: undefined };
      meus_mutiroes: { Args: Record<string, never>; Returns: Json };
      mutirao_do_dia: { Args: { p_mutirao: string }; Returns: Json };
      // o convite automático (migração 20270418120000)
      meus_convites_automaticos: { Args: Record<string, never>; Returns: Json };
      ligar_convite_automatico: {
        Args: { p_anuncio: string; p_ligado: boolean; p_recado: string | null };
        Returns: undefined;
      };
      recebo_convites_automaticos: { Args: Record<string, never>; Returns: boolean };
      receber_convites_automaticos: { Args: { p_sim: boolean }; Returns: undefined };
      // o contato dos talentos no convite (migração 20270626120000)
      meu_contato_no_convite: { Args: Record<string, never>; Returns: Json };
      testar_contato_no_convite: { Args: Record<string, never>; Returns: string };
      liberar_contato_da_conexao: { Args: { p_conexao: string }; Returns: undefined };
      contato_no_convite_de: { Args: { p_talento: string }; Returns: string | null };
      meu_contato_no_convite_talento: { Args: Record<string, never>; Returns: Json };
      mostrar_contato_no_convite: { Args: { p_sim: boolean }; Returns: undefined };
      servidor_convite_auto_contas: { Args: { p_chave: string }; Returns: Json };
      // o limite das entrevistas ao vivo (migração 20270420120000)
      minhas_entrevistas_ao_vivo: { Args: Record<string, never>; Returns: Json };
      // o mapa de talentos (migração 20270419120000)
      mapa_de_talentos_liberado: { Args: Record<string, never>; Returns: boolean };
      servidor_mapa_de_talentos: {
        Args: { p_chave: string; p_conta: string; p_anuncio: string; p_km: number };
        Returns: { bairro: string; cidade: string; km: number; experiencias: Json; titulo: string | null }[];
      };
      servidor_convidar_sozinho: {
        Args: { p_chave: string; p_conta: string; p_anuncio: string; p_perfil: string };
        Returns: boolean;
      };
      servidor_faixa_sem_pagar: {
        Args: { p_chave: string; p_conta: string; p_assinatura: string; p_plano: string };
        Returns: Json;
      };
      minha_diferenca_de_faixa: { Args: { p_assinatura: string; p_recurso: string }; Returns: Json };
      servidor_pagamento_pix: {
        Args: { p_chave: string; p_asaas_id: string; p_payload: string; p_expira: string | null };
        Returns: undefined;
      };
      servidor_pagamento_nota_configurada: { Args: { p_chave: string; p_assinatura: string }; Returns: undefined };
      servidor_pagamento_nota: { Args: { p_chave: string; p_nota: Json }; Returns: undefined };
      servidor_pagamento_evento: { Args: { p_chave: string; p_id: string; p_tipo: string }; Returns: boolean };
      servidor_pagamento_evento_fim: {
        Args: { p_chave: string; p_id: string; p_erro: string | null };
        Returns: undefined;
      };
      servidor_pagamento_da_conta: {
        Args: { p_chave: string; p_conta: string; p_assinatura: string };
        Returns: Json;
      };
      servidor_pagamento_cancelada: { Args: { p_chave: string; p_asaas_id: string }; Returns: undefined };
      // o convite do pacote (migração 20270717120000)
      servidor_pacotes_para_convidar: { Args: { p_chave: string }; Returns: Json };
      servidor_talentos_para_o_pacote: {
        Args: { p_chave: string; p_impulso: string };
        Returns: {
          perfil_id: string;
          nome: string;
          cidade: string | null;
          bairro: string | null;
          curriculo: Json;
          km: number | null;
        }[];
      };
      servidor_convidar_pelo_pacote: {
        Args: { p_chave: string; p_impulso: string; p_perfil: string };
        Returns: boolean;
      };
      admin_convite_do_pacote: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_salvar_convite_do_pacote: { Args: { p_ligado: boolean; p_maximo: number }; Returns: undefined };
      convites_do_meu_pacote: { Args: { p_anuncio: string }; Returns: Json };
      // o custo do WhatsApp pela categoria de cada modelo (migração 20270718120000)
      admin_whatsapp_cobradas_por_modelo: { Args: { p_dias: number; p_numeros?: string }; Returns: Json };
      // o WhatsApp na linha do tempo das curtidas (migração 20270719120000)
      // o e-mail às empresas (migração 20270722120000)
      admin_email_empresas: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_email_empresas_salvar: {
        Args: {
          p_ligado: boolean;
          p_por_dia: number;
          p_hora_inicio: number;
          p_hora_fim: number;
          p_remetente_nome: string;
          p_assunto: string;
          p_texto: string;
        };
        Returns: undefined;
      };
      admin_email_empresas_por_na_fila: { Args: { p_publico: string; p_limite: number }; Returns: number };
      admin_email_empresas_tirar_da_fila: { Args: { p_publico: string | null }; Returns: number };
      servidor_email_empresas_pegar: { Args: { p_chave: string }; Returns: Json };
      servidor_email_empresas_marcar: {
        Args: { p_chave: string; p_id: number; p_ok: boolean; p_erro: string | null };
        Returns: undefined;
      };
      email_empresas_ver: { Args: { p_token: string }; Returns: Json };
      email_empresas_responder: {
        Args: {
          p_token: string;
          p_resposta: string;
          p_link?: string | null;
          p_telefone?: string | null;
          p_observacao?: string | null;
        };
        Returns: string;
      };
      admin_whatsapp_das_curtidas: {
        Args: { p_anuncios: string[] };
        Returns: {
          id: number;
          anuncio_id: string;
          perfil_id: string;
          lado: string;
          tipo: string;
          situacao: string;
          quantos: number;
          junto: boolean;
          criado_em: string;
          enviar_depois_de: string | null;
          enviando_em: string | null;
          enviada_em: string | null;
          entregue_em: string | null;
          lida_em: string | null;
          resposta: string | null;
          respondida_em: string | null;
          motivo: string | null;
        }[];
      };
      // os pedidos de assinatura não pagos (migração 20270716120000)
      servidor_pedidos_nao_pagos: { Args: { p_chave: string }; Returns: Json };
      servidor_pedido_nao_pago_cancelado: {
        Args: { p_chave: string; p_assinatura: string; p_asaas_id: string };
        Returns: boolean;
      };
      servidor_assinaturas_da_conta: { Args: { p_chave: string; p_conta: string }; Returns: Json };
      minhas_visoes_das_vagas: { Args: Record<PropertyKey, never>; Returns: Json };
      testar_visoes_das_vagas: { Args: Record<PropertyKey, never>; Returns: string };
      servidor_pagamento_cobranca_da_conta: {
        Args: { p_chave: string; p_conta: string; p_cobranca: string };
        Returns: Json;
      };
      admin_pagamentos: { Args: Record<string, never>; Returns: Json };
      admin_recursos_pagos: { Args: Record<string, never>; Returns: Json };
      admin_indicadores: { Args: { p_dias?: number; p_com_equipe?: boolean }; Returns: Json };
      admin_oferta_procura: { Args: { p_dias?: number; p_com_equipe?: boolean }; Returns: Json };
      admin_numeros_do_menu: { Args: Record<string, never>; Returns: Json };
      admin_historico_indicadores: { Args: { p_semanas?: number }; Returns: Json };
      admin_dinheiro: { Args: { p_dias?: number }; Returns: Json };
      admin_salvar_gasto: { Args: { p_mes: string; p_canal: string; p_valor: number }; Returns: undefined };
      admin_salvar_meta: { Args: { p_indicador: string; p_valor: number | null }; Returns: undefined };
      admin_ligar_numeros_semana: { Args: { p_ligado: boolean }; Returns: undefined };
      servidor_numeros_da_semana: { Args: { p_chave: string }; Returns: Json };
      servidor_mandar_numeros_da_semana: {
        Args: { p_chave: string; p_semana: string; p_dados: Json };
        Returns: number;
      };
      servidor_guardar_indicadores: { Args: { p_chave: string }; Returns: number };
      servidor_resumo_receita: { Args: { p_chave: string }; Returns: boolean };
      admin_whatsapp_pedidos: { Args: Record<string, never>; Returns: Json };
      // o atendimento pelo WhatsApp (migração 20270801120000)
      servidor_whatsapp_conversa_entrada: {
        Args: {
          p_chave: string;
          p_numero: string;
          p_texto: string;
          p_nome?: string | null;
          p_origem?: Json | null;
          p_payload?: string | null;
          p_wamid?: string | null;
        };
        Returns: Json;
      };
      servidor_whatsapp_conversa_saida: {
        Args: {
          p_chave: string;
          p_conversa: string;
          p_texto: string;
          p_wamid?: string | null;
          p_perfil?: string | null;
          p_equipe?: boolean;
          p_motivo?: string | null;
        };
        Returns: undefined;
      };
      // a última mensagem da pessoa, para responder só a mais nova (migração 20270803120000)
      servidor_whatsapp_conversa_ultima: { Args: { p_chave: string; p_conversa: string }; Returns: Json };
      // Publicar pelo WhatsApp (migração 20270806120000)
      servidor_whatsapp_vagas_config: { Args: { p_chave: string }; Returns: Json };
      servidor_whatsapp_vagas_enviadas: { Args: { p_chave: string; p_conversa: string }; Returns: number };
      servidor_whatsapp_teto: { Args: { p_chave: string; p_conversa: string }; Returns: Json };
      admin_whatsapp_teto: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_salvar_teto_whatsapp: { Args: { p_teto: number }; Returns: undefined };
      servidor_whatsapp_midia: {
        Args: {
          p_chave: string;
          p_wamid: string;
          p_numero: string;
          p_tipo: string;
          p_midia: string;
          p_mime?: string | null;
          p_legenda?: string | null;
        };
        Returns: undefined;
      };
      servidor_whatsapp_midias_da_vez: { Args: { p_chave: string; p_conversa: string }; Returns: Json };
      servidor_whatsapp_leitura: {
        Args: {
          p_chave: string;
          p_conversa: string;
          p_numero: string;
          p_fonte: string;
          p_resultado: string;
          p_empresa?: string | null;
          p_motivo?: string | null;
          p_ms?: number | null;
          p_vagas?: Json;
          p_midias?: string[];
        };
        Returns: Json;
      };
      servidor_whatsapp_vaga_publicada: { Args: { p_chave: string; p_token: string }; Returns: Json };
      servidor_whatsapp_vagas_substituidas: {
        Args: { p_chave: string; p_conversa: string; p_lote: string };
        Returns: number;
      };
      servidor_whatsapp_vagas_para_corrigir: { Args: { p_chave: string; p_conversa: string }; Returns: Json };
      servidor_whatsapp_aceite_pela_vaga: { Args: { p_chave: string; p_conversa: string; p_vaga: string }; Returns: Json };
      vaga_do_whatsapp: { Args: { p_token: string }; Returns: Json };
      lote_do_whatsapp: { Args: { p_token: string }; Returns: Json };
      publicar_vaga_do_whatsapp: { Args: { p_token: string; p_anuncio: string }; Returns: Json };
      whatsapp_vagas_no_site: { Args: Record<PropertyKey, never>; Returns: boolean };
      admin_whatsapp_vagas: { Args: { p_dias?: number }; Returns: Json };
      admin_salvar_whatsapp_vagas: {
        Args: {
          p_ligado: boolean;
          p_fotos: boolean;
          p_pdf: boolean;
          p_texto: boolean;
          p_por_mensagem: number;
          p_leituras_dia: number;
          p_confirmar: boolean;
          p_oferecer_avisos: boolean;
          p_no_site: boolean;
          p_textos: Json;
        };
        Returns: undefined;
      };
      admin_whatsapp_conversas: { Args: { p_filtro?: string; p_busca?: string | null }; Returns: Json };
      admin_whatsapp_conversa: { Args: { p_conversa: string }; Returns: Json };
      admin_whatsapp_conversa_situacao: { Args: { p_conversa: string; p_situacao: string }; Returns: undefined };
      admin_whatsapp_conversa_numero: { Args: { p_conversa: string }; Returns: Json };
      admin_whatsapp_vagas_do_curriculo_para_corrigir: {
        Args: never;
        Returns: { chave: string; nome: string | null; final: string; em: string }[];
      };
      admin_whatsapp_conversa_registrar: {
        Args: { p_conversa: string; p_texto: string; p_wamid: string };
        Returns: undefined;
      };
      admin_salvar_atendimento_whatsapp: { Args: { p_ligado: boolean; p_por_dia: number }; Returns: undefined };
      admin_whatsapp_pedir_aceite: { Args: Record<string, never>; Returns: number };
      /** o aviso do grátis de cada mês (migração 20270801120000) */
      admin_aviso_gratis: { Args: Record<string, never>; Returns: Json };
      admin_avisar_gratis: { Args: Record<string, never>; Returns: number };
      whatsapp_pedido_ver: { Args: { p_token: string }; Returns: Json };
      whatsapp_pedido_aceitar: { Args: { p_token: string }; Returns: Json };
      servidor_email_empresas_devolver: {
        Args: { p_chave: string; p_id: number; p_motivo: string; p_desligar: boolean };
        Returns: undefined;
      };
      admin_email_empresas_parada: { Args: Record<string, never>; Returns: Json };
      servidor_email_empresas_copia: { Args: { p_chave: string; p_erro: string | null }; Returns: undefined };
      // os endereços ruins (migração 20270812120000)
      servidor_email_empresas_invalido: { Args: { p_chave: string; p_id: number; p_motivo: string }; Returns: undefined };
      servidor_email_empresas_ler_devolvidos: { Args: { p_chave: string }; Returns: boolean };
      servidor_email_empresas_voltaram: { Args: { p_chave: string; p_itens: Json }; Returns: number };
      // os lembretes do atendimento do WhatsApp (migração 20270813120000)
      servidor_whatsapp_codigo: { Args: { p_chave: string; p_numero: string }; Returns: Json };
      // entrar com o WhatsApp sem conta duplicada (migração 20270818120000)
      servidor_whatsapp_contas_do_numero: {
        Args: { p_chave: string; p_numero: string; p_usuario?: string };
        Returns: Json;
      };
      servidor_whatsapp_ligacao_pedir: {
        Args: { p_chave: string; p_usuario: string; p_numero: string; p_hash: string };
        Returns: Json;
      };
      servidor_whatsapp_ligacao_conferir: {
        Args: { p_chave: string; p_usuario: string; p_numero: string; p_hash: string };
        Returns: Json;
      };
      servidor_whatsapp_login_desligar: { Args: { p_chave: string; p_usuario: string }; Returns: string };
      // juntar a conta nova do WhatsApp com a que já existia (migração 20270819120000)
      servidor_whatsapp_juntar_info: { Args: { p_chave: string; p_usuario: string }; Returns: Json };
      servidor_whatsapp_juntar: {
        Args: { p_chave: string; p_nova: string; p_numero: string; p_conta: string };
        Returns: Json;
      };
      servidor_whatsapp_login_pela_vaga: { Args: { p_chave: string; p_conversa: string; p_vaga: string }; Returns: Json };
      servidor_whatsapp_lembrete_vaga: { Args: { p_chave: string; p_marcas: string[]; p_marca_lembrete: string }; Returns: Json };
      servidor_whatsapp_lembretes: { Args: { p_chave: string; p_marca_pergunta: string }; Returns: Json };
      admin_email_empresas_copia: { Args: Record<string, never>; Returns: Json };
      // quem anunciou vaga em outro lugar (migração 20270814120000)
      admin_email_empresas_vaga_por: {
        Args: { p_nome: string; p_email: string; p_vaga: string; p_onde: string | null; p_link: string | null };
        Returns: Json;
      };
      admin_email_empresas_vagas: { Args: Record<string, never>; Returns: Json };
      admin_email_empresas_vagas_salvar: { Args: { p_assunto: string; p_texto: string }; Returns: undefined };
      painel_no_site_indicadores: { Args: { p_dias?: number }; Returns: Json };
      admin_pagamentos_situacao: { Args: Record<string, never>; Returns: Json };
      meu_endereco_de_cobranca: { Args: Record<string, never>; Returns: Json };
      servidor_pagamento_endereco: {
        Args: { p_chave: string; p_conta: string; p_telefone: string; p_endereco: Json };
        Returns: undefined;
      };
      /** as migrações registradas e a impressão de produção, para /api/banco (migração 20270629110000) */
      servidor_saude_do_banco: { Args: { p_chave: string }; Returns: Json };
      /** os números dos conteúdos em dia (migração 20270705120000) */
      conteudos_publicados: {
        Args: Record<string, never>;
        Returns: { slug: string; dados: Json; publicado_em: string }[];
      };
      servidor_conteudos_para_conferir: {
        Args: { p_chave: string; p_slugs: string[]; p_quantos: number };
        Returns: string[];
      };
      servidor_conteudo_conferido: {
        Args: { p_chave: string; p_slug: string; p_resultado: string; p_dados: Json | null; p_motivo: string | null };
        Returns: undefined;
      };
      admin_conteudos_atualizados: { Args: Record<string, never>; Returns: Json };
      /** desistir do "Quero trabalhar aqui" e os lugares em que já quero (migração 20270707120000) */
      desistir_interesse: { Args: { p_cnpj: string }; Returns: boolean };
      meus_interesses: { Args: { p_cnpjs: string[] }; Returns: string[] };
      /** quantas pessoas o ramo contratou na cidade (migração 20270708120000) */
      servidor_ramos_cidades_salvar: {
        Args: { p_chave: string; p_linhas: Json; p_de: string; p_ate: string; p_limpar: boolean };
        Returns: number;
      };
      contratacoes_do_ramo: {
        Args: { p_cnpjs: string[] };
        Returns: { cnpj: string; cidade: string; contratacoes: number; funcoes: Json; de: string; ate: string }[];
      };
      admin_decidir_conteudo: { Args: { p_id: number; p_publicar: boolean }; Returns: string };
      /** o mapa dos talentos e os centros dos bairros (migração 20270630120000) */
      mapa_dos_talentos: {
        Args: { p_texto?: string | null; p_cidade?: string | null };
        Returns: {
          cidade: string | null;
          bairro: string | null;
          lat: number | null;
          lng: number | null;
          pessoas: number;
          talentos: Json | null;
        }[];
      };
      servidor_centros_dos_bairros: { Args: { p_chave: string }; Returns: number };
      minhas_vagas_no_mapa: {
        Args: Record<string, never>;
        Returns: { id: string; titulo: string; lat: number; lng: number }[];
      };
      /** o lugar aproximado (centro do bairro) de uma lista de talentos (migração 20270702120000) */
      /** o lugar aproximado da própria conta: o CEP de casa ou o centro do bairro do perfil (migração 20270703120000) */
      meu_lugar_aproximado: { Args: Record<string, never>; Returns: { lat: number; lng: number }[] };
      bairros_dos_talentos: {
        Args: { p_ids: string[] };
        Returns: { perfil_id: string; cidade: string; bairro: string | null; lat: number; lng: number }[];
      };
      admin_salvar_plano: { Args: { p_id: string; p_valor: number | null; p_ligado: boolean }; Returns: undefined };
      admin_config_pagamentos: {
        Args: { p_aberto: boolean; p_servico: string; p_e_codigo: boolean; p_descricao: string };
        Returns: undefined;
      };
      /** o grátis de cada mês (migração 20270730120000) */
      admin_gratis_do_mes: {
        Args: { p_triagem: number; p_gravadas: number; p_ao_vivo: number };
        Returns: undefined;
      };
      admin_gratis_agenda: { Args: { p_vagas: number }; Returns: undefined };
      registrar_contato_candidato: {
        Args: { p_anuncio: string; p_perfil: string; p_canal: string };
        Returns: undefined;
      };
      admin_retorno_empresas: { Args: { p_desde: string | null }; Returns: Json };
      admin_retorno_da_empresa: { Args: { p_conta: string; p_desde: string | null }; Returns: Json };
      quero_testar_app: { Args: { p_email: string }; Returns: undefined };
      admin_testadores_app: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_salvar_testadores_app: { Args: { p_lista: Json }; Returns: number };
      admin_marcar_convite_testador: { Args: { p_id: string; p_canal: string }; Returns: undefined };
      admin_apagar_testador: { Args: { p_id: string }; Returns: undefined };
      admin_pagamentos_teste: { Args: { p_conta: string; p_marcar: boolean }; Returns: undefined };
      admin_pagamentos_teste_sandbox: { Args: { p_conta: string; p_sandbox: boolean }; Returns: undefined };
      copiloto_da_vaga: { Args: { p_anuncio: string }; Returns: Json };
      retorno_da_conta: { Args: Record<PropertyKey, never>; Returns: Json };
      whatsapp_da_conta: { Args: Record<PropertyKey, never>; Returns: Json };
      mudar_whatsapp: { Args: { p_aceito: boolean; p_origem: string }; Returns: undefined };
      // o WhatsApp oficial (migração 20270619120000)
      servidor_whatsapp_config: { Args: { p_chave: string }; Returns: Json };
      servidor_whatsapp_salvar_modelos: { Args: { p_chave: string; p_modelos: Json }; Returns: undefined };
      servidor_whatsapp_pegar: { Args: { p_chave: string; p_limite?: number }; Returns: Json };
      servidor_whatsapp_marcar: {
        Args: {
          p_chave: string;
          p_id: number;
          p_situacao: string;
          p_modelo?: string | null;
          p_wamid?: string | null;
          p_motivo?: string | null;
          p_tentar_em_minutos?: number | null;
        };
        Returns: undefined;
      };
      servidor_whatsapp_status: {
        Args: { p_chave: string; p_wamid: string; p_status: string; p_erro?: string | null; p_cobrada?: boolean | null };
        Returns: boolean;
      };
      servidor_whatsapp_recebida: {
        Args: { p_chave: string; p_wamid: string; p_numero: string; p_texto?: string | null; p_payload?: string | null };
        Returns: Json;
      };
      // p_numeros: o filtro dos números de teste, 'reais', 'teste' ou 'todos' (migração 20270720120000)
      admin_whatsapp: { Args: { p_numeros?: string }; Returns: Json };
      admin_whatsapp_resultados: { Args: { p_dias?: number; p_numeros?: string }; Returns: Json };
      admin_whatsapp_sem_entrega: { Args: { p_dias?: number; p_numeros?: string }; Returns: Json };
      mudar_whatsapp_avisos: { Args: { p_desligados: string[] }; Returns: undefined };
      admin_salvar_whatsapp: {
        Args: {
          p_ativo: boolean | null;
          p_para_todos: boolean | null;
          p_numeros_teste: string[];
          p_limite_dia: number | null;
          p_limite_mes: number | null;
          p_por_conta_dia: number | null;
          p_tipos_desligados: string[] | null;
          p_por_conta_dia_empresa?: number | null;
          p_hora_inicio?: number | null;
          p_hora_fim?: number | null;
          p_juntar_minutos?: number | null;
          p_intervalo_vaga_horas?: number | null;
          p_mensagem_minutos?: number | null;
          p_intervalo_conversa_horas?: number | null;
          p_validade_horas?: number | null;
          // os limites do mês de quem contrata (migração 20270714120000)
          p_limite_mes_gratis?: number | null;
          p_limite_mes_plano?: number | null;
        };
        Returns: undefined;
      };
      admin_whatsapp_salvar_modelos: { Args: { p_modelos: Json }; Returns: undefined };
      salvar_retorno: { Args: { p_ligado: boolean; p_texto: string | null }; Returns: undefined };
      servidor_retornos: { Args: { p_chave: string; p_agora?: string }; Returns: number };
      servidor_regras_pendentes: { Args: { p_chave: string; p_limite?: number }; Returns: Json };
      servidor_perguntas_para_montar: { Args: { p_chave: string; p_limite?: number }; Returns: Json };
      servidor_comecar_perguntas: {
        Args: { p_chave: string; p_anuncio: string; p_perfil: string; p_perguntas: Json };
        Returns: number;
      };
      responder_pergunta_do_chat: { Args: { p_mensagem: number; p_opcao: number }; Returns: Json };
      responder_entrevista_no_chat: {
        Args: { p_mensagem: number; p_resposta: string; p_quando?: string | null };
        Returns: Json;
      };
      respostas_do_chat_da_vaga: { Args: { p_anuncio: string }; Returns: Json };
      admin_matches_sem_contato: { Args: Record<string, never>; Returns: Json };
      admin_avisar_matches_sem_contato: { Args: Record<string, never>; Returns: Json };
      servidor_regra_horarios: { Args: { p_chave: string; p_conta: string }; Returns: Json };
      servidor_regra_agir: {
        Args: {
          p_chave: string;
          p_regra: string;
          p_evento: number;
          p_anuncio: string;
          p_perfil: string;
          p_indices: number[];
          p_extras?: Json;
        };
        Returns: Json;
      };
      servidor_regras_tempo: { Args: { p_chave: string; p_agora?: string }; Returns: Json };
      servidor_lembretes_entrevista: { Args: { p_chave: string; p_agora?: string }; Returns: number };
      copiloto_ler_mais: { Args: { p_anuncio: string }; Returns: number };
      copiloto_salvar_criterios: { Args: { p_anuncio: string; p_criterios: Json }; Returns: string };
      copiloto_ligar: {
        Args: { p_anuncio: string; p_triagem: boolean; p_busca: boolean; p_padrao: boolean };
        Returns: undefined;
      };
      copiloto_reservar: { Args: { p_anuncio: string; p_origem: string; p_quantos: number }; Returns: number };
      copiloto_guardar: {
        Args: {
          p_anuncio: string;
          p_perfil: string;
          p_origem: string;
          p_versao: string;
          p_curriculo_em: string;
          p_resultado: Json;
          p_atende: number;
          p_obrigatorios_ok: boolean;
          p_modelo: string;
        };
        Returns: undefined;
      };
      copiloto_avaliacoes: {
        Args: { p_anuncio: string };
        Returns: {
          perfil_id: string;
          origem: string;
          versao: string;
          curriculo_em: string;
          resultado: Json;
          atende: number;
          obrigatorios_ok: boolean;
          criado_em: string;
        }[];
      };
      copiloto_convidar: { Args: { p_anuncio: string; p_perfil: string }; Returns: undefined };
      copiloto_registro: {
        Args: { p_anuncio: string; p_limite?: number };
        Returns: {
          acao: string;
          quantos: number;
          detalhe: string | null;
          quem: string | null;
          convidado: string | null;
          criado_em: string;
        }[];
      };
      /** a aba Talentos (aberta): só o resumo de quem está na vitrine */
      buscar_talentos: {
        Args: {
          p_texto?: string | null;
          p_cidade?: string | null;
          p_bairro?: string | null;
          p_limite?: number;
          p_deslocamento?: number;
        };
        Returns: {
          perfil_id: string;
          nome: string;
          cidade: string;
          bairro: string | null;
          titulo: string | null;
          habilidades: string[];
          cursos: string[];
          escolaridade: string | null;
          cnh: string | null;
          disponibilidade: string[];
          cargos: string[];
          meses_experiencia: number;
          atualizado_em: string;
          total: number;
        }[];
      };
      talento_resumo: {
        Args: { p_perfil: string };
        Returns: {
          perfil_id: string;
          nome: string;
          cidade: string;
          bairro: string | null;
          titulo: string | null;
          habilidades: string[];
          cursos: string[];
          escolaridade: string | null;
          curso: string | null;
          cnh: string | null;
          disponibilidade: string[];
          cargos: string[];
          meses_experiencia: number;
          atualizado_em: string;
          estudos: Json;
        }[];
      };
      /** o currículo completo: só empresa, comércio e agência que entraram */
      talento_completo: {
        Args: { p_perfil: string };
        Returns: {
          perfil_id: string;
          nome: string;
          foto: string | null;
          cidade: string;
          bairro: string | null;
          sobre: string | null;
          titulo: string | null;
          habilidades: string[];
          escolaridade: string | null;
          curso: string | null;
          experiencias: Json;
          cursos: string[];
          cnh: string | null;
          disponibilidade: string[];
          atualizado_em: string;
          estudos: Json;
        }[];
      };
      usar_ia_texto: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };

      // ---------------------------------------------------- painel (admin e moderação)
      admin_resumo: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      admin_saude: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      admin_acessos_site: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      admin_listar_usuarios: {
        Args: { p_busca?: string | null; p_filtro?: string; p_limite?: number; p_deslocamento?: number;
          p_tipo?: string | null;
          p_entrada?: string | null;
          p_curriculo?: string | null;
          p_procura?: string | null;
        };
        Returns: {
          id: string;
          email: string | null;
          telefone: string | null;
          provedor: string;
          criado_em: string;
          ultimo_acesso: string | null;
          nome: string | null;
          tipo: string | null;
          cidade: string | null;
          bairro: string | null;
          foto: string | null;
          verificado: boolean;
          whatsapp: string | null;
          moderador: boolean;
          suspenso_ate: string | null;
          suspensao_tipo: string | null;
          anuncios_total: number;
          anuncios_no_ar: number;
          denuncias_recebidas: number;
          total: number;
        }[];
      };
      admin_usuario: {
        Args: { p_id: string };
        Returns: Json;
      };
      admin_listar_anuncios: {
        Args: {
          p_busca?: string | null;
          p_status?: string;
          p_tipo?: string | null;
          p_autor?: string | null;
          p_limite?: number;
          p_deslocamento?: number;
        };
        Returns: {
          id: string;
          tipo: string;
          titulo: string;
          categoria: string;
          regime: string | null;
          cidade: string;
          bairro: string;
          status: string;
          criado_em: string;
          atualizado_em: string;
          expira_em: string;
          autor_id: string;
          autor_nome: string;
          autor_suspenso: boolean;
          curtidas: number;
          matches: number;
          denuncias_abertas: number;
          ia_decisao: string | null;
          total: number;
        }[];
      };
      admin_anuncio: {
        Args: { p_id: string };
        Returns: Json;
      };
      equipe_conversas_moderacao: {
        Args: { p_anuncios: string[] };
        Returns: {
          id: number;
          anuncio_id: string;
          de: string;
          texto: string;
          criado_em: string;
          quem_nome: string | null;
        }[];
      };
      equipe_explicacoes_pendentes: {
        Args: Record<string, never>;
        Returns: {
          anuncio_id: string;
          titulo: string;
          tipo: string;
          cidade: string;
          bairro: string | null;
          autor_id: string;
          autor_nome: string | null;
          nota_moderacao: string | null;
          ultima: string;
        }[];
      };
      explicar_para_moderacao: {
        Args: { p_anuncio: string; p_texto: string };
        Returns: number;
      };
      servidor_avisar_faixas: {
        Args: { p_chave: string };
        Returns: number;
      };
      dossie_do_finalista: {
        Args: { p_token: string; p_finalista: string };
        Returns: Json;
      };
      servidor_perguntar_garantias: {
        Args: { p_chave: string };
        Returns: number;
      };
      garantia_por_link: {
        Args: { p_token: string };
        Returns: Json;
      };
      responder_garantia: {
        Args: { p_token: string; p_resposta: string };
        Returns: Json;
      };
      garantias_da_conta: {
        Args: Record<string, never>;
        Returns: {
          anuncio_id: string;
          perfil_id: string;
          fim: string;
          enviado_em: string;
          por_email: boolean;
          resposta: string | null;
          respondida_em: string | null;
        }[];
      };
      relatorio_do_cliente: {
        Args: { p_cliente: string; p_de: string; p_ate: string };
        Returns: Json;
      };
      link_do_relatorio: {
        Args: { p_cliente: string; p_trocar?: boolean };
        Returns: string;
      };
      relatorio_por_link: {
        Args: { p_token: string; p_de?: string; p_ate?: string };
        Returns: Json;
      };
      marca_dos_finalistas: {
        Args: { p_token: string };
        Returns: Json;
      };
      meu_plano_agencia: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      // os clientes de graça da agência (migração 20271007120000)
      meus_clientes_gratis: { Args: Record<string, never>; Returns: Json };
      admin_cortesia_plano_agencia: {
        Args: { p_conta: string; p_liberar: boolean };
        Returns: undefined;
      };
      admin_plano_agencia: {
        Args: { p_conta: string };
        Returns: Json;
      };
      minha_faixa: {
        Args: Record<string, never>;
        Returns: Json;
      };
      minha_conversa_moderacao: {
        Args: { p_anuncio: string };
        Returns: { id: number; de: string; texto: string; criado_em: string }[];
      };
      perguntar_ao_anunciante: {
        Args: { p_anuncio: string; p_texto: string };
        Returns: number;
      };
      admin_anuncios_repetidos: {
        Args: Record<string, never>;
        Returns: {
          copia_id: string;
          original_id: string;
          tipo: string;
          titulo: string;
          cidade: string;
          bairro: string | null;
          autor_id: string;
          autor_nome: string | null;
          copia_status: string;
          original_status: string;
          copia_criada: string;
          original_criada: string;
          copia_curtidas: number;
          original_curtidas: number;
        }[];
      };
      admin_encerrar_repetido: {
        Args: { p_copia: string };
        Returns: Json;
      };
      admin_excluir_anuncio: {
        Args: { p_id: string; p_motivo?: string | null };
        Returns: undefined;
      };
      admin_suspender: {
        Args: { p_usuario: string; p_dias: number | null; p_motivo: string };
        Returns: string;
      };
      admin_reativar: {
        Args: { p_usuario: string };
        Returns: undefined;
      };
      admin_verificar: {
        Args: { p_usuario: string; p_verificado: boolean };
        Returns: undefined;
      };
      admin_excluir_conta: {
        Args: { p_usuario: string; p_motivo: string };
        Returns: undefined;
      };
      admin_listar_moderadores: {
        Args: Record<PropertyKey, never>;
        Returns: { perfil_id: string; email: string | null; nome: string; foto: string | null; criado_em: string }[];
      };
      admin_adicionar_moderador: {
        Args: { p_email: string };
        Returns: string;
      };
      admin_remover_moderador: {
        Args: { p_perfil: string };
        Returns: undefined;
      };
      admin_config: {
        Args: Record<PropertyKey, never>;
        Returns: Database["public"]["Tables"]["config_site"]["Row"][];
      };
      admin_salvar_logo_emails: {
        Args: { p_mostrar: boolean; p_url: string | null };
        Returns: undefined;
      };
      admin_listar_sugestoes: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: number;
          tipo: string;
          texto: string;
          pagina: string | null;
          email: string | null;
          autor_id: string | null;
          autor_nome: string | null;
          autor_email: string | null;
          status: string;
          posicao: number;
          nota: string | null;
          criado_em: string;
          atualizado_em: string;
        }[];
      };
      admin_mover_sugestao: {
        Args: { p_id: number; p_status: string; p_posicao: number };
        Returns: undefined;
      };
      admin_anotar_sugestao: {
        Args: { p_id: number; p_nota: string | null };
        Returns: undefined;
      };
      admin_apagar_sugestao: {
        Args: { p_id: number };
        Returns: undefined;
      };
      admin_salvar_config_assistente: {
        Args: { p_ativo: boolean };
        Returns: undefined;
      };
      admin_salvar_config_emails: {
        Args: {
          p_emails_ativos: boolean;
          p_remetente_nome: string;
          p_responder_para: string | null;
          p_email_curtida: boolean;
          p_email_match: boolean;
          p_email_moderacao: boolean;
          p_email_conta: boolean;
          p_avisos_para: string[];
          p_aviso_denuncia: boolean;
          p_aviso_cadastro: boolean;
          p_aviso_retirado: boolean;
          p_email_boas_vindas?: boolean;
          p_aviso_falha?: boolean;
        };
        Returns: undefined;
      };
      admin_listar_falhas: {
        Args: { p_limite?: number };
        Returns: {
          id: number;
          onde: string;
          etapa: string;
          mensagem: string;
          detalhe: string | null;
          codigo: string | null;
          campos: string[];
          pagina: string | null;
          navegador: string | null;
          conta_id: string | null;
          conta_nome: string | null;
          conta_tipo: string | null;
          avisado: boolean;
          criado_em: string;
        }[];
      };
      registrar_falha_cadastro: {
        Args: {
          p_onde: string;
          p_etapa: string;
          p_mensagem: string;
          p_detalhe?: string;
          p_codigo?: string;
          p_campos?: string[];
          p_pagina?: string;
          p_navegador?: string;
        };
        Returns: undefined;
      };
      ia_reserva: { Args: Record<PropertyKey, never>; Returns: boolean };
      admin_salvar_config_ia: {
        Args: {
          p_moderacao: boolean;
          p_melhorar_texto: boolean;
          p_resumo: boolean;
          p_modelo: string;
          p_reserva?: boolean;
        };
        Returns: undefined;
      };
      admin_modelos_email: {
        Args: Record<PropertyKey, never>;
        Returns: {
          chave: string;
          grupo: string;
          nome: string;
          descricao: string;
          variaveis: string[];
          assunto: string;
          corpo: string;
          botao: string | null;
          alterado: boolean;
          atualizado_em: string | null;
        }[];
      };
      admin_salvar_modelo_email: {
        Args: { p_chave: string; p_assunto: string; p_corpo: string; p_botao: string | null };
        Returns: undefined;
      };
      admin_restaurar_modelo_email: {
        Args: { p_chave: string };
        Returns: undefined;
      };
      admin_fila_emails: {
        Args: { p_limite?: number };
        Returns: {
          id: number;
          modelo: string;
          para: string;
          status: string;
          tentativas: number;
          erro: string | null;
          criado_em: string;
          enviado_em: string | null;
        }[];
      };
      admin_emails_enviados: {
        Args: { p_modelo?: string | null; p_status?: string | null; p_busca?: string | null; p_limite?: number };
        Returns: {
          id: number;
          modelo: string;
          para: string;
          usuario_id: string | null;
          nome: string | null;
          status: string;
          tentativas: number;
          erro: string | null;
          criado_em: string;
          enviado_em: string | null;
          /** migração 20270325120000: a vaga e, no "Etapa atualizada", a etapa (sem a migração, não vêm) */
          vaga?: string | null;
          etapa?: string | null;
        }[];
      };
      admin_reenviar_email: { Args: { p_id: number }; Returns: boolean };
      admin_reenviar_emails: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      admin_email_teste: {
        Args: { p_para: string };
        Returns: number;
      };
      /** manda um modelo de e-mail para a conta, na hora (devolve o id na fila) */
      admin_enviar_email: {
        Args: { p_usuario: string; p_modelo: string; p_dados?: Record<string, string> };
        Returns: number;
      };
      /** boas-vindas para quem se cadastrou, não publicou e ainda não recebeu (devolve quantos) */
      admin_boas_vindas_pendentes: { Args: Record<PropertyKey, never>; Returns: number };
      /** convites por e-mail: quantas contas recebem agora e quantas já receberam, por convite */
      admin_convites_por_email: {
        Args: Record<PropertyKey, never>;
        Returns: { modelo: string; recebem: number; ja_receberam: number }[];
      };
      /** põe o convite na fila para quem ainda pode receber (devolve quantos) */
      admin_enviar_convite_email: { Args: { p_modelo: string }; Returns: number };
      /** o convite no sino, para quem não tem e-mail: quantos recebem agora e quantos já receberam */
      admin_avisos_de_convite: {
        Args: Record<PropertyKey, never>;
        Returns: { modelo: string; recebem: number; ja_receberam: number }[];
      };
      /** põe o convite no sino de quem não tem e-mail e ainda não recebeu (devolve quantos) */
      admin_enviar_aviso_convite: { Args: { p_modelo: string }; Returns: number };
      /** o convite para a conta desse e-mail, mesmo fora do grupo (devolve o id na fila) */
      admin_convite_email_teste: { Args: { p_modelo: string; p_email: string }; Returns: number };
      /** os serviços da conta, como ela vê em "Meus serviços" (admin) */
      admin_servicos_de: {
        Args: { p_usuario: string };
        Returns: Database["public"]["Functions"]["meus_servicos"]["Returns"];
      };
      /** salva a vitrine da conta com as regras de salvar_meus_servicos (admin) */
      admin_salvar_servicos_de: {
        Args: {
          p_usuario: string;
          p_servicos: Database["public"]["Functions"]["salvar_meus_servicos"]["Args"]["p_servicos"];
          p_cidade: string;
          p_bairro: string;
          p_lat: number;
          p_lng: number;
          p_atende: string[];
          p_horario: string | null;
        };
        Returns: number;
      };
      admin_emails_do_usuario: {
        Args: { p_usuario: string; p_limite?: number };
        Returns: {
          id: number;
          modelo: string;
          para: string;
          status: string;
          tentativas: number;
          erro: string | null;
          criado_em: string;
          enviado_em: string | null;
        }[];
      };
      admin_status_email: {
        Args: { p_id: number };
        Returns: { status: string; erro: string | null; enviado_em: string | null }[];
      };
      admin_decisoes_ia: {
        Args: { p_limite?: number };
        Returns: {
          id: number;
          anuncio_id: string;
          titulo: string;
          status: string;
          decisao: string;
          categorias: string[];
          explicacao: string | null;
          modelo: string | null;
          criado_em: string;
        }[];
      };
      admin_dados_para_resumo: {
        Args: { p_dias?: number };
        Returns: Json;
      };
      admin_salvar_resumo: {
        Args: { p_texto: string; p_dias: number; p_modelo: string | null };
        Returns: number;
      };
      admin_ultimo_resumo: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: number;
          texto: string;
          dias: number;
          modelo: string | null;
          criado_em: string;
          criado_por: string;
        }[];
      };
      admin_registro: {
        Args: { p_limite?: number; p_alvo?: string | null };
        Returns: {
          id: number;
          quem: string;
          acao: string;
          alvo_tipo: string;
          alvo_id: string | null;
          rotulo: string | null;
          detalhes: Json;
          criado_em: string;
        }[];
      };
      admin_listar_chaves_servidor: {
        Args: Record<PropertyKey, never>;
        Returns: { id: number; nome: string; criada_em: string; usada_em: string | null }[];
      };
      admin_criar_chave_servidor: {
        Args: { p_nome: string; p_hash: string };
        Returns: number;
      };
      admin_apagar_chave_servidor: {
        Args: { p_id: number };
        Returns: undefined;
      };

      // ---------------------------------------------------- servidor do site (chave do servidor)
      servidor_pegar_emails: {
        Args: { p_chave: string; p_limite?: number; p_so_teste?: boolean };
        Returns: {
          id: number;
          modelo: string;
          grupo: string;
          para: string;
          dados: Json;
          assunto: string;
          corpo: string;
          botao: string | null;
          remetente_nome: string;
          responder_para: string | null;
        }[];
      };
      servidor_marcar_email: {
        Args: { p_chave: string; p_id: number; p_ok: boolean; p_erro?: string | null };
        Returns: undefined;
      };
      servidor_pegar_revisoes_ia: {
        Args: { p_chave: string; p_limite?: number };
        Returns: {
          anuncio_id: string;
          versao: string;
          tipo: string;
          titulo: string;
          descricao: string;
          categoria: string;
          regime: string | null;
          pagamento_valor: number | null;
          pagamento_unidade: string | null;
          beneficios: string | null;
          horario: string | null;
          vagas: number;
          cidade: string;
          bairro: string;
          autor_tipo: string;
          modelo: string;
          oficio: string | null;
          fotos: string[];
          contratante: string | null;
          contratante_confidencial: boolean;
          ganhos_extras: Json;
          afirmativa: string | null;
          natureza_da_atividade: string | null;
        }[];
      };
      servidor_resultado_ia: {
        Args: {
          p_chave: string;
          p_anuncio: string;
          p_versao: string;
          p_decisao: string;
          p_categorias?: string[];
          p_explicacao?: string | null;
          p_modelo?: string | null;
        };
        Returns: string;
      };
    };
    Enums: SemTabela;
    CompositeTypes: SemTabela;
  };
};
