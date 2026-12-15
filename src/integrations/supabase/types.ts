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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      app_default_profile: {
        Row: {
          applied_at: string
          applied_by: string | null
          offering_slug: string
          profile_id: string | null
          profile_name: string
        }
        ComputedFields: never
        Insert: {
          applied_at?: string
          applied_by?: string | null
          offering_slug: string
          profile_id?: string | null
          profile_name: string
        }
        Update: {
          applied_at?: string
          applied_by?: string | null
          offering_slug?: string
          profile_id?: string | null
          profile_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_default_profile_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "parameter_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      app_defaults: {
        Row: {
          key: string
          source_profile_id: string | null
          source_profile_name: string | null
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          source_profile_id?: string | null
          source_profile_name?: string | null
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          source_profile_id?: string | null
          source_profile_name?: string | null
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "app_defaults_source_profile_id_fkey"
            columns: ["source_profile_id"]
            isOneToOne: false
            referencedRelation: "parameter_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      app_defaults_backup_pricing_owned: {
        Row: {
          backed_up_at: string
          id: string
          key: string
          motivo: string
          source_profile_id: string | null
          source_profile_name: string | null
          updated_at: string | null
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          backed_up_at?: string
          id?: string
          key: string
          motivo?: string
          source_profile_id?: string | null
          source_profile_name?: string | null
          updated_at?: string | null
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          backed_up_at?: string
          id?: string
          key?: string
          motivo?: string
          source_profile_id?: string | null
          source_profile_name?: string | null
          updated_at?: string | null
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      app_defaults_history: {
        Row: {
          change_kind: string
          changed_at: string
          changed_by: string | null
          id: string
          key: string
          value: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          change_kind: string
          changed_at?: string
          changed_by?: string | null
          id?: string
          key: string
          value: NonNullable<Json>
          version: number
        }
        Update: {
          change_kind?: string
          changed_at?: string
          changed_by?: string | null
          id?: string
          key?: string
          value?: NonNullable<Json>
          version?: number
        }
        Relationships: []
      }
      approval_decisions: {
        Row: {
          approver_email: string
          approver_user_id: string | null
          comment: string | null
          created_at: string
          decided_at: string | null
          decision: string
          id: string
          request_id: string
          role_id: string | null
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          approver_email: string
          approver_user_id?: string | null
          comment?: string | null
          created_at?: string
          decided_at?: string | null
          decision?: string
          id?: string
          request_id: string
          role_id?: string | null
          token_hash: string
        }
        Update: {
          approver_email?: string
          approver_user_id?: string | null
          comment?: string | null
          created_at?: string
          decided_at?: string | null
          decision?: string
          id?: string
          request_id?: string
          role_id?: string | null
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_decisions_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "approval_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_decisions_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "approval_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_requests: {
        Row: {
          cotacao_id: string | null
          created_at: string
          decided_at: string | null
          id: string
          offering: string
          rentabilidade_pct: number
          requester_id: string
          status: string
          summary: Json | null
          target_id: string
          target_type: string
          tier_id: string | null
        }
        ComputedFields: never
        Insert: {
          cotacao_id?: string | null
          created_at?: string
          decided_at?: string | null
          id?: string
          offering: string
          rentabilidade_pct: number
          requester_id: string
          status?: string
          summary?: Json | null
          target_id: string
          target_type?: string
          tier_id?: string | null
        }
        Update: {
          cotacao_id?: string | null
          created_at?: string
          decided_at?: string | null
          id?: string
          offering?: string
          rentabilidade_pct?: number
          requester_id?: string
          status?: string
          summary?: Json | null
          target_id?: string
          target_type?: string
          tier_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "approval_requests_cotacao_id_fkey"
            columns: ["cotacao_id"]
            isOneToOne: false
            referencedRelation: "cotacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_requests_tier_id_fkey"
            columns: ["tier_id"]
            isOneToOne: false
            referencedRelation: "approval_tiers"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_role_members: {
        Row: {
          created_at: string
          email: string
          full_name: string | null
          id: string
          role_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          full_name?: string | null
          id?: string
          role_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          role_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "approval_role_members_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "approval_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_roles: {
        Row: {
          created_at: string
          id: string
          label: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label: string
          slug: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          slug?: string
        }
        Relationships: []
      }
      approval_tier_roles: {
        Row: {
          id: string
          role_id: string
          tier_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role_id: string
          tier_id: string
        }
        Update: {
          id?: string
          role_id?: string
          tier_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_tier_roles_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "approval_roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_tier_roles_tier_id_fkey"
            columns: ["tier_id"]
            isOneToOne: false
            referencedRelation: "approval_tiers"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_tiers: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          label: string
          max_pct: number | null
          min_pct: number | null
          mode: string
          offering: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          label: string
          max_pct?: number | null
          min_pct?: number | null
          mode?: string
          offering: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          label?: string
          max_pct?: number | null
          min_pct?: number | null
          mode?: string
          offering?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      base_conhecimento: {
        Row: {
          atualizado_em: string
          conteudo_parsed: Json | null
          conteudo_texto: string | null
          criado_em: string
          id: string
          nome_arquivo: string
          tipo: string
          total_registros: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          conteudo_parsed?: Json | null
          conteudo_texto?: string | null
          criado_em?: string
          id?: string
          nome_arquivo: string
          tipo: string
          total_registros?: number | null
          user_id: string
        }
        Update: {
          atualizado_em?: string
          conteudo_parsed?: Json | null
          conteudo_texto?: string | null
          criado_em?: string
          id?: string
          nome_arquivo?: string
          tipo?: string
          total_registros?: number | null
          user_id?: string
        }
        Relationships: []
      }
      bkp_params: {
        Row: {
          descricao: string | null
          key: string
          label: string
          ordem: number
          status: string
          tipo: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          descricao?: string | null
          key: string
          label: string
          ordem?: number
          status?: string
          tipo?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Update: {
          descricao?: string | null
          key?: string
          label?: string
          ordem?: number
          status?: string
          tipo?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      bkp_rotinas: {
        Row: {
          abrangencia: string
          ativo: boolean
          automatizada: boolean
          execucoes_mes: number
          frequencia: string
          horas_execucao: number
          id: string
          nome: string
          ordem: number
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          abrangencia?: string
          ativo?: boolean
          automatizada?: boolean
          execucoes_mes?: number
          frequencia?: string
          horas_execucao?: number
          id: string
          nome: string
          ordem?: number
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          abrangencia?: string
          ativo?: boolean
          automatizada?: boolean
          execucoes_mes?: number
          frequencia?: string
          horas_execucao?: number
          id?: string
          nome?: string
          ordem?: number
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      bodyshop_cargo_content: {
        Row: {
          a_confirmar: boolean
          atividades: string | null
          cargo_id: string
          certificacoes: string | null
          competencias: string | null
          descricao: string | null
          entregaveis: string | null
          escopo_atuacao: string | null
          formacao: string | null
          observacoes: string | null
          pre_requisitos: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          a_confirmar?: boolean
          atividades?: string | null
          cargo_id: string
          certificacoes?: string | null
          competencias?: string | null
          descricao?: string | null
          entregaveis?: string | null
          escopo_atuacao?: string | null
          formacao?: string | null
          observacoes?: string | null
          pre_requisitos?: string | null
          updated_at?: string
        }
        Update: {
          a_confirmar?: boolean
          atividades?: string | null
          cargo_id?: string
          certificacoes?: string | null
          competencias?: string | null
          descricao?: string | null
          entregaveis?: string | null
          escopo_atuacao?: string | null
          formacao?: string | null
          observacoes?: string | null
          pre_requisitos?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bodyshop_cargo_content_cargo_id_fkey"
            columns: ["cargo_id"]
            isOneToOne: true
            referencedRelation: "bodyshop_cargos"
            referencedColumns: ["id"]
          },
        ]
      }
      bodyshop_cargos: {
        Row: {
          area: string | null
          ativo: boolean
          beneficios_mensais: number | null
          campos_a_confirmar: string[]
          cargo: string
          codigo_produto: string | null
          created_at: string
          encargos_perc: number | null
          horas_mensais: number | null
          id: string
          indiretos_perc: number | null
          nivel_num: number
          ordem: number
          part_number_interno: string | null
          piso_rentabilidade_perc: number | null
          salario_c1: number | null
          salario_c2: number | null
          salario_c3: number | null
          salario_c4: number | null
          salario_c5: number | null
          salario_c6: number | null
          senioridade: string
          slug: string | null
          updated_at: string
          vigencia_fim: string | null
          vigencia_inicio: string
        }
        ComputedFields: never
        Insert: {
          area?: string | null
          ativo?: boolean
          beneficios_mensais?: number | null
          campos_a_confirmar?: string[]
          cargo: string
          codigo_produto?: string | null
          created_at?: string
          encargos_perc?: number | null
          horas_mensais?: number | null
          id?: string
          indiretos_perc?: number | null
          nivel_num: number
          ordem?: number
          part_number_interno?: string | null
          piso_rentabilidade_perc?: number | null
          salario_c1?: number | null
          salario_c2?: number | null
          salario_c3?: number | null
          salario_c4?: number | null
          salario_c5?: number | null
          salario_c6?: number | null
          senioridade: string
          slug?: string | null
          updated_at?: string
          vigencia_fim?: string | null
          vigencia_inicio?: string
        }
        Update: {
          area?: string | null
          ativo?: boolean
          beneficios_mensais?: number | null
          campos_a_confirmar?: string[]
          cargo?: string
          codigo_produto?: string | null
          created_at?: string
          encargos_perc?: number | null
          horas_mensais?: number | null
          id?: string
          indiretos_perc?: number | null
          nivel_num?: number
          ordem?: number
          part_number_interno?: string | null
          piso_rentabilidade_perc?: number | null
          salario_c1?: number | null
          salario_c2?: number | null
          salario_c3?: number | null
          salario_c4?: number | null
          salario_c5?: number | null
          salario_c6?: number | null
          senioridade?: string
          slug?: string | null
          updated_at?: string
          vigencia_fim?: string | null
          vigencia_inicio?: string
        }
        Relationships: []
      }
      bodyshop_params: {
        Row: {
          descricao: string | null
          key: string
          label: string
          ordem: number
          status: string
          tipo: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          descricao?: string | null
          key: string
          label: string
          ordem?: number
          status?: string
          tipo?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Update: {
          descricao?: string | null
          key?: string
          label?: string
          ordem?: number
          status?: string
          tipo?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      catalog_products: {
        Row: {
          ativo: boolean
          created_at: string
          grupo_slug: string
          id: string
          nome: string
          observacao: string | null
          offering_slug: string
          part_number_interno: string | null
          sku_faturamento: string | null
          tax_product_code_id: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          grupo_slug: string
          id?: string
          nome: string
          observacao?: string | null
          offering_slug: string
          part_number_interno?: string | null
          sku_faturamento?: string | null
          tax_product_code_id?: string | null
        }
        Update: {
          ativo?: boolean
          created_at?: string
          grupo_slug?: string
          id?: string
          nome?: string
          observacao?: string | null
          offering_slug?: string
          part_number_interno?: string | null
          sku_faturamento?: string | null
          tax_product_code_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "catalog_products_tax_product_code_id_fkey"
            columns: ["tax_product_code_id"]
            isOneToOne: false
            referencedRelation: "tax_product_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      config_precificacao: {
        Row: {
          atualizado_em: string
          encargos_pct: number
          horas_mensais: number
          id: string
          margem_pct: number
          overhead_pct: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          encargos_pct?: number
          horas_mensais?: number
          id?: string
          margem_pct?: number
          overhead_pct?: number
          user_id: string
        }
        Update: {
          atualizado_em?: string
          encargos_pct?: number
          horas_mensais?: number
          id?: string
          margem_pct?: number
          overhead_pct?: number
          user_id?: string
        }
        Relationships: []
      }
      cotacoes: {
        Row: {
          area: string
          atualizado_em: string
          cargo: string
          cliente: string
          comissao_pct: number | null
          competencias: string[] | null
          criado_em: string
          custo_total: number
          descricao_cargo: string | null
          encargos_pct: number
          excluido: boolean
          extras: Json | null
          horas_mensais: number
          ia_competencias_chave: string[] | null
          ia_descricao_original: string | null
          ia_indice_aderencia: number | null
          ia_justificativa: string | null
          id: string
          impostos_pct: number | null
          margem_pct: number
          nivel: string
          observacoes: string | null
          origem: string
          overhead_pct: number
          salario_base: number
          scope: string
          user_id: string
          valida_ate: string
          valor_hora: number
          valor_sprint: number
          valor_venda: number
        }
        ComputedFields: never
        Insert: {
          area: string
          atualizado_em?: string
          cargo: string
          cliente: string
          comissao_pct?: number | null
          competencias?: string[] | null
          criado_em?: string
          custo_total: number
          descricao_cargo?: string | null
          encargos_pct: number
          excluido?: boolean
          extras?: Json | null
          horas_mensais: number
          ia_competencias_chave?: string[] | null
          ia_descricao_original?: string | null
          ia_indice_aderencia?: number | null
          ia_justificativa?: string | null
          id?: string
          impostos_pct?: number | null
          margem_pct: number
          nivel: string
          observacoes?: string | null
          origem: string
          overhead_pct: number
          salario_base: number
          scope?: string
          user_id: string
          valida_ate: string
          valor_hora: number
          valor_sprint: number
          valor_venda: number
        }
        Update: {
          area?: string
          atualizado_em?: string
          cargo?: string
          cliente?: string
          comissao_pct?: number | null
          competencias?: string[] | null
          criado_em?: string
          custo_total?: number
          descricao_cargo?: string | null
          encargos_pct?: number
          excluido?: boolean
          extras?: Json | null
          horas_mensais?: number
          ia_competencias_chave?: string[] | null
          ia_descricao_original?: string | null
          ia_indice_aderencia?: number | null
          ia_justificativa?: string | null
          id?: string
          impostos_pct?: number | null
          margem_pct?: number
          nivel?: string
          observacoes?: string | null
          origem?: string
          overhead_pct?: number
          salario_base?: number
          scope?: string
          user_id?: string
          valida_ate?: string
          valor_hora?: number
          valor_sprint?: number
          valor_venda?: number
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      groups: {
        Row: {
          created_at: string
          id: string
          name: string
          slug: string
          sort_order: number
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          slug: string
          sort_order?: number
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          slug?: string
          sort_order?: number
          status?: string
        }
        Relationships: []
      }
      offerings: {
        Row: {
          created_at: string
          group_id: string
          id: string
          name: string
          slug: string
          sort_order: number
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          name: string
          slug: string
          sort_order?: number
          status?: string
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          name?: string
          slug?: string
          sort_order?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "offerings_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      parameter_profiles: {
        Row: {
          created_at: string
          group_slug: string
          id: string
          name: string
          offering_slug: string
          payload: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_slug?: string
          id?: string
          name: string
          offering_slug?: string
          payload: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          group_slug?: string
          id?: string
          name?: string
          offering_slug?: string
          payload?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ph_niveis: {
        Row: {
          a_confirmar: boolean
          custo_hora: number
          id: string
          nome: string
          ordem: number
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          a_confirmar?: boolean
          custo_hora?: number
          id?: string
          nome: string
          ordem?: number
          slug: string
          updated_at?: string
        }
        Update: {
          a_confirmar?: boolean
          custo_hora?: number
          id?: string
          nome?: string
          ordem?: number
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      ph_params: {
        Row: {
          descricao: string | null
          key: string
          label: string
          ordem: number
          status: string
          tipo: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          descricao?: string | null
          key: string
          label: string
          ordem?: number
          status?: string
          tipo?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Update: {
          descricao?: string | null
          key?: string
          label?: string
          ordem?: number
          status?: string
          tipo?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      ph_tecnologias: {
        Row: {
          a_confirmar: boolean
          ativo: boolean
          familia: string
          id: string
          nivel_id: string
          nome: string
          ordem: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          a_confirmar?: boolean
          ativo?: boolean
          familia: string
          id?: string
          nivel_id: string
          nome: string
          ordem?: number
          updated_at?: string
        }
        Update: {
          a_confirmar?: boolean
          ativo?: boolean
          familia?: string
          id?: string
          nivel_id?: string
          nome?: string
          ordem?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ph_tecnologias_nivel_id_fkey"
            columns: ["nivel_id"]
            isOneToOne: false
            referencedRelation: "ph_niveis"
            referencedColumns: ["id"]
          },
        ]
      }
      ph_templates: {
        Row: {
          ativo: boolean
          conteudo: NonNullable<Json>
          created_at: string
          created_by: string | null
          estrutura: NonNullable<Json>
          horas_padrao: number | null
          id: string
          modalidade: string
          nivel_id: string | null
          nome: string
          origem_cotacao_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          conteudo?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          estrutura?: NonNullable<Json>
          horas_padrao?: number | null
          id?: string
          modalidade?: string
          nivel_id?: string | null
          nome: string
          origem_cotacao_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          conteudo?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          estrutura?: NonNullable<Json>
          horas_padrao?: number | null
          id?: string
          modalidade?: string
          nivel_id?: string | null
          nome?: string
          origem_cotacao_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ph_templates_nivel_id_fkey"
            columns: ["nivel_id"]
            isOneToOne: false
            referencedRelation: "ph_niveis"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_presets: {
        Row: {
          account_manager: string | null
          bu_architect: string | null
          bu_specialist: string | null
          client_name: string | null
          contract_term: string | null
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          group_slug: string
          id: string
          name: string
          offering_slug: string
          payload: NonNullable<Json>
          quote_code: string | null
          salesforce_code: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_manager?: string | null
          bu_architect?: string | null
          bu_specialist?: string | null
          client_name?: string | null
          contract_term?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          group_slug?: string
          id?: string
          name: string
          offering_slug?: string
          payload: NonNullable<Json>
          quote_code?: string | null
          salesforce_code?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          account_manager?: string | null
          bu_architect?: string | null
          bu_specialist?: string | null
          client_name?: string | null
          contract_term?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          group_slug?: string
          id?: string
          name?: string
          offering_slug?: string
          payload?: NonNullable<Json>
          quote_code?: string | null
          salesforce_code?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          first_login_at: string | null
          full_name: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          first_login_at?: string | null
          full_name?: string | null
          id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          first_login_at?: string | null
          full_name?: string | null
          id?: string
        }
        Relationships: []
      }
      role_permissions: {
        Row: {
          allowed: boolean
          id: string
          permission_key: string
          role_id: string
        }
        ComputedFields: never
        Insert: {
          allowed?: boolean
          id?: string
          permission_key: string
          role_id: string
        }
        Update: {
          allowed?: boolean
          id?: string
          permission_key?: string
          role_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      roles: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_system: boolean
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_system?: boolean
          name: string
          slug: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_system?: boolean
          name?: string
          slug?: string
        }
        Relationships: []
      }
      sd_params: {
        Row: {
          descricao: string | null
          grupo: string
          key: string
          label: string
          ordem: number
          status: string
          tipo: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          descricao?: string | null
          grupo: string
          key: string
          label: string
          ordem?: number
          status?: string
          tipo?: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          descricao?: string | null
          grupo?: string
          key?: string
          label?: string
          ordem?: number
          status?: string
          tipo?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      sd_perfis: {
        Row: {
          ativo: boolean
          id: string
          ordem: number
          padrao: boolean
          papel: string
          salario_base: number
          senioridade: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          id?: string
          ordem?: number
          padrao?: boolean
          papel: string
          salario_base: number
          senioridade: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          ativo?: boolean
          id?: string
          ordem?: number
          padrao?: boolean
          papel?: string
          salario_base?: number
          senioridade?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      sd_rotinas: {
        Row: {
          ativa: boolean
          automatizada: boolean
          chamados_equiv_mes: number
          execucao: string
          frequencia: string
          id: string
          nome: string
          ordem: number
          pacote: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean
          automatizada?: boolean
          chamados_equiv_mes: number
          execucao?: string
          frequencia: string
          id?: string
          nome: string
          ordem?: number
          pacote: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          ativa?: boolean
          automatizada?: boolean
          chamados_equiv_mes?: number
          execucao?: string
          frequencia?: string
          id?: string
          nome?: string
          ordem?: number
          pacote?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      service_code_iss: {
        Row: {
          a_confirmar: boolean
          created_at: string
          id: string
          iss_perc: number
          municipio: string
          service_code_id: string
          vigencia_fim: string | null
          vigencia_inicio: string
        }
        ComputedFields: never
        Insert: {
          a_confirmar?: boolean
          created_at?: string
          id?: string
          iss_perc?: number
          municipio: string
          service_code_id: string
          vigencia_fim?: string | null
          vigencia_inicio?: string
        }
        Update: {
          a_confirmar?: boolean
          created_at?: string
          id?: string
          iss_perc?: number
          municipio?: string
          service_code_id?: string
          vigencia_fim?: string | null
          vigencia_inicio?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_code_iss_service_code_id_fkey"
            columns: ["service_code_id"]
            isOneToOne: false
            referencedRelation: "service_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      service_codes: {
        Row: {
          a_confirmar: boolean
          ativo: boolean
          cofins_perc: number
          created_at: string
          descricao: string | null
          id: string
          lc116_item: string
          pis_perc: number
        }
        ComputedFields: never
        Insert: {
          a_confirmar?: boolean
          ativo?: boolean
          cofins_perc?: number
          created_at?: string
          descricao?: string | null
          id?: string
          lc116_item: string
          pis_perc?: number
        }
        Update: {
          a_confirmar?: boolean
          ativo?: boolean
          cofins_perc?: number
          created_at?: string
          descricao?: string | null
          id?: string
          lc116_item?: string
          pis_perc?: number
        }
        Relationships: []
      }
      smart_ito_catalogo: {
        Row: {
          autor_nome: string | null
          conteudo: NonNullable<Json>
          tipo: string
          updated_at: string
          updated_by: string | null
          versao: number
        }
        ComputedFields: never
        Insert: {
          autor_nome?: string | null
          conteudo: NonNullable<Json>
          tipo: string
          updated_at?: string
          updated_by?: string | null
          versao: number
        }
        Update: {
          autor_nome?: string | null
          conteudo?: NonNullable<Json>
          tipo?: string
          updated_at?: string
          updated_by?: string | null
          versao?: number
        }
        Relationships: []
      }
      smart_ito_catalogo_historico: {
        Row: {
          autor_nome: string | null
          comentario: string | null
          conteudo: NonNullable<Json>
          id: string
          tipo: string
          updated_at: string
          updated_by: string | null
          versao: number
        }
        ComputedFields: never
        Insert: {
          autor_nome?: string | null
          comentario?: string | null
          conteudo: NonNullable<Json>
          id?: string
          tipo: string
          updated_at?: string
          updated_by?: string | null
          versao: number
        }
        Update: {
          autor_nome?: string | null
          comentario?: string | null
          conteudo?: NonNullable<Json>
          id?: string
          tipo?: string
          updated_at?: string
          updated_by?: string | null
          versao?: number
        }
        Relationships: []
      }
      sre_campanhas: {
        Row: {
          a_confirmar: boolean
          ativo: boolean
          created_at: string
          desconto_perc: number
          id: string
          nome: string
          observacao: string | null
          updated_at: string
          vigencia_fim: string | null
          vigencia_inicio: string
        }
        ComputedFields: never
        Insert: {
          a_confirmar?: boolean
          ativo?: boolean
          created_at?: string
          desconto_perc: number
          id?: string
          nome: string
          observacao?: string | null
          updated_at?: string
          vigencia_fim?: string | null
          vigencia_inicio: string
        }
        Update: {
          a_confirmar?: boolean
          ativo?: boolean
          created_at?: string
          desconto_perc?: number
          id?: string
          nome?: string
          observacao?: string | null
          updated_at?: string
          vigencia_fim?: string | null
          vigencia_inicio?: string
        }
        Relationships: []
      }
      sre_pacote_content: {
        Row: {
          a_confirmar: boolean
          descricao: string | null
          detalhes_adicionais: string | null
          entregavel: string | null
          escopo_atividades: string | null
          fora_escopo: string | null
          forma_acionamento: string | null
          link_mais_informacoes: string | null
          observacoes: string | null
          pacote_id: string
          perfis_envolvidos: string | null
          pre_requisito: string | null
          premissas: string | null
          regra_consumo: string | null
          restricoes: string | null
          sla_atendimento: string | null
          tagline: string | null
          tipo: string
          updated_at: string
          validade_horas_texto: string | null
        }
        ComputedFields: never
        Insert: {
          a_confirmar?: boolean
          descricao?: string | null
          detalhes_adicionais?: string | null
          entregavel?: string | null
          escopo_atividades?: string | null
          fora_escopo?: string | null
          forma_acionamento?: string | null
          link_mais_informacoes?: string | null
          observacoes?: string | null
          pacote_id: string
          perfis_envolvidos?: string | null
          pre_requisito?: string | null
          premissas?: string | null
          regra_consumo?: string | null
          restricoes?: string | null
          sla_atendimento?: string | null
          tagline?: string | null
          tipo?: string
          updated_at?: string
          validade_horas_texto?: string | null
        }
        Update: {
          a_confirmar?: boolean
          descricao?: string | null
          detalhes_adicionais?: string | null
          entregavel?: string | null
          escopo_atividades?: string | null
          fora_escopo?: string | null
          forma_acionamento?: string | null
          link_mais_informacoes?: string | null
          observacoes?: string | null
          pacote_id?: string
          perfis_envolvidos?: string | null
          pre_requisito?: string | null
          premissas?: string | null
          regra_consumo?: string | null
          restricoes?: string | null
          sla_atendimento?: string | null
          tagline?: string | null
          tipo?: string
          updated_at?: string
          validade_horas_texto?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sre_pacote_content_pacote_id_fkey"
            columns: ["pacote_id"]
            isOneToOne: true
            referencedRelation: "sre_pacotes"
            referencedColumns: ["id"]
          },
        ]
      }
      sre_pacotes: {
        Row: {
          ativo: boolean
          campos_a_confirmar: string[]
          codigo_produto: string | null
          created_at: string
          custo_hora_execucao: number | null
          custo_hora_gestao: number | null
          descricao: string | null
          horas_execucao: number
          id: string
          nome: string
          ordem: number
          part_number: string
          pct_horas_gestao: number | null
          rentabilidade_alvo_perc: number
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          campos_a_confirmar?: string[]
          codigo_produto?: string | null
          created_at?: string
          custo_hora_execucao?: number | null
          custo_hora_gestao?: number | null
          descricao?: string | null
          horas_execucao: number
          id?: string
          nome: string
          ordem?: number
          part_number: string
          pct_horas_gestao?: number | null
          rentabilidade_alvo_perc?: number
          slug: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          campos_a_confirmar?: string[]
          codigo_produto?: string | null
          created_at?: string
          custo_hora_execucao?: number | null
          custo_hora_gestao?: number | null
          descricao?: string | null
          horas_execucao?: number
          id?: string
          nome?: string
          ordem?: number
          part_number?: string
          pct_horas_gestao?: number | null
          rentabilidade_alvo_perc?: number
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      sre_params: {
        Row: {
          descricao: string | null
          key: string
          label: string
          ordem: number
          status: string
          tipo: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          descricao?: string | null
          key: string
          label: string
          ordem?: number
          status?: string
          tipo?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Update: {
          descricao?: string | null
          key?: string
          label?: string
          ordem?: number
          status?: string
          tipo?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      tax_product_code_rates: {
        Row: {
          a_confirmar: boolean
          cofins_perc: number
          created_at: string
          id: string
          iss_perc: number
          municipio: string
          pis_perc: number
          tax_product_code_id: string
          vigencia_fim: string | null
          vigencia_inicio: string
        }
        ComputedFields: never
        Insert: {
          a_confirmar?: boolean
          cofins_perc?: number
          created_at?: string
          id?: string
          iss_perc?: number
          municipio: string
          pis_perc?: number
          tax_product_code_id: string
          vigencia_fim?: string | null
          vigencia_inicio?: string
        }
        Update: {
          a_confirmar?: boolean
          cofins_perc?: number
          created_at?: string
          id?: string
          iss_perc?: number
          municipio?: string
          pis_perc?: number
          tax_product_code_id?: string
          vigencia_fim?: string | null
          vigencia_inicio?: string
        }
        Relationships: [
          {
            foreignKeyName: "tax_product_code_rates_tax_product_code_id_fkey"
            columns: ["tax_product_code_id"]
            isOneToOne: false
            referencedRelation: "tax_product_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      tax_product_codes: {
        Row: {
          a_confirmar: boolean
          ativo: boolean
          codigo: string
          conta_receita: string | null
          created_at: string
          descricao: string | null
          descritivo_sku: string | null
          familia: string | null
          id: string
          lc116_item: string | null
          nome: string
          ofertas: string[]
          service_code_id: string | null
          substituido_por: string | null
          tipo: string | null
          tipo_oferta: string | null
          usa_aliquota_propria: boolean
        }
        ComputedFields: never
        Insert: {
          a_confirmar?: boolean
          ativo?: boolean
          codigo: string
          conta_receita?: string | null
          created_at?: string
          descricao?: string | null
          descritivo_sku?: string | null
          familia?: string | null
          id?: string
          lc116_item?: string | null
          nome: string
          ofertas?: string[]
          service_code_id?: string | null
          substituido_por?: string | null
          tipo?: string | null
          tipo_oferta?: string | null
          usa_aliquota_propria?: boolean
        }
        Update: {
          a_confirmar?: boolean
          ativo?: boolean
          codigo?: string
          conta_receita?: string | null
          created_at?: string
          descricao?: string | null
          descritivo_sku?: string | null
          familia?: string | null
          id?: string
          lc116_item?: string | null
          nome?: string
          ofertas?: string[]
          service_code_id?: string | null
          substituido_por?: string | null
          tipo?: string | null
          tipo_oferta?: string | null
          usa_aliquota_propria?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "tax_product_codes_service_code_id_fkey"
            columns: ["service_code_id"]
            isOneToOne: false
            referencedRelation: "service_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      training_combo_items: {
        Row: {
          combo_id: string
          course_id: string
          id: string
          ordem: number
        }
        ComputedFields: never
        Insert: {
          combo_id: string
          course_id: string
          id?: string
          ordem?: number
        }
        Update: {
          combo_id?: string
          course_id?: string
          id?: string
          ordem?: number
        }
        Relationships: [
          {
            foreignKeyName: "training_combo_items_combo_id_fkey"
            columns: ["combo_id"]
            isOneToOne: false
            referencedRelation: "training_courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_combo_items_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "training_courses"
            referencedColumns: ["id"]
          },
        ]
      }
      training_course_content: {
        Row: {
          a_confirmar: boolean
          course_id: string
          cronograma: NonNullable<Json>
          descricao: string | null
          disponibilidade_texto: string | null
          entregavel: string | null
          exame_descricao: string | null
          formato: string | null
          habilidades: NonNullable<Json>
          horario: string | null
          impacto_individual: string | null
          impacto_organizacional: string | null
          link_mais_informacoes: string | null
          pre_requisito: string | null
          produtos_cobertos: string | null
          publico_alvo: string | null
          tagline: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          a_confirmar?: boolean
          course_id: string
          cronograma?: NonNullable<Json>
          descricao?: string | null
          disponibilidade_texto?: string | null
          entregavel?: string | null
          exame_descricao?: string | null
          formato?: string | null
          habilidades?: NonNullable<Json>
          horario?: string | null
          impacto_individual?: string | null
          impacto_organizacional?: string | null
          link_mais_informacoes?: string | null
          pre_requisito?: string | null
          produtos_cobertos?: string | null
          publico_alvo?: string | null
          tagline?: string | null
          updated_at?: string
        }
        Update: {
          a_confirmar?: boolean
          course_id?: string
          cronograma?: NonNullable<Json>
          descricao?: string | null
          disponibilidade_texto?: string | null
          entregavel?: string | null
          exame_descricao?: string | null
          formato?: string | null
          habilidades?: NonNullable<Json>
          horario?: string | null
          impacto_individual?: string | null
          impacto_organizacional?: string | null
          link_mais_informacoes?: string | null
          pre_requisito?: string | null
          produtos_cobertos?: string | null
          publico_alvo?: string | null
          tagline?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_course_content_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: true
            referencedRelation: "training_courses"
            referencedColumns: ["id"]
          },
        ]
      }
      training_courses: {
        Row: {
          ativo: boolean
          campos_a_confirmar: string[]
          catalog_product_id: string | null
          created_at: string
          custo_cloud_aluno: number
          custo_material_aluno: number
          custo_pendente: boolean
          dias: number | null
          dias_decimal: number | null
          exame_course_id: string | null
          fabricante: string
          horas_execucao: number
          horas_por_dia: number
          id: string
          max_alunos: number | null
          min_alunos: number
          nivel_instrutor: string | null
          nome: string
          ordem: number
          part_number_interno: string | null
          permite_somente_exame: boolean
          piso_preco_aluno: number | null
          preco_referencia_mercado: number | null
          prerequisito_course_id: string | null
          slug: string
          tipo: string
          updated_at: string
          valor_fabricante: number | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          campos_a_confirmar?: string[]
          catalog_product_id?: string | null
          created_at?: string
          custo_cloud_aluno?: number
          custo_material_aluno?: number
          custo_pendente?: boolean
          dias?: number | null
          dias_decimal?: number | null
          exame_course_id?: string | null
          fabricante: string
          horas_execucao?: number
          horas_por_dia?: number
          id?: string
          max_alunos?: number | null
          min_alunos?: number
          nivel_instrutor?: string | null
          nome: string
          ordem?: number
          part_number_interno?: string | null
          permite_somente_exame?: boolean
          piso_preco_aluno?: number | null
          preco_referencia_mercado?: number | null
          prerequisito_course_id?: string | null
          slug: string
          tipo: string
          updated_at?: string
          valor_fabricante?: number | null
        }
        Update: {
          ativo?: boolean
          campos_a_confirmar?: string[]
          catalog_product_id?: string | null
          created_at?: string
          custo_cloud_aluno?: number
          custo_material_aluno?: number
          custo_pendente?: boolean
          dias?: number | null
          dias_decimal?: number | null
          exame_course_id?: string | null
          fabricante?: string
          horas_execucao?: number
          horas_por_dia?: number
          id?: string
          max_alunos?: number | null
          min_alunos?: number
          nivel_instrutor?: string | null
          nome?: string
          ordem?: number
          part_number_interno?: string | null
          permite_somente_exame?: boolean
          piso_preco_aluno?: number | null
          preco_referencia_mercado?: number | null
          prerequisito_course_id?: string | null
          slug?: string
          tipo?: string
          updated_at?: string
          valor_fabricante?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "training_courses_catalog_product_id_fkey"
            columns: ["catalog_product_id"]
            isOneToOne: false
            referencedRelation: "catalog_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_courses_exame_course_id_fkey"
            columns: ["exame_course_id"]
            isOneToOne: false
            referencedRelation: "training_courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_courses_prerequisito_course_id_fkey"
            columns: ["prerequisito_course_id"]
            isOneToOne: false
            referencedRelation: "training_courses"
            referencedColumns: ["id"]
          },
        ]
      }
      training_params: {
        Row: {
          descricao: string | null
          key: string
          label: string
          ordem: number
          status: string
          tipo: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          descricao?: string | null
          key: string
          label: string
          ordem?: number
          status?: string
          tipo?: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          descricao?: string | null
          key?: string
          label?: string
          ordem?: number
          status?: string
          tipo?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      user_app_state: {
        Row: {
          key: string
          updated_at: string
          user_id: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          user_id: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          user_id?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      zabbix_matriz_niveis: {
        Row: {
          ativo: boolean
          enterprise: string
          global: string
          gold: string
          id: string
          ordem: number
          platinum: string
          recurso: string
          secao: string
          silver: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          enterprise?: string
          global?: string
          gold?: string
          id?: string
          ordem?: number
          platinum?: string
          recurso: string
          secao: string
          silver?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          ativo?: boolean
          enterprise?: string
          global?: string
          gold?: string
          id?: string
          ordem?: number
          platinum?: string
          recurso?: string
          secao?: string
          silver?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      zabbix_params: {
        Row: {
          descricao: string | null
          key: string
          label: string
          ordem: number
          status: string
          tipo: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          descricao?: string | null
          key: string
          label: string
          ordem?: number
          status?: string
          tipo?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Update: {
          descricao?: string | null
          key?: string
          label?: string
          ordem?: number
          status?: string
          tipo?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      zabbix_subscription_content: {
        Row: {
          a_confirmar: boolean
          abrangencia: string | null
          canais_atendimento: string | null
          descricao: string | null
          entregavel: string | null
          escopo_atendimento: string | null
          idioma: string | null
          link_mais_informacoes: string | null
          observacoes: string | null
          pre_requisito: string | null
          sla: string | null
          subscription_id: string
          tagline: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          a_confirmar?: boolean
          abrangencia?: string | null
          canais_atendimento?: string | null
          descricao?: string | null
          entregavel?: string | null
          escopo_atendimento?: string | null
          idioma?: string | null
          link_mais_informacoes?: string | null
          observacoes?: string | null
          pre_requisito?: string | null
          sla?: string | null
          subscription_id: string
          tagline?: string | null
          updated_at?: string
        }
        Update: {
          a_confirmar?: boolean
          abrangencia?: string | null
          canais_atendimento?: string | null
          descricao?: string | null
          entregavel?: string | null
          escopo_atendimento?: string | null
          idioma?: string | null
          link_mais_informacoes?: string | null
          observacoes?: string | null
          pre_requisito?: string | null
          sla?: string | null
          subscription_id?: string
          tagline?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "zabbix_subscription_content_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: true
            referencedRelation: "zabbix_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      zabbix_subscriptions: {
        Row: {
          ativo: boolean
          campos_a_confirmar: string[]
          categoria: string
          codigo_produto: string
          created_at: string
          custo_brl: number | null
          descricao: string | null
          id: string
          lista_brl: number | null
          lista_usd: number | null
          nivel: string | null
          nome: string
          ordem: number
          part_number: string
          permite_quantidade: boolean
          pgto30_ro_perc: number | null
          pgto30_sem_ro_perc: number | null
          piso_rentabilidade_perc: number | null
          quantidade_maxima: number | null
          ro_perc: number | null
          sem_ro_perc: number | null
          slug: string
          unidade: string
          updated_at: string
          venda_brl: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          campos_a_confirmar?: string[]
          categoria: string
          codigo_produto?: string
          created_at?: string
          custo_brl?: number | null
          descricao?: string | null
          id?: string
          lista_brl?: number | null
          lista_usd?: number | null
          nivel?: string | null
          nome: string
          ordem?: number
          part_number: string
          permite_quantidade?: boolean
          pgto30_ro_perc?: number | null
          pgto30_sem_ro_perc?: number | null
          piso_rentabilidade_perc?: number | null
          quantidade_maxima?: number | null
          ro_perc?: number | null
          sem_ro_perc?: number | null
          slug: string
          unidade: string
          updated_at?: string
          venda_brl: number
        }
        Update: {
          ativo?: boolean
          campos_a_confirmar?: string[]
          categoria?: string
          codigo_produto?: string
          created_at?: string
          custo_brl?: number | null
          descricao?: string | null
          id?: string
          lista_brl?: number | null
          lista_usd?: number | null
          nivel?: string | null
          nome?: string
          ordem?: number
          part_number?: string
          permite_quantidade?: boolean
          pgto30_ro_perc?: number | null
          pgto30_sem_ro_perc?: number | null
          piso_rentabilidade_perc?: number | null
          quantidade_maxima?: number | null
          ro_perc?: number | null
          sem_ro_perc?: number | null
          slug?: string
          unidade?: string
          updated_at?: string
          venda_brl?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      has_any_role: { Args: Record<PropertyKey, never>; Returns: boolean }
      has_permission: {
        Args: { _permission_key: string; _user_id: string }
        Returns: boolean
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_approval_approver: { Args: { _request_id: string }; Returns: boolean }
      is_approval_requester: { Args: { _request_id: string }; Returns: boolean }
      list_pricing_transfer_targets: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          full_name: string
          id: string
        }[]
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      publicar_catalogo_smart_ito: {
        Args: {
          _comentario: string
          _conteudo: Json
          _tipo: string
          _versao_base: number
        }
        Returns: number
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      revert_app_default: {
        Args: { _key: string; _version: number }
        Returns: undefined
      }
      sd_parametros_calculo: { Args: Record<PropertyKey, never>; Returns: Json }
      transfer_pricing_preset: {
        Args: { _new_owner: string; _preset_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "arquiteto" | "gestor_operacao" | "custom"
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
    Enums: {
      app_role: ["admin", "arquiteto", "gestor_operacao", "custom"],
    },
  },
} as const
