export type Papel = 'motorista' | 'empresa' | 'admin'
export type StatusUsuario = 'pendente' | 'ativo' | 'bloqueado'

export interface Profile {
  id: string
  papel: Papel
  status: StatusUsuario
  nome: string
  cidade: string
  uf: string
  veiculo: string | null
  carroceria: string | null
  capacidade_t: number | null
  segmento: string | null
  cadastro_completo: boolean
  created_at: string
}

export interface DadosPrivados {
  id: string
  telefone: string
  documento: string
  responsavel: string
  cnh: string
  cnh_categoria: string
  rntrc: string
  placa: string
}

export interface Config {
  fase: 'validacao' | 'cobranca'
  aprovacao_automatica: boolean
  trial_motorista_dias: number
  trial_empresa_dias: number
  whatsapp_suporte: string | null
}

export interface Plano {
  codigo: string
  papel: 'motorista' | 'empresa'
  nome: string
  preco: number
  periodo: 'mes' | 'semana'
  limite_cargas_mes: number | null
  destaques_mes: number
  pode_candidatar: boolean
  recursos: string[]
  ordem: number
  ativo: boolean
}

export interface Assinatura {
  usuario_id: string
  plano: string
  valido_ate: string | null
  origem: string
}

export type StatusCarga = 'aberta' | 'contratada' | 'concluida' | 'cancelada' | 'removida'

export interface Carga {
  id: string
  empresa_id: string
  origem_cidade: string
  origem_uf: string
  destino_cidade: string
  destino_uf: string
  distancia_km: number
  peso_t: number
  produto: string
  veiculo: string
  carroceria: string
  valor: number
  piso: number
  data_coleta: string
  data_entrega: string | null
  observacoes: string
  destaque: boolean
  status: StatusCarga
  motorista_id: string | null
  created_at: string
  empresa?: { nome: string; cidade: string; uf: string } | null
}

export type StatusCandidatura = 'convidado' | 'interessado' | 'escolhido' | 'nao_selecionado' | 'recusou' | 'desistiu'

export interface Candidatura {
  id: string
  carga_id: string
  motorista_id: string
  status: StatusCandidatura
  origem: 'candidatura' | 'convite'
  created_at: string
}

export interface Interessado {
  candidatura_id: string
  motorista_id: string
  status: StatusCandidatura
  origem: string
  created_at: string
  nome: string
  cidade: string
  uf: string
  veiculo: string | null
  carroceria: string | null
  capacidade_t: number | null
  pro: boolean
  telefone: string | null
  viagens: number
}
