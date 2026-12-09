import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../../lib/app'
import { buscarCargas } from '../../lib/consultas'
import { supabase, msgErro } from '../../lib/supabase'
import { STATUS_CARGA, brl } from '../../lib/format'
import type { Carga } from '../../lib/types'
import { CargaCard, Carregando, Erro, Medidor, Tag } from '../../components/ui'

export default function Painel() {
  const { perfil, cobranca, planoAtual } = useApp()
  const [cargas, setCargas] = useState<Carga[] | null>(null)
  const [cont, setCont] = useState<Record<string, number>>({})
  const [erro, setErro] = useState<string | null>(null)
  const [aba, setAba] = useState<'ativas' | 'todas'>('ativas')

  useEffect(() => {
    (async () => {
      try {
        const l = await buscarCargas((q) => q.eq('empresa_id', perfil!.id).order('created_at', { ascending: false }))
        setCargas(l)
        const ids = l.filter((c) => c.status === 'aberta').map((c) => c.id)
        if (ids.length) {
          const { data } = await supabase.from('candidaturas').select('carga_id').in('carga_id', ids).eq('status', 'interessado')
          const m: Record<string, number> = {}
          for (const r of data || []) m[r.carga_id] = (m[r.carga_id] || 0) + 1
          setCont(m)
        }
      } catch (e) { setErro(msgErro(e)) }
    })()
  }, [perfil])

  const inicioMes = new Date(); inicioMes.setDate(1); inicioMes.setHours(0, 0, 0, 0)
  const doMes = (cargas || []).filter((c) => new Date(c.created_at) >= inicioMes && c.status !== 'removida').length
  const lim = cobranca ? planoAtual?.limite_cargas_mes : null
  const lista = (cargas || []).filter((c) => aba === 'todas' || ['aberta', 'contratada'].includes(c.status))
  const abertas = (cargas || []).filter((c) => c.status === 'aberta').length
  const totalInt = Object.values(cont).reduce((a, b) => a + b, 0)

  return (
    <>
      <div className="head"><div><h1>Minhas cargas</h1><p>{perfil?.nome}</p></div><Link className="btn" to="/publicar">Publicar carga</Link></div>
      {perfil?.status === 'pendente' && <div className="info" style={{ marginBottom: 14 }}>Seu cadastro está em análise. Você poderá publicar assim que for aprovado.</div>}
      <div className="stat">
        <div className="card"><b>{abertas}</b><span>cargas abertas</span></div>
        <div className="card"><b>{totalInt}</b><span>motoristas interessados</span></div>
        <div className="card"><b>{(cargas || []).filter((c) => c.status === 'contratada' || c.status === 'concluida').length}</b><span>com motorista escolhido</span></div>
        <div className="card"><b>{brl((cargas || []).filter((c) => c.status !== 'removida' && c.status !== 'cancelada').reduce((a, c) => a + c.valor, 0))}</b><span>em fretes anunciados</span></div>
      </div>
      {lim ? <div className="card" style={{ marginBottom: 16 }}><Medidor usado={doMes} limite={lim} unidade="cargas este mês" /><p className="pk" style={{ marginTop: 6 }}>Plano {planoAtual?.nome}. <Link to="/plano">Ver planos</Link></p></div> : null}
      <div className="chips">
        <button className={`chip ${aba === 'ativas' ? 'on' : ''}`} onClick={() => setAba('ativas')}>Em andamento</button>
        <button className={`chip ${aba === 'todas' ? 'on' : ''}`} onClick={() => setAba('todas')}>Todas</button>
      </div>
      <Erro msg={erro} />
      {!cargas ? <Carregando /> : lista.length === 0 ? (
        <div className="card empty"><h3>Nenhuma carga {aba === 'ativas' ? 'em andamento' : 'publicada'}</h3><p style={{ margin: '8px 0 14px' }}>Publique sua primeira carga e receba motoristas interessados.</p><Link className="btn" to="/publicar">Publicar carga</Link></div>
      ) : (
        <div className="grid">{lista.map((c) => (
          <CargaCard key={c.id} c={{ ...c, empresa: null }} href={`/painel/${c.id}`} extra={<>
            <Tag t={STATUS_CARGA[c.status]} />
            {c.status === 'aberta' && <span className="tag">{cont[c.id] || 0} interessados</span>}
          </>} />
        ))}</div>
      )}
    </>
  )
}
