import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import type { Carga } from '../lib/types'
import { brl, data, ha, num, porKm } from '../lib/format'

const svg = (children: ReactNode, sw = 2) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)
export const I = {
  box: svg(<><path d="M3 7l9-4 9 4v10l-9 4-9-4z" /><path d="M3 7l9 4 9-4M12 11v10" /></>),
  star: svg(<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z" />),
  user: svg(<><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>),
  grid: svg(<><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>),
  plus: svg(<><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></>, 2.2),
  chart: svg(<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />),
  pct: svg(<><path d="M19 5L5 19" /><circle cx="7" cy="7" r="2.5" /><circle cx="17" cy="17" r="2.5" /></>),
  users: svg(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c1-3.5 3.5-5 6.5-5s5.5 1.5 6.5 5M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2 .6 3 2.2 3.5 5" /></>),
  scale: svg(<><path d="M12 3v18M5 21h14M6 7h12M6 7l-3 7a3 3 0 0 0 6 0zM18 7l-3 7a3 3 0 0 0 6 0z" /></>),
  back: svg(<path d="M15 18l-6-6 6-6" />),
}

export const Logo = () => (
  <svg className="logo" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="9" fill="#ffc414" /><path d="M9 27h22M14 13h12l5 7v7" stroke="#1c1e21" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /><circle cx="15" cy="28" r="3.2" fill="#1c1e21" /><circle cx="27" cy="28" r="3.2" fill="#1c1e21" /></svg>
)

export const Rota = ({ c }: { c: Carga }) => (
  <div className="route">
    <i></i><div><b>{c.origem_cidade}</b> <span>{c.origem_uf}</span></div>
    <div className="ln"></div><div></div>
    <i className="d"></i><div><b>{c.destino_cidade}</b> <span>{c.destino_uf}</span></div>
  </div>
)

export const Tag = ({ t, cls = '' }: { t: [string, string] | string; cls?: string }) =>
  Array.isArray(t) ? <span className={`tag ${t[1]}`}>{t[0]}</span> : <span className={`tag ${cls}`}>{t}</span>

export function CargaCard({ c, href, extra }: { c: Carga; href: string; extra?: ReactNode }) {
  return (
    <Link className="card" to={href} style={c.destaque ? { border: '2px solid var(--yel)' } : undefined}>
      <div className="row sp"><span className="pk">{c.empresa?.nome || ''}</span><span className="pk">{ha(c.created_at)}</span></div>
      <div className="row sp" style={{ alignItems: 'start' }}>
        <Rota c={c} />
        <div style={{ textAlign: 'right' }}><div className="price">{brl(c.valor)}</div><div className="pk nw">R$ {porKm(c.valor, c.distancia_km)}/km</div></div>
      </div>
      <div className="row">
        {c.destaque && <span className="tag" style={{ background: 'var(--yel)', color: '#17181a' }}>★ Destaque</span>}
        <span className="tag">{c.veiculo}</span><span className="tag">{c.carroceria}</span><span className="tag">{num(c.peso_t)} t</span>
        {extra}
      </div>
      <div className="meta"><span>Distância <b className="nw">{num(c.distancia_km)} km</b></span><span>Coleta <b>{data(c.data_coleta)}</b></span><span>{c.produto}</span></div>
    </Link>
  )
}

export function RotaFig({ c }: { c: Carga }) {
  return (
    <div className="fig">
      <svg viewBox="0 0 600 150" preserveAspectRatio="none" aria-hidden="true">
        <path d="M40 60 C 180 0, 320 100, 560 30" stroke="#3a3d42" strokeWidth="18" fill="none" strokeLinecap="round" />
        <path d="M40 60 C 180 0, 320 100, 560 30" stroke="#ffc414" strokeWidth="3" fill="none" strokeDasharray="14 10" />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'end', padding: '14px 16px', color: '#fff', gap: 8 }}>
        <div><div className="pk" style={{ color: '#a4a8ae' }}>Origem</div><b className="cond" style={{ fontSize: 22 }}>{c.origem_cidade}, {c.origem_uf}</b></div>
        <div className="tag" style={{ background: '#ffc414', color: '#17181a', alignSelf: 'center' }}>{num(c.distancia_km)} km</div>
        <div style={{ textAlign: 'right' }}><div className="pk" style={{ color: '#a4a8ae' }}>Destino</div><b className="cond" style={{ fontSize: 22 }}>{c.destino_cidade}, {c.destino_uf}</b></div>
      </div>
    </div>
  )
}

export const Voltar = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link className="back" to={to}><span style={{ width: 18, height: 18, display: 'inline-flex' }}>{I.back}</span>{children}</Link>
)

export const Carregando = () => <div className="loading">Carregando…</div>
export const Erro = ({ msg }: { msg: string | null }) => (msg ? <div className="err" role="alert">{msg}</div> : null)

export function Medidor({ usado, limite, unidade }: { usado: number; limite: number; unidade: string }) {
  return (
    <div>
      <div className="row sp"><b>{usado} de {limite} {unidade}</b><span className="pk">renova no dia 1º</span></div>
      <div className="split" style={{ marginTop: 6, background: 'var(--line)' }}>
        <div style={{ width: `${Math.min(100, (usado / limite) * 100)}%`, background: usado >= limite ? 'var(--red)' : 'var(--grn)' }} />
      </div>
    </div>
  )
}
