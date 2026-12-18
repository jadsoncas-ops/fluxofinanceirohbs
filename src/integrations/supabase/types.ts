export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      hbs_accounts: {
        Row: {
          ativo: boolean
          created_at: string
          created_by: string | null
          id: string
          movimentacoes: NonNullable<Json>
          nome: string
          saldo: number
          tipo: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          movimentacoes?: NonNullable<Json>
          nome: string
          saldo?: number
          tipo: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          movimentacoes?: NonNullable<Json>
          nome?: string
          saldo?: number
          tipo?: string
        }
        Relationships: []
      }
      hbs_app_settings: {
        Row: {
          empresa_id: string
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          empresa_id?: string
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      hbs_avaliacoes: {
        Row: {
          area_construida: number | null
          avaliador_nome: string | null
          avaliador_registro: string | null
          cidade_assinatura: string | null
          colaborador_nome: string | null
          colaborador_registro: string | null
          comparaveis: NonNullable<Json>
          created_at: string
          created_by: string | null
          data_assinatura: string | null
          data_referencia: string | null
          destinacao_uso: string | null
          endereco_imovel: string | null
          entidade_solicitante: string
          estado_conservacao: string | null
          fator_redutor_percent: number
          finalidade: string | null
          fotos: NonNullable<Json>
          fotos_por_pagina: string
          grau_fundamentacao: string | null
          id: string
          logo_url: string | null
          metodologia_aplicada: string | null
          municipio_uf: string | null
          numero_pavimentos: number | null
          observacoes_adicionais: string | null
          padrao_construtivo: string | null
          proprietario: string | null
          responsavel_nome: string | null
          responsavel_registro: string | null
          secretaria_destinataria: string | null
          secretaria_solicitante: string | null
          status: string
          tipo_imovel: string | null
          tipo_laudo: string
          tipologia: string | null
          updated_at: string
          uso_predominante: string | null
        }
        ComputedFields: never
        Insert: {
          area_construida?: number | null
          avaliador_nome?: string | null
          avaliador_registro?: string | null
          cidade_assinatura?: string | null
          colaborador_nome?: string | null
          colaborador_registro?: string | null
          comparaveis?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          data_assinatura?: string | null
          data_referencia?: string | null
          destinacao_uso?: string | null
          endereco_imovel?: string | null
          entidade_solicitante?: string
          estado_conservacao?: string | null
          fator_redutor_percent?: number
          finalidade?: string | null
          fotos?: NonNullable<Json>
          fotos_por_pagina?: string
          grau_fundamentacao?: string | null
          id?: string
          logo_url?: string | null
          metodologia_aplicada?: string | null
          municipio_uf?: string | null
          numero_pavimentos?: number | null
          observacoes_adicionais?: string | null
          padrao_construtivo?: string | null
          proprietario?: string | null
          responsavel_nome?: string | null
          responsavel_registro?: string | null
          secretaria_destinataria?: string | null
          secretaria_solicitante?: string | null
          status?: string
          tipo_imovel?: string | null
          tipo_laudo?: string
          tipologia?: string | null
          updated_at?: string
          uso_predominante?: string | null
        }
        Update: {
          area_construida?: number | null
          avaliador_nome?: string | null
          avaliador_registro?: string | null
          cidade_assinatura?: string | null
          colaborador_nome?: string | null
          colaborador_registro?: string | null
          comparaveis?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          data_assinatura?: string | null
          data_referencia?: string | null
          destinacao_uso?: string | null
          endereco_imovel?: string | null
          entidade_solicitante?: string
          estado_conservacao?: string | null
          fator_redutor_percent?: number
          finalidade?: string | null
          fotos?: NonNullable<Json>
          fotos_por_pagina?: string
          grau_fundamentacao?: string | null
          id?: string
          logo_url?: string | null
          metodologia_aplicada?: string | null
          municipio_uf?: string | null
          numero_pavimentos?: number | null
          observacoes_adicionais?: string | null
          padrao_construtivo?: string | null
          proprietario?: string | null
          responsavel_nome?: string | null
          responsavel_registro?: string | null
          secretaria_destinataria?: string | null
          secretaria_solicitante?: string | null
          status?: string
          tipo_imovel?: string | null
          tipo_laudo?: string
          tipologia?: string | null
          updated_at?: string
          uso_predominante?: string | null
        }
        Relationships: []
      }
      hbs_clients: {
        Row: {
          created_at: string
          created_by: string | null
          descricao: string | null
          documento: string | null
          endereco: Json | null
          foto: string | null
          id: string
          lembretes_cobranca: NonNullable<Json>
          nome: string
          qualificacao: Json | null
          telefone: Json | null
          tipo: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          documento?: string | null
          endereco?: Json | null
          foto?: string | null
          id?: string
          lembretes_cobranca?: NonNullable<Json>
          nome: string
          qualificacao?: Json | null
          telefone?: Json | null
          tipo?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          documento?: string | null
          endereco?: Json | null
          foto?: string | null
          id?: string
          lembretes_cobranca?: NonNullable<Json>
          nome?: string
          qualificacao?: Json | null
          telefone?: Json | null
          tipo?: string | null
        }
        Relationships: []
      }
      hbs_compromissos: {
        Row: {
          cliente_id: string | null
          com_quem: string | null
          cor: string
          created_at: string
          created_by: string | null
          data: string
          hora_fim: string | null
          hora_inicio: string | null
          id: string
          process_id: string | null
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          com_quem?: string | null
          cor?: string
          created_at?: string
          created_by?: string | null
          data: string
          hora_fim?: string | null
          hora_inicio?: string | null
          id?: string
          process_id?: string | null
          titulo: string
          updated_at?: string
        }
        Update: {
          cliente_id?: string | null
          com_quem?: string | null
          cor?: string
          created_at?: string
          created_by?: string | null
          data?: string
          hora_fim?: string | null
          hora_inicio?: string | null
          id?: string
          process_id?: string | null
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hbs_compromissos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "hbs_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hbs_compromissos_process_id_fkey"
            columns: ["process_id"]
            isOneToOne: false
            referencedRelation: "hbs_processes"
            referencedColumns: ["id"]
          },
        ]
      }
      hbs_contratos: {
        Row: {
          assinado_em: string | null
          cliente_id: string
          codigo: string
          contratantes_adicionais: Json | null
          created_at: string
          created_by: string | null
          id: string
          parcelas: NonNullable<Json>
          proposta_id: string
          status: string
          texto_personalizado: Json | null
          trabalho_id: string | null
          updated_at: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          assinado_em?: string | null
          cliente_id: string
          codigo: string
          contratantes_adicionais?: Json | null
          created_at?: string
          created_by?: string | null
          id?: string
          parcelas?: NonNullable<Json>
          proposta_id: string
          status?: string
          texto_personalizado?: Json | null
          trabalho_id?: string | null
          updated_at?: string
          valor: number
        }
        Update: {
          assinado_em?: string | null
          cliente_id?: string
          codigo?: string
          contratantes_adicionais?: Json | null
          created_at?: string
          created_by?: string | null
          id?: string
          parcelas?: NonNullable<Json>
          proposta_id?: string
          status?: string
          texto_personalizado?: Json | null
          trabalho_id?: string | null
          updated_at?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "hbs_contratos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "hbs_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hbs_contratos_proposta_id_fkey"
            columns: ["proposta_id"]
            isOneToOne: false
            referencedRelation: "hbs_propostas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hbs_contratos_trabalho_id_fkey"
            columns: ["trabalho_id"]
            isOneToOne: false
            referencedRelation: "hbs_processes"
            referencedColumns: ["id"]
          },
        ]
      }
      hbs_empresas: {
        Row: { id: string; nome: string; criada_em: string; primeiro_acesso_concluido: boolean; plano: string; teste_ate: string | null; pago_ate: string | null; observacao_plano: string | null }
        Insert: { id?: string; nome: string; criada_em?: string; primeiro_acesso_concluido?: boolean }
        Update: { id?: string; nome?: string; criada_em?: string; primeiro_acesso_concluido?: boolean }
        Relationships: []
      }
      hbs_convites: {
        Row: { id: string; empresa_id: string; email: string; papel: string; pode_aprovar_documentos: boolean; convidado_por: string | null; criado_em: string; aceito_em: string | null; aceito_por: string | null }
        Insert: { id?: string; empresa_id?: string; email: string; papel?: string; pode_aprovar_documentos?: boolean; convidado_por?: string | null; criado_em?: string; aceito_em?: string | null; aceito_por?: string | null }
        Update: { id?: string; empresa_id?: string; email?: string; papel?: string; pode_aprovar_documentos?: boolean; convidado_por?: string | null; criado_em?: string; aceito_em?: string | null; aceito_por?: string | null }
        Relationships: []
      }
      hbs_documento_envios: {
        Row: {
          canal: string
          destinatario: string | null
          documento_id: string
          enviado_em: string
          enviado_por: string
          enviado_por_nome: string
          id: string
          observacao: string | null
          versao: number
        }
        Insert: {
          canal: string
          destinatario?: string | null
          documento_id: string
          enviado_em?: string
          enviado_por: string
          enviado_por_nome: string
          id?: string
          observacao?: string | null
          versao: number
        }
        Update: {
          canal?: string
          destinatario?: string | null
          documento_id?: string
          enviado_em?: string
          enviado_por?: string
          enviado_por_nome?: string
          id?: string
          observacao?: string | null
          versao?: number
        }
        Relationships: []
      }
      hbs_documento_versoes: {
        Row: {
          aprovado_em: string
          aprovado_por: string
          aprovado_por_nome: string
          documento_id: string
          html_path: string | null
          id: string
          numero: string | null
          pdf_path: string | null
          texto: string
          versao: number
        }
        Insert: {
          aprovado_em?: string
          aprovado_por: string
          aprovado_por_nome: string
          documento_id: string
          html_path?: string | null
          id?: string
          numero?: string | null
          pdf_path?: string | null
          texto: string
          versao: number
        }
        Update: {
          aprovado_em?: string
          aprovado_por?: string
          aprovado_por_nome?: string
          documento_id?: string
          html_path?: string | null
          id?: string
          numero?: string | null
          pdf_path?: string | null
          texto?: string
          versao?: number
        }
        Relationships: []
      }
      hbs_documents: {
        Row: {
          cliente_id: string | null
          created_at: string
          created_by: string | null
          id: string
          link: string | null
          numero: string | null
          nome: string
          process_id: string | null
          situacao: string
          tipo_tecnico: string | null
          updated_at: string
          versao: string | null
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          link?: string | null
          numero?: string | null
          nome: string
          process_id?: string | null
          situacao: string
          tipo_tecnico?: string | null
          updated_at?: string
          versao?: string | null
        }
        Update: {
          cliente_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          link?: string | null
          numero?: string | null
          nome?: string
          process_id?: string | null
          situacao?: string
          tipo_tecnico?: string | null
          updated_at?: string
          versao?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hbs_documents_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "hbs_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hbs_documents_process_id_fkey"
            columns: ["process_id"]
            isOneToOne: false
            referencedRelation: "hbs_processes"
            referencedColumns: ["id"]
          },
        ]
      }
      hbs_lixeira: {
        Row: {
          apagados: Json
          desligados: Json
          empresa_id: string
          excluido_em: string
          excluido_por: string | null
          id: string
          rotulo: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          apagados?: Json
          desligados?: Json
          empresa_id?: string
          excluido_em?: string
          excluido_por?: string | null
          id?: string
          rotulo: string
          tipo: string
        }
        Update: {
          apagados?: Json
          desligados?: Json
          empresa_id?: string
          excluido_em?: string
          excluido_por?: string | null
          id?: string
          rotulo?: string
          tipo?: string
        }
        Relationships: []
      }
      hbs_historico_events: {
        Row: {
          cliente_id: string | null
          contrato_id: string | null
          created_at: string
          created_by: string | null
          id: string
          modulo: string
          proposta_id: string | null
          texto: string
          trabalho_id: string | null
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          contrato_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          modulo: string
          proposta_id?: string | null
          texto: string
          trabalho_id?: string | null
        }
        Update: {
          cliente_id?: string | null
          contrato_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          modulo?: string
          proposta_id?: string | null
          texto?: string
          trabalho_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hbs_historico_events_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "hbs_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hbs_historico_events_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "hbs_contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hbs_historico_events_proposta_id_fkey"
            columns: ["proposta_id"]
            isOneToOne: false
            referencedRelation: "hbs_propostas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hbs_historico_events_trabalho_id_fkey"
            columns: ["trabalho_id"]
            isOneToOne: false
            referencedRelation: "hbs_processes"
            referencedColumns: ["id"]
          },
        ]
      }
      hbs_participantes: {
        Row: {
          contexto_id: string
          contexto_tipo: string
          created_at: string
          id: string
          papeis: NonNullable<Json>
          pessoa_id: string
        }
        ComputedFields: never
        Insert: {
          contexto_id: string
          contexto_tipo: string
          created_at?: string
          id?: string
          papeis?: NonNullable<Json>
          pessoa_id: string
        }
        Update: {
          contexto_id?: string
          contexto_tipo?: string
          created_at?: string
          id?: string
          papeis?: NonNullable<Json>
          pessoa_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hbs_participantes_pessoa_id_fkey"
            columns: ["pessoa_id"]
            isOneToOne: false
            referencedRelation: "hbs_pessoas"
            referencedColumns: ["id"]
          },
        ]
      }
      hbs_partners: {
        Row: {
          contato: string | null
          created_at: string
          created_by: string | null
          documento: string | null
          id: string
          nome: string
          observacao: string | null
        }
        ComputedFields: never
        Insert: {
          contato?: string | null
          created_at?: string
          created_by?: string | null
          documento?: string | null
          id?: string
          nome: string
          observacao?: string | null
        }
        Update: {
          contato?: string | null
          created_at?: string
          created_by?: string | null
          documento?: string | null
          id?: string
          nome?: string
          observacao?: string | null
        }
        Relationships: []
      }
      hbs_pessoas: {
        Row: {
          cliente_id: string | null
          created_at: string
          created_by: string | null
          documento: string | null
          documento_normalizado: string | null
          endereco: Json | null
          foto: string | null
          id: string
          nome: string
          observacoes: string | null
          qualificacao: Json | null
          telefone: Json | null
          tipo: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          created_at?: string
          created_by?: string | null
          documento?: string | null
          documento_normalizado?: string | null
          endereco?: Json | null
          foto?: string | null
          id?: string
          nome: string
          observacoes?: string | null
          qualificacao?: Json | null
          telefone?: Json | null
          tipo?: string | null
          updated_at?: string
        }
        Update: {
          cliente_id?: string | null
          created_at?: string
          created_by?: string | null
          documento?: string | null
          documento_normalizado?: string | null
          endereco?: Json | null
          foto?: string | null
          id?: string
          nome?: string
          observacoes?: string | null
          qualificacao?: Json | null
          telefone?: Json | null
          tipo?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hbs_pessoas_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "hbs_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      hbs_processes: {
        Row: {
          abnt: Json | null
          anuencia: Json | null
          averbacao: Json | null
          carta_reforma: Json | null
          cliente_id: string
          contrato_id: string | null
          created_at: string
          created_by: string | null
          data_protocolo: string | null
          descarte_entulhos: Json | null
          drive_link: string | null
          endereco: string | null
          etapa: string | null
          id: string
          is_archived: boolean
          notas: NonNullable<Json>
          objeto: string
          observacoes: string | null
          prazo: string | null
          procuracao: Json | null
          protocolo: string | null
          registro: Json | null
          repasses: Json | null
          status: string
          tecnico: Json | null
          tipo_trabalho: string | null
          updated_at: string
          valor_contrato: number | null
        }
        ComputedFields: never
        Insert: {
          abnt?: Json | null
          anuencia?: Json | null
          averbacao?: Json | null
          carta_reforma?: Json | null
          cliente_id: string
          contrato_id?: string | null
          created_at?: string
          created_by?: string | null
          data_protocolo?: string | null
          descarte_entulhos?: Json | null
          drive_link?: string | null
          endereco?: string | null
          etapa?: string | null
          id?: string
          is_archived?: boolean
          notas?: NonNullable<Json>
          objeto: string
          observacoes?: string | null
          prazo?: string | null
          procuracao?: Json | null
          protocolo?: string | null
          registro?: Json | null
          repasses?: Json | null
          status: string
          tecnico?: Json | null
          tipo_trabalho?: string | null
          updated_at?: string
          valor_contrato?: number | null
        }
        Update: {
          abnt?: Json | null
          anuencia?: Json | null
          averbacao?: Json | null
          carta_reforma?: Json | null
          cliente_id?: string
          contrato_id?: string | null
          created_at?: string
          created_by?: string | null
          data_protocolo?: string | null
          descarte_entulhos?: Json | null
          drive_link?: string | null
          endereco?: string | null
          etapa?: string | null
          id?: string
          is_archived?: boolean
          notas?: NonNullable<Json>
          objeto?: string
          observacoes?: string | null
          prazo?: string | null
          procuracao?: Json | null
          protocolo?: string | null
          registro?: Json | null
          repasses?: Json | null
          status?: string
          tecnico?: Json | null
          tipo_trabalho?: string | null
          updated_at?: string
          valor_contrato?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "hbs_processes_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "hbs_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      hbs_profiles: {
        Row: {
          created_at: string
          empresa_id: string
          id: string
          nome: string | null
          pode_aprovar_documentos: boolean
          role: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          empresa_id?: string
          id: string
          nome?: string | null
          role?: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string | null
          role?: string
        }
        Relationships: []
      }
      hbs_propostas: {
        Row: {
          cliente_id: string
          codigo: string
          comissao_percent: number
          created_at: string
          created_by: string | null
          custo_hora_base: number
          custos_protocolo: Json | null
          enviada_em: string | null
          forma_pagamento: string | null
          id: string
          impostos_percent: number
          itens: NonNullable<Json>
          lucro_percent: number
          observacao_parceiro: string | null
          parcelas_pagamento: Json | null
          prazo_dias: number | null
          prospect_contato: string | null
          prospect_documento: string | null
          prospect_nome: string | null
          resultado: NonNullable<Json>
          status: string
          titulo: string
          trabalho_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cliente_id: string
          codigo: string
          comissao_percent?: number
          created_at?: string
          created_by?: string | null
          custo_hora_base?: number
          custos_protocolo?: Json | null
          enviada_em?: string | null
          forma_pagamento?: string | null
          id?: string
          impostos_percent?: number
          itens?: NonNullable<Json>
          lucro_percent?: number
          observacao_parceiro?: string | null
          parcelas_pagamento?: Json | null
          prazo_dias?: number | null
          prospect_contato?: string | null
          prospect_documento?: string | null
          prospect_nome?: string | null
          resultado?: NonNullable<Json>
          status?: string
          titulo: string
          trabalho_id?: string | null
          updated_at?: string
        }
        Update: {
          cliente_id?: string
          codigo?: string
          comissao_percent?: number
          created_at?: string
          created_by?: string | null
          custo_hora_base?: number
          custos_protocolo?: Json | null
          enviada_em?: string | null
          forma_pagamento?: string | null
          id?: string
          impostos_percent?: number
          itens?: NonNullable<Json>
          lucro_percent?: number
          observacao_parceiro?: string | null
          parcelas_pagamento?: Json | null
          prazo_dias?: number | null
          prospect_contato?: string | null
          prospect_documento?: string | null
          prospect_nome?: string | null
          resultado?: NonNullable<Json>
          status?: string
          titulo?: string
          trabalho_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hbs_propostas_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "hbs_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hbs_propostas_trabalho_id_fkey"
            columns: ["trabalho_id"]
            isOneToOne: false
            referencedRelation: "hbs_processes"
            referencedColumns: ["id"]
          },
        ]
      }
      hbs_tasks: {
        Row: {
          cliente_id: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          descricao: string | null
          id: string
          prazo: string | null
          prioridade: string
          process_id: string | null
          status: string
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          id?: string
          prazo?: string | null
          prioridade?: string
          process_id?: string | null
          status?: string
          titulo: string
          updated_at?: string
        }
        Update: {
          cliente_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          id?: string
          prazo?: string | null
          prioridade?: string
          process_id?: string | null
          status?: string
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hbs_tasks_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "hbs_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hbs_tasks_process_id_fkey"
            columns: ["process_id"]
            isOneToOne: false
            referencedRelation: "hbs_processes"
            referencedColumns: ["id"]
          },
        ]
      }
      hbs_transactions: {
        Row: {
          categoria: string
          cliente_id: string | null
          created_at: string
          created_by: string | null
          data: string
          data_conclusao: string | null
          descricao: string
          id: string
          is_repasse: boolean
          original_total: number | null
          conta_id: string | null
          parent_id: string | null
          partner_id: string | null
          previsao_data: string | null
          process_id: string | null
          status: string
          tipo: string
          updated_at: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          categoria: string
          cliente_id?: string | null
          created_at?: string
          created_by?: string | null
          data: string
          data_conclusao?: string | null
          descricao: string
          id?: string
          is_repasse?: boolean
          original_total?: number | null
          conta_id?: string | null
          parent_id?: string | null
          partner_id?: string | null
          previsao_data?: string | null
          process_id?: string | null
          status?: string
          tipo: string
          updated_at?: string
          valor: number
        }
        Update: {
          categoria?: string
          cliente_id?: string | null
          created_at?: string
          created_by?: string | null
          data?: string
          data_conclusao?: string | null
          descricao?: string
          id?: string
          is_repasse?: boolean
          original_total?: number | null
          conta_id?: string | null
          parent_id?: string | null
          partner_id?: string | null
          previsao_data?: string | null
          process_id?: string | null
          status?: string
          tipo?: string
          updated_at?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "hbs_transactions_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "hbs_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hbs_transactions_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "hbs_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hbs_transactions_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "hbs_partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hbs_transactions_process_id_fkey"
            columns: ["process_id"]
            isOneToOne: false
            referencedRelation: "hbs_processes"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          categoria: string
          created_at: string
          data: string
          descricao: string
          id: string
          is_repasse: boolean
          status: string
          tipo: string
          updated_at: string
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          categoria: string
          created_at?: string
          data: string
          descricao: string
          id?: string
          is_repasse?: boolean
          status?: string
          tipo: string
          updated_at?: string
          user_id: string
          valor: number
        }
        Update: {
          categoria?: string
          created_at?: string
          data?: string
          descricao?: string
          id?: string
          is_repasse?: boolean
          status?: string
          tipo?: string
          updated_at?: string
          user_id?: string
          valor?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      hbs_check_invite_code: { Args: { code: string }; Returns: boolean }
      hbs_mover_para_lixeira: {
        Args: { p_id: string; p_alvos: Json; p_tipo: string; p_rotulo: string }
        Returns: undefined
      }
      hbs_restaurar_da_lixeira: { Args: { p_id: string }; Returns: undefined }
      hbs_next_contrato_codigo: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      hbs_next_proposta_codigo: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      hbs_profiles_count: { Args: Record<PropertyKey, never>; Returns: number }
      hbs_eh_membro: { Args: Record<PropertyKey, never>; Returns: boolean }
      hbs_eh_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      hbs_definir_papel: { Args: { usuario: string; papel: string }; Returns: undefined }
      hbs_ver_convite: { Args: Record<PropertyKey, never>; Returns: string }
      hbs_gerar_convite: { Args: Record<PropertyKey, never>; Returns: string }
      hbs_numerar_documento: { Args: { documento: string }; Returns: string }
      hbs_pode_aprovar: { Args: Record<PropertyKey, never>; Returns: boolean }
      hbs_minha_empresa: { Args: Record<PropertyKey, never>; Returns: string }
      hbs_concluir_primeiro_acesso: { Args: Record<PropertyKey, never>; Returns: undefined }
      hbs_renomear_empresa: { Args: { nome: string }; Returns: undefined }
      hbs_empresa_pode_gravar: { Args: { empresa?: string }; Returns: boolean }
      hbs_sou_dono_da_plataforma: { Args: Record<PropertyKey, never>; Returns: boolean }
      hbs_plataforma_empresas: {
        Args: Record<PropertyKey, never>
        Returns: { id: string; nome: string; criada_em: string; plano: string; teste_ate: string | null; pago_ate: string | null; observacao_plano: string | null; pode_gravar: boolean; usuarios: number; clientes: number; trabalhos: number }[]
      }
      hbs_plataforma_definir_plano: { Args: { empresa: string; novo_plano: string; novo_pago_ate: string | null; obs?: string | null }; Returns: undefined }
      hbs_definir_aprovador: { Args: { usuario: string; pode: boolean }; Returns: undefined }
      hbs_aprovar_documento: { Args: { documento: string; texto: string; html_path: string; pdf_path: string }; Returns: number }
      hbs_registrar_envio: { Args: { documento: string; canal: string; destinatario: string; observacao: string }; Returns: undefined }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
