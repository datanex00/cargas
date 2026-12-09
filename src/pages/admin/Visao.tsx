import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { rpc, msgErro } from '../../lib/supabase'
import { brlc, dataHora, num } from '../../lib/format'
import { Carregando, Erro } from '../../components/ui'

interface Metricas {
  totais: Record<string, number>
  mensal: { mes: string; cargas: number; candidaturas: number; contatos: number; motoristas: number; empresas: number }[]
  rotas: { rota: string; n: number }[]
  veiculos: { veiculo: string; n: number }[]
  funil: { publicadas: number; com_interessados: number; contratadas: number }
  log: { created_at: string; texto: string }[]
}
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
type Serie = 'cargas' | 'candidaturas' | 'contatos' | 'cadastros'

export default function Visao() {
  const [m, setM] = useState<Metricas | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [serie, setSerie] = useState<Serie>('contatos')
  useEffect(() => { rpc<Metricas>('admin_metricas').then(setM).catch((e) => setErro(msgErro(e))) }, [])
  if (erro) return <Erro msg={erro} />
  if (!m) return <Carregando />
  const t = m.totais
  const val = (x: Metricas['mensal'][number]) => serie === 'cadastros' ? x.motoristas + x.empresas : x[serie]
  const max = Math.max(1, ...m.mensal.map(val))
  const maxR = Math.max(1, ...m.rotas.map((r) => r.n))
  const maxV = Math.max(1, ...m.veiculos.map((r) => r.n))
  const f = m.funil
  const nomes: Record<Serie, string> = { contatos: 'Contatos liberados', cargas: 'Cargas publicadas', candidaturas: 'Candidaturas', cadastros: 'Novos cadastros' }
  return (
    <>
      <div className="head"><div><h1>Visão geral</h1><p>Como a plataforma está sendo usada.</p></div></div>
      {t.pendentes > 0 && <div className="info" style={{ marginBottom: 14 }}>{t.pendentes} {t.pendentes > 1 ? 'cadastros aguardam' : 'cadastro aguarda'} aprovação. <Link to="/admin/cadastros">Revisar</Link></div>}
      {t.pedidos_abertos > 0 && <div className="info" style={{ marginBottom: 14 }}>{t.pedidos_abertos} {t.pedidos_abertos > 1 ? 'pedidos de plano aguardam' : 'pedido de plano aguarda'} ativação. <Link to="/admin/cadastros">Ver</Link></div>}
      <div className="kpi">
        <div className="card"><span>Motoristas</span><b>{num(t.motoristas)}</b></div>
        <div className="card"><span>Empresas</span><b>{num(t.empresas)}</b></div>
        <div className="card"><span>Cargas abertas</span><b>{num(t.cargas_abertas)}</b></div>
        <div className="card"><span>Cargas no mês</span><b>{num(t.cargas_mes)}</b></div>
        <div className="card"><span>Contatos liberados no mês</span><b>{num(t.contatos_mes)}</b></div>
        <div className="card"><span>Média de candidatos por carga</span><b>{Number(t.media_candidatos || 0).toLocaleString('pt-BR')}</b></div>
        <div className="card"><span>Assinantes pagos</span><b>{num(t.assinantes_pagos)}</b></div>
        <div className="card"><span>Receita mensal recorrente</span><b>{brlc(Number(t.mrr))}</b></div>
      </div>
      <div className="dash">
        <div className="card">
          <div className="row sp"><h3>{nomes[serie]} por mês</h3>
            <select aria-label="Série" className="chip" style={{ width: 'auto' }} value={serie} onChange={(e) => setSerie(e.target.value as Serie)}>
              {(Object.keys(nomes) as Serie[]).map((k) => <option key={k} value={k}>{nomes[k]}</option>)}</select></div>
          <p>Últimos 12 meses</p>
          <div className="bars">{m.mensal.map((x) => (
            <div key={x.mes}><b>{val(x)}</b><i style={{ height: `${(val(x) / max) * 100}%`, minHeight: 2 }}></i><em>{MES[Number(x.mes.slice(5)) - 1]}</em></div>
          ))}</div>
        </div>
        <div className="card">
          <h3>Funil de cargas</h3><p>Desde o início</p>
          <div className="hb">
            {([['Publicadas', f.publicadas], ['Com interessados', f.com_interessados], ['Motorista escolhido', f.contratadas]] as [string, number][]).map(([l, n], i) => (
              <div key={l} style={{ display: 'contents' }}><span>{l}</span><s className={i === 2 ? '' : 'y'} style={{ width: `${f.publicadas ? (n / f.publicadas) * 100 : 0}%`, minWidth: 2 }}></s><em>{num(n)}</em></div>
            ))}
          </div>
          <h3 style={{ margin: '20px 0 4px' }}>Cargas bloqueadas</h3>
          <p className="pk">{t.bloqueadas_mes} {t.bloqueadas_mes === 1 ? "tentativa" : "tentativas"} abaixo do piso da ANTT neste mês</p>
          <h3 style={{ margin: '20px 0 4px' }}>Período de teste</h3>
          <p className="pk">{t.em_teste} contas usando o Pro grátis agora</p>
        </div>
      </div>
      <div className="dash">
        <div className="card"><h3>Rotas mais anunciadas</h3><p>Por estado de origem e destino</p>
          {m.rotas.length === 0 ? <p className="pk">Sem dados ainda.</p> : <div className="hb">{m.rotas.map((r) => (
            <div key={r.rota} style={{ display: 'contents' }}><span>{r.rota}</span><s style={{ width: `${(r.n / maxR) * 100}%` }}></s><em>{r.n}</em></div>))}</div>}
        </div>
        <div className="card"><h3>Cargas por veículo</h3><p>Desde o início</p>
          {m.veiculos.length === 0 ? <p className="pk">Sem dados ainda.</p> : <div className="hb">{m.veiculos.map((r) => (
            <div key={r.veiculo} style={{ display: 'contents' }}><span>{r.veiculo}</span><s className="y" style={{ width: `${(r.n / maxV) * 100}%` }}></s><em>{r.n}</em></div>))}</div>}
        </div>
      </div>
      <div className="card"><h3 style={{ marginBottom: 8 }}>Histórico de ações</h3>
        {m.log.length === 0 ? <p className="pk">Nenhuma ação ainda.</p> : <div className="list">{m.log.map((l, i) => (
          <div className="it" key={i}><span>{l.texto}</span><span className="pk nw">{dataHora(l.created_at)}</span></div>))}</div>}
      </div>
    </>
  )
}
