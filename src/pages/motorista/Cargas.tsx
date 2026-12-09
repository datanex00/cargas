import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../../lib/app'
import { buscarCargas } from '../../lib/consultas'
import { supabase, msgErro } from '../../lib/supabase'
import { CARROCERIAS, STATUS_CAND, UFS } from '../../lib/format'
import type { Carga } from '../../lib/types'
import { CargaCard, Carregando, Erro, Tag } from '../../components/ui'

const FKEY = 'cargas.filtros'

export default function Cargas() {
  const { perfil, veiculos, cobranca, planoAtual } = useApp()
  const [cargas, setCargas] = useState<Carga[] | null>(null)
  const [minhas, setMinhas] = useState<Record<string, string>>({})
  const [erro, setErro] = useState<string | null>(null)
  const [f, setF] = useState(() => {
    try { return { q: '', uo: '', ud: '', v: '', c: '', compat: false, ord: 'rec', ...JSON.parse(sessionStorage.getItem(FKEY) || '{}') } }
    catch { return { q: '', uo: '', ud: '', v: '', c: '', compat: false, ord: 'rec' } }
  })
  useEffect(() => { sessionStorage.setItem(FKEY, JSON.stringify(f)) }, [f])

  useEffect(() => {
    let vivo = true
    async function carregar() {
      try {
        const [lista, cand] = await Promise.all([
          buscarCargas((q) => q.eq('status', 'aberta').order('destaque', { ascending: false }).order('created_at', { ascending: false }).limit(300)),
          supabase.from('candidaturas').select('carga_id,status').eq('motorista_id', perfil!.id),
        ])
        if (!vivo) return
        setCargas(lista)
        setMinhas(Object.fromEntries((cand.data || []).map((x) => [x.carga_id, x.status])))
      } catch (e) { if (vivo) setErro(msgErro(e)) }
    }
    carregar()
    const canal = supabase.channel('cargas-abertas')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cargas' }, () => carregar())
      .subscribe()
    return () => { vivo = false; supabase.removeChannel(canal) }
  }, [perfil])

  const ordem = veiculos.map((v) => v.nome)
  const lista = useMemo(() => {
    if (!cargas) return []
    const q = f.q.trim().toLowerCase()
    const r = cargas.filter((c) =>
      (!q || `${c.origem_cidade} ${c.destino_cidade} ${c.produto} ${c.empresa?.nome || ''}`.toLowerCase().includes(q)) &&
      (!f.uo || c.origem_uf === f.uo) && (!f.ud || c.destino_uf === f.ud) &&
      (!f.v || c.veiculo === f.v) && (!f.c || c.carroceria === f.c) &&
      (!f.compat || (ordem.indexOf(c.veiculo) <= ordem.indexOf(perfil?.veiculo || '') && (!perfil?.capacidade_t || c.peso_t <= Number(perfil.capacidade_t)))))
    if (f.ord === 'valor') r.sort((a, b) => b.valor - a.valor)
    else if (f.ord === 'km') r.sort((a, b) => b.valor / b.distancia_km - a.valor / a.distancia_km)
    else if (f.ord === 'coleta') r.sort((a, b) => a.data_coleta.localeCompare(b.data_coleta))
    return r
  }, [cargas, f, perfil, ordem])

  const podeCandidatar = !cobranca || planoAtual?.pode_candidatar
  const convites = Object.values(minhas).filter((s) => s === 'convidado').length

  return (
    <>
      <div className="head"><div><h1>Cargas disponíveis</h1><p>{cargas ? `${lista.length} de ${cargas.length} cargas abertas` : 'Buscando cargas…'}</p></div></div>
      {perfil?.status === 'pendente' && <div className="info" style={{ marginBottom: 14 }}>Seu cadastro está em análise. Você já pode ver as cargas e avisamos quando puder se candidatar.</div>}
      {!podeCandidatar && <div className="info" style={{ marginBottom: 14 }}>No plano Grátis você vê todas as cargas e aceita convites. Para se candidatar, <Link to="/plano">assine o Pro ou o passe semanal</Link>.</div>}
      {convites > 0 && <div className="okbox" style={{ marginBottom: 14 }}>Você tem {convites} {convites > 1 ? 'convites' : 'convite'} de empresas. <Link to="/meus-fretes">Ver convites</Link></div>}
      <div className="filters">
        <div className="q"><label htmlFor="q" className="pk">Buscar</label><input id="q" type="search" placeholder="Cidade, produto ou empresa" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} /></div>
        <div><label htmlFor="uo" className="pk">Origem</label><select id="uo" value={f.uo} onChange={(e) => setF({ ...f, uo: e.target.value })}><option value="">Todas</option>{UFS.map((u) => <option key={u}>{u}</option>)}</select></div>
        <div><label htmlFor="ud" className="pk">Destino</label><select id="ud" value={f.ud} onChange={(e) => setF({ ...f, ud: e.target.value })}><option value="">Todos</option>{UFS.map((u) => <option key={u}>{u}</option>)}</select></div>
        <div><label htmlFor="ve" className="pk">Veículo</label><select id="ve" value={f.v} onChange={(e) => setF({ ...f, v: e.target.value })}><option value="">Todos</option>{veiculos.map((v) => <option key={v.nome}>{v.nome}</option>)}</select></div>
      </div>
      <div className="chips">
        <button className={`chip ${f.compat ? 'on' : ''}`} onClick={() => setF({ ...f, compat: !f.compat })}>Compatíveis com meu {perfil?.veiculo || 'veículo'}</button>
        <select aria-label="Carroceria" className="chip" style={{ width: 'auto' }} value={f.c} onChange={(e) => setF({ ...f, c: e.target.value })}><option value="">Toda carroceria</option>{CARROCERIAS.map((c) => <option key={c}>{c}</option>)}</select>
        <select aria-label="Ordenar" className="chip" style={{ width: 'auto' }} value={f.ord} onChange={(e) => setF({ ...f, ord: e.target.value })}>
          <option value="rec">Mais recentes</option><option value="valor">Maior valor</option><option value="km">Maior R$/km</option><option value="coleta">Coleta mais cedo</option>
        </select>
      </div>
      <Erro msg={erro} />
      {!cargas && !erro ? <Carregando /> : lista.length === 0 ? (
        <div className="card empty"><h3>Nenhuma carga com esses filtros</h3><p style={{ marginTop: 8 }}>{cargas?.length ? 'Tente limpar os filtros.' : 'Assim que uma empresa publicar, ela aparece aqui.'}</p>
          {cargas?.length ? <button className="btn sec sm" style={{ marginTop: 12 }} onClick={() => setF({ q: '', uo: '', ud: '', v: '', c: '', compat: false, ord: 'rec' })}>Limpar filtros</button> : null}</div>
      ) : (
        <div className="grid">{lista.map((c) => <CargaCard key={c.id} c={c} href={`/cargas/${c.id}`} extra={minhas[c.id] && <Tag t={STATUS_CAND[minhas[c.id]]} />} />)}</div>
      )}
    </>
  )
}
