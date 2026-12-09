import { useCallback, useEffect, useState } from 'react'
import { buscarCargas } from '../../lib/consultas'
import { rpc, msgErro } from '../../lib/supabase'
import { toast } from '../../lib/app'
import { STATUS_CARGA, brl, data } from '../../lib/format'
import type { Carga } from '../../lib/types'
import { Carregando, Erro, Tag } from '../../components/ui'

export default function Anuncios() {
  const [l, setL] = useState<Carga[] | null>(null)
  const [filtro, setFiltro] = useState('todas')
  const [erro, setErro] = useState<string | null>(null)
  const carregar = useCallback(() => {
    buscarCargas((q) => q.order('created_at', { ascending: false }).limit(500)).then(setL).catch((e) => setErro(msgErro(e)))
  }, [])
  useEffect(carregar, [carregar])
  async function moderar(c: Carga, remover: boolean) {
    if (remover && !window.confirm(`Remover o anúncio ${c.origem_cidade} → ${c.destino_cidade}?`)) return
    try { await rpc('admin_moderar_carga', { p_carga: c.id, p_remover: remover }); toast(remover ? 'Anúncio removido' : 'Anúncio restaurado'); carregar() }
    catch (e) { setErro(msgErro(e)) }
  }
  const lista = (l || []).filter((c) => filtro === 'todas' || c.status === filtro)
  return (
    <>
      <div className="head"><div><h1>Anúncios de carga</h1><p>{l ? `${l.length} anúncios` : ''}</p></div></div>
      <div className="chips">{['todas', 'aberta', 'contratada', 'concluida', 'cancelada', 'removida'].map((s) => (
        <button key={s} className={`chip ${filtro === s ? 'on' : ''}`} onClick={() => setFiltro(s)}>{s === 'todas' ? 'Todas' : STATUS_CARGA[s][0]}</button>))}</div>
      <Erro msg={erro} />
      {!l ? <Carregando /> : lista.length === 0 ? <div className="card empty">Nenhum anúncio.</div> : (
        <div className="card scroll"><table className="tbl stack">
          <thead><tr><th>Rota</th><th>Empresa</th><th>Status</th><th className="n">Frete</th><th className="n">Piso ANTT</th><th>Publicada</th><th></th></tr></thead>
          <tbody>{lista.map((c) => (
            <tr key={c.id}>
              <td data-l="Rota"><b>{c.origem_cidade}, {c.origem_uf} → {c.destino_cidade}, {c.destino_uf}</b><div className="pk">{c.destaque ? '★ Destaque · ' : ''}{c.veiculo} · {c.peso_t} t · {c.produto}</div></td>
              <td data-l="Empresa">{c.empresa?.nome}</td>
              <td data-l="Status"><Tag t={STATUS_CARGA[c.status]} /></td>
              <td className="n" data-l="Frete">{brl(c.valor)}</td>
              <td className="n" data-l="Piso ANTT">{brl(c.piso)}</td>
              <td data-l="Publicada">{data(c.created_at)}</td>
              <td data-l="">{c.status === 'removida' ? <button className="btn sec sm" onClick={() => moderar(c, false)}>Restaurar</button> : <button className="btn red sm" onClick={() => moderar(c, true)}>Remover</button>}</td>
            </tr>))}</tbody>
        </table></div>
      )}
    </>
  )
}
