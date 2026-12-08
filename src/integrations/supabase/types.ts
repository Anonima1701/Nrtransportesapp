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
      admin_requests: {
        Row: { user_id: string; nome: string; requested_at: string; status: string; approved_by: string | null; approved_at: string | null }
        Insert: { user_id: string; nome?: string; requested_at?: string; status?: string; approved_by?: string | null; approved_at?: string | null }
        Update: { user_id?: string; nome?: string; requested_at?: string; status?: string; approved_by?: string | null; approved_at?: string | null }
        Relationships: []
      }
      clientes: {
        Row: {
          tipo_cliente: string
          responsavel: string | null
          condicao_pagamento: string
          prazo_pagamento_dias: number
          cidade: string | null
          created_at: string
          documento: string | null
          email: string | null
          id: string
          nome: string
          observacoes: string | null
          owner_id: string
          telefone: string | null
        }
        Insert: {
          tipo_cliente?: string
          responsavel?: string | null
          condicao_pagamento?: string
          prazo_pagamento_dias?: number
          cidade?: string | null
          created_at?: string
          documento?: string | null
          email?: string | null
          id?: string
          nome: string
          observacoes?: string | null
          owner_id?: string
          telefone?: string | null
        }
        Update: {
          tipo_cliente?: string
          responsavel?: string | null
          condicao_pagamento?: string
          prazo_pagamento_dias?: number
          cidade?: string | null
          created_at?: string
          documento?: string | null
          email?: string | null
          id?: string
          nome?: string
          observacoes?: string | null
          owner_id?: string
          telefone?: string | null
        }
        Relationships: []
      }
      manutencoes: {
        Row: {
          fornecedor: string | null
          valor_entrada: number
          quantidade_parcelas: number
          valor_pago: number | null
          primeiro_vencimento: string | null
          created_at: string
          custo: number
          data: string
          descricao: string
          id: string
          km: number | null
          owner_id: string
          proxima_data: string | null
          status: string
          tipo: string
          veiculo_id: string | null
        }
        Insert: {
          fornecedor?: string | null
          valor_entrada?: number
          quantidade_parcelas?: number
          valor_pago?: number | null
          primeiro_vencimento?: string | null
          created_at?: string
          custo?: number
          data?: string
          descricao: string
          id?: string
          km?: number | null
          owner_id?: string
          proxima_data?: string | null
          status?: string
          tipo?: string
          veiculo_id?: string | null
        }
        Update: {
          fornecedor?: string | null
          valor_entrada?: number
          quantidade_parcelas?: number
          valor_pago?: number | null
          primeiro_vencimento?: string | null
          created_at?: string
          custo?: number
          data?: string
          descricao?: string
          id?: string
          km?: number | null
          owner_id?: string
          proxima_data?: string | null
          status?: string
          tipo?: string
          veiculo_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "manutencoes_veiculo_id_fkey"
            columns: ["veiculo_id"]
            isOneToOne: false
            referencedRelation: "veiculos"
            referencedColumns: ["id"]
          },
        ]
      }
      motorista_autorizacoes: {
        Row: {
          autorizado_em: string
          autorizado_por: string
          fim: string
          id: string
          inicio: string
          motivo: string
          motorista_id: string
          orcamento_id: string
          owner_id: string
        }
        Insert: {
          autorizado_em?: string
          autorizado_por: string
          fim: string
          id?: string
          inicio: string
          motivo: string
          motorista_id: string
          orcamento_id: string
          owner_id?: string
        }
        Update: {
          autorizado_em?: string
          autorizado_por?: string
          fim?: string
          id?: string
          inicio?: string
          motivo?: string
          motorista_id?: string
          orcamento_id?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "motorista_autorizacoes_motorista_id_fkey"
            columns: ["motorista_id"]
            isOneToOne: false
            referencedRelation: "motoristas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "motorista_autorizacoes_orcamento_id_fkey"
            columns: ["orcamento_id"]
            isOneToOne: false
            referencedRelation: "orcamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      motoristas: {
        Row: {
          ativo: boolean
          cnh: string | null
          cnh_validade: string | null
          created_at: string
          disponivel: boolean
          id: string
          nome: string
          observacoes: string | null
          owner_id: string
          telefone: string | null
        }
        Insert: {
          ativo?: boolean
          cnh?: string | null
          cnh_validade?: string | null
          created_at?: string
          disponivel?: boolean
          id?: string
          nome: string
          observacoes?: string | null
          owner_id?: string
          telefone?: string | null
        }
        Update: {
          ativo?: boolean
          cnh?: string | null
          cnh_validade?: string | null
          created_at?: string
          disponivel?: boolean
          id?: string
          nome?: string
          observacoes?: string | null
          owner_id?: string
          telefone?: string | null
        }
        Relationships: []
      }
      orcamentos: {
        Row: {
          vencimento_recebimento: string | null
          aceito_em: string | null
          aceito_por: string | null
          cliente_id: string | null
          created_at: string
          data_prevista: string | null
          data_retorno: string | null
          destino: string
          dias_parados: number
          distancia_ida_km: number | null
          forma_cobranca: string
          horario_saida: string
          id: string
          motorista_id: string | null
          observacoes: string | null
          origem: string
          owner_id: string
          passageiros: number
          status: string
          valor: number
          veiculo_id: string | null
        }
        Insert: {
          vencimento_recebimento?: string | null
          aceito_em?: string | null
          aceito_por?: string | null
          cliente_id?: string | null
          created_at?: string
          data_prevista?: string | null
          data_retorno?: string | null
          destino: string
          dias_parados?: number
          distancia_ida_km?: number | null
          forma_cobranca?: string
          horario_saida?: string
          id?: string
          motorista_id?: string | null
          observacoes?: string | null
          origem?: string
          owner_id?: string
          passageiros?: number
          status?: string
          valor?: number
          veiculo_id?: string | null
        }
        Update: {
          vencimento_recebimento?: string | null
          aceito_em?: string | null
          aceito_por?: string | null
          cliente_id?: string | null
          created_at?: string
          data_prevista?: string | null
          data_retorno?: string | null
          destino?: string
          dias_parados?: number
          distancia_ida_km?: number | null
          forma_cobranca?: string
          horario_saida?: string
          id?: string
          motorista_id?: string | null
          observacoes?: string | null
          origem?: string
          owner_id?: string
          passageiros?: number
          status?: string
          valor?: number
          veiculo_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orcamentos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orcamentos_motorista_id_fkey"
            columns: ["motorista_id"]
            isOneToOne: false
            referencedRelation: "motoristas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orcamentos_veiculo_id_fkey"
            columns: ["veiculo_id"]
            isOneToOne: false
            referencedRelation: "veiculos"
            referencedColumns: ["id"]
          },
        ]
      }
      estornos_financeiros: {
        Row: { id: string; origem: string; lancamento_id: string; valor: number; motivo: string; registrado_por: string; registrado_em: string }
        Insert: never
        Update: never
        Relationships: []
      }
      historico_despesas: {
        Row: { estorno_de: string | null; id: string; origem: string; origem_id: string; descricao: string; valor: number; tipo: string; forma: string | null; registrado_por: string | null; registrado_em: string }
        Insert: never
        Update: never
        Relationships: []
      }
      pagamentos: {
        Row: {
          confirmado_em: string | null
          confirmado_por: string | null
          created_at: string
          data: string
          forma: string
          id: string
          observacoes: string | null
          orcamento_id: string | null
          owner_id: string
          servico_id: string | null
          status: string
          valor: number
        }
        Insert: {
          confirmado_em?: string | null
          confirmado_por?: string | null
          created_at?: string
          data?: string
          forma?: string
          id?: string
          observacoes?: string | null
          orcamento_id?: string | null
          owner_id?: string
          servico_id?: string | null
          status?: string
          valor: number
        }
        Update: {
          confirmado_em?: string | null
          confirmado_por?: string | null
          created_at?: string
          data?: string
          forma?: string
          id?: string
          observacoes?: string | null
          orcamento_id?: string | null
          owner_id?: string
          servico_id?: string | null
          status?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "pagamentos_orcamento_id_fkey"
            columns: ["orcamento_id"]
            isOneToOne: false
            referencedRelation: "orcamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_servico_id_fkey"
            columns: ["servico_id"]
            isOneToOne: false
            referencedRelation: "servicos"
            referencedColumns: ["id"]
          },
        ]
      }
      despesas_viagem: {
        Row: {
          id: string
          servico_id: string
          categoria: string
          descricao: string
          valor: number
          valor_pago: number
          vencimento: string | null
          created_at: string
          criado_por: string | null
        }
        Insert: {
          id?: string
          servico_id: string
          categoria: string
          descricao?: string
          valor: number
          valor_pago?: number
          vencimento?: string | null
          created_at?: string
          criado_por?: string | null
        }
        Update: {
          id?: string
          servico_id?: string
          categoria?: string
          descricao?: string
          valor?: number
          valor_pago?: number
          vencimento?: string | null
          created_at?: string
          criado_por?: string | null
        }
        Relationships: [{ foreignKeyName: "despesas_viagem_servico_id_fkey"; columns: ["servico_id"]; isOneToOne: false; referencedRelation: "servicos"; referencedColumns: ["id"] }]
      }
      servicos: {
        Row: {
          inicio_real: string | null
          fim_real: string | null
          km_inicial: number | null
          km_final: number | null
          cliente_id: string | null
          confirmado_em: string | null
          confirmado_por: string | null
          created_at: string
          data_ida: string
          data_volta: string | null
          destino: string
          dias_parados: number
          distancia_ida_km: number | null
          id: string
          motorista_id: string | null
          observacoes: string | null
          orcamento_id: string | null
          origem: string
          owner_id: string
          passageiros: number
          status: string
          tipo: string
          valor: number
          veiculo_id: string | null
        }
        Insert: {
          inicio_real?: string | null
          fim_real?: string | null
          km_inicial?: number | null
          km_final?: number | null
          cliente_id?: string | null
          confirmado_em?: string | null
          confirmado_por?: string | null
          created_at?: string
          data_ida: string
          data_volta?: string | null
          destino: string
          dias_parados?: number
          distancia_ida_km?: number | null
          id?: string
          motorista_id?: string | null
          observacoes?: string | null
          orcamento_id?: string | null
          origem?: string
          owner_id?: string
          passageiros?: number
          status?: string
          tipo?: string
          valor?: number
          veiculo_id?: string | null
        }
        Update: {
          inicio_real?: string | null
          fim_real?: string | null
          km_inicial?: number | null
          km_final?: number | null
          cliente_id?: string | null
          confirmado_em?: string | null
          confirmado_por?: string | null
          created_at?: string
          data_ida?: string
          data_volta?: string | null
          destino?: string
          dias_parados?: number
          distancia_ida_km?: number | null
          id?: string
          motorista_id?: string | null
          observacoes?: string | null
          orcamento_id?: string | null
          origem?: string
          owner_id?: string
          passageiros?: number
          status?: string
          tipo?: string
          valor?: number
          veiculo_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "servicos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "servicos_motorista_id_fkey"
            columns: ["motorista_id"]
            isOneToOne: false
            referencedRelation: "motoristas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "servicos_orcamento_id_fkey"
            columns: ["orcamento_id"]
            isOneToOne: false
            referencedRelation: "orcamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "servicos_veiculo_id_fkey"
            columns: ["veiculo_id"]
            isOneToOne: false
            referencedRelation: "veiculos"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      veiculos: {
        Row: {
          ano: number | null
          capacidade: number
          cor: string | null
          created_at: string
          id: string
          modelo: string
          observacoes: string | null
          owner_id: string
          placa: string
          status: string
          tipo: string
        }
        Insert: {
          ano?: number | null
          capacidade?: number
          cor?: string | null
          created_at?: string
          id?: string
          modelo: string
          observacoes?: string | null
          owner_id?: string
          placa: string
          status?: string
          tipo?: string
        }
        Update: {
          ano?: number | null
          capacidade?: number
          cor?: string | null
          created_at?: string
          id?: string
          modelo?: string
          observacoes?: string | null
          owner_id?: string
          placa?: string
          status?: string
          tipo?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      contas_motoristas_admin: { Args: Record<PropertyKey, never>; Returns: { user_id: string; email: string; nome: string; motorista_id: string | null }[] }
      vincular_motorista: { Args: { _motorista: string; _usuario: string | null }; Returns: undefined }
      meu_motorista: { Args: Record<PropertyKey, never>; Returns: string | null }
      painel_motorista: { Args: Record<PropertyKey, never>; Returns: Json }
      executar_viagem_motorista: { Args: { _id: string; _acao: string; _km: number }; Returns: undefined }
      enviar_relato_motorista: { Args: { _id: string; _categoria: string; _descricao: string; _valor: number | null }; Returns: undefined }
      listar_relatos_motorista: { Args: Record<PropertyKey, never>; Returns: Json }
      analisar_relato_motorista: { Args: { _id: string; _aprovar: boolean }; Returns: undefined }

      estornar_lancamento: { Args: { _origem: string; _id: string; _motivo: string }; Returns: undefined }
      pagar_com_historico: { Args: { _origem: string; _id: string; _valor: number; _forma: string }; Returns: undefined }
      pagar_despesa_viagem: { Args: { _id: string; _valor: number }; Returns: undefined }
      registrar_pagamento_manutencao: { Args: { _id: string; _valor: number }; Returns: undefined }
      solicitacoes_admin: { Args: Record<PropertyKey, never>; Returns: { user_id: string; email: string; nome: string }[] }
      aprovar_admin: { Args: { _id: string }; Returns: undefined }
      aceitar_orcamento: {
        Args: { _forma: string; _id: string }
        Returns: string
      }
      agendar_se_quitado: { Args: { _id: string }; Returns: string }
      autorizar_motorista_indisponivel: {
        Args: { _motivo: string; _motorista?: string; _orcamento: string }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      registrar_recebimento: {
        Args: { _forma: string; _id: string; _valor: number }
        Returns: string
      }
      resumo_orcamento: {
        Args: { _id: string }
        Returns: {
          saldo: number
          servico_id: string
          status_pagamento: string
          valor_exigido: number
          valor_recebido: number
          valor_total: number
        }[]
      }
      situacao_motorista: {
        Args: {
          _fim: string
          _inicio: string
          _motorista: string
          _orcamento?: string
          _servico?: string
        }
        Returns: {
          autorizado: boolean
          conflito: boolean
          disponivel: boolean
        }[]
      }
      validar_atribuicao_motorista: {
        Args: {
          _fim: string
          _inicio: string
          _motorista: string
          _orcamento?: string
          _servico?: string
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "motorista" | "cliente"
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
      app_role: ["admin", "motorista", "cliente"],
    },
  },
} as const
