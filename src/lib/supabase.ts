import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const configurado = Boolean(url && key)

export const supabase = createClient(url || 'http://localhost', key || 'sem-chave', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

/** Mensagem legível de um erro do Supabase / Postgres */
export function msgErro(e: unknown): string {
  const m = (e as { message?: string })?.message || String(e)
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.'
  if (/Email not confirmed/i.test(m)) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.'
  if (/User already registered/i.test(m)) return 'Já existe uma conta com este e-mail. Tente entrar.'
  if (/Password should be at least/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.'
  if (/rate limit/i.test(m)) return 'Muitas tentativas. Aguarde um minuto e tente de novo.'
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Sem conexão. Verifique sua internet.'
  return m
}

/** Chama uma função do banco e lança erro legível */
export async function rpc<T = unknown>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw new Error(msgErro(error))
  return data as T
}
