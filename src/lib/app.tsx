import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Assinatura, Config, DadosPrivados, Plano, Profile } from './types'

export interface TipoVeiculo { nome: string; eixos: number; capacidade_t: number; ordem: number }
export interface Coef { eixos: number; ccd: number; cc: number }

interface AppState {
  carregando: boolean
  session: Session | null
  perfil: Profile | null
  privados: DadosPrivados | null
  assinatura: Assinatura | null
  config: Config | null
  planos: Plano[]
  veiculos: TipoVeiculo[]
  coefs: Coef[]
  /** Código do plano em vigor (vencido volta para o grátis) */
  planoAtual: Plano | null
  cobranca: boolean
  recarregar: () => Promise<void>
  recarregarRef: () => Promise<void>
  sair: () => Promise<void>
  calcPiso: (veiculo: string, km: number) => number | null
}

const Ctx = createContext<AppState | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [pronto, setPronto] = useState(false)
  const [uidCarregado, setUidCarregado] = useState<string | null>(null)
  const [perfil, setPerfil] = useState<Profile | null>(null)
  const [privados, setPrivados] = useState<DadosPrivados | null>(null)
  const [assinatura, setAssinatura] = useState<Assinatura | null>(null)
  const [config, setConfig] = useState<Config | null>(null)
  const [planos, setPlanos] = useState<Plano[]>([])
  const [veiculos, setVeiculos] = useState<TipoVeiculo[]>([])
  const [coefs, setCoefs] = useState<Coef[]>([])

  const recarregarRef = useCallback(async () => {
    const [c, p, v, k] = await Promise.all([
      supabase.from('config').select('*').single(),
      supabase.from('planos').select('*').order('ordem'),
      supabase.from('tipos_veiculo').select('*').order('ordem'),
      supabase.from('piso_coeficientes').select('*'),
    ])
    if (c.data) setConfig(c.data as Config)
    if (p.data) setPlanos((p.data as Plano[]).map((x) => ({ ...x, preco: Number(x.preco) })))
    if (v.data) setVeiculos(v.data as TipoVeiculo[])
    if (k.data) setCoefs((k.data as Coef[]).map((x) => ({ eixos: x.eixos, ccd: Number(x.ccd), cc: Number(x.cc) })))
  }, [])

  const carregarUsuario = useCallback(async (uid: string | undefined) => {
    if (!uid) { setPerfil(null); setPrivados(null); setAssinatura(null); setUidCarregado(null); return }
    const [p, d, a] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
      supabase.from('dados_privados').select('*').eq('id', uid).maybeSingle(),
      supabase.from('assinaturas').select('*').eq('usuario_id', uid).maybeSingle(),
    ])
    setPerfil((p.data as Profile) || null)
    setPrivados((d.data as DadosPrivados) || null)
    setAssinatura((a.data as Assinatura) || null)
    setUidCarregado(uid)
  }, [])

  useEffect(() => {
    recarregarRef()
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session)
      await carregarUsuario(data.session?.user.id)
      setPronto(true)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((ev, s) => {
      setSession(s)
      if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT' || ev === 'USER_UPDATED') {
        // fora do callback para não travar o cliente de auth
        setTimeout(() => carregarUsuario(s?.user.id), 0)
      }
    })
    return () => sub.subscription.unsubscribe()
  }, [carregarUsuario, recarregarRef])

  const value = useMemo<AppState>(() => {
    let codigo: string | null = null
    if (perfil && perfil.papel !== 'admin') {
      const vale = assinatura && (!assinatura.valido_ate || new Date(assinatura.valido_ate) > new Date())
      codigo = vale ? assinatura!.plano : perfil.papel === 'empresa' ? 'e_gratis' : 'm_gratis'
    }
    return {
      carregando: !pronto || (!!session && uidCarregado !== session.user.id),
      session, perfil, privados, assinatura, config, planos, veiculos, coefs,
      planoAtual: planos.find((p) => p.codigo === codigo) || null,
      cobranca: config?.fase === 'cobranca',
      recarregar: () => carregarUsuario(session?.user.id),
      recarregarRef,
      sair: async () => { await supabase.auth.signOut() },
      calcPiso: (veiculo, km) => {
        const t = veiculos.find((v) => v.nome === veiculo)
        const c = t && coefs.find((x) => x.eixos === t.eixos)
        if (!c || !km) return null
        return Math.round((km * c.ccd + c.cc) * 100) / 100
      },
    }
  }, [pronto, uidCarregado, session, perfil, privados, assinatura, config, planos, veiculos, coefs, carregarUsuario, recarregarRef])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useApp fora do AppProvider')
  return c
}

/** Toast simples global */
let toastTimer: number | undefined
export function toast(msg: string) {
  let el = document.getElementById('toast')
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el) }
  el.textContent = msg
  el.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => el!.classList.remove('show'), 2600)
}
