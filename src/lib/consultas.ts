import { supabase } from './supabase'
import type { Carga } from './types'

export const SELECT_CARGA = '*, empresa:profiles!empresa_id(nome,cidade,uf)'

export function normalizar(c: Carga): Carga {
  return { ...c, valor: Number(c.valor), piso: Number(c.piso), peso_t: Number(c.peso_t) }
}

export async function buscarCargas(filtro: (q: ReturnType<typeof base>) => ReturnType<typeof base>) {
  const { data, error } = await filtro(base())
  if (error) throw error
  return ((data || []) as Carga[]).map(normalizar)
}
const base = () => supabase.from('cargas').select(SELECT_CARGA)

export async function buscarCarga(id: string) {
  const { data, error } = await supabase.from('cargas').select(SELECT_CARGA).eq('id', id).maybeSingle()
  if (error) throw error
  return data ? normalizar(data as Carga) : null
}
