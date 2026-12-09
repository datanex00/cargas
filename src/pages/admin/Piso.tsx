import { useEffect, useState } from 'react'
import { useApp, toast } from '../../lib/app'
import { rpc, msgErro } from '../../lib/supabase'
import { brlc } from '../../lib/format'
import { Erro } from '../../components/ui'

export default function Piso() {
  const { coefs, veiculos, recarregarRef, calcPiso } = useApp()
  const [ed, setEd] = useState<Record<number, { ccd: string; cc: string }>>({})
  const [erro, setErro] = useState<string | null>(null)
  useEffect(() => { setEd(Object.fromEntries(coefs.map((c) => [c.eixos, { ccd: String(c.ccd).replace('.', ','), cc: String(c.cc).replace('.', ',') }]))) }, [coefs])
  async function salvar(eixos: number) {
    setErro(null)
    try {
      await rpc('admin_atualizar_piso', { p_eixos: eixos, p_ccd: Number(ed[eixos].ccd.replace(',', '.')), p_cc: Number(ed[eixos].cc.replace(',', '.')) })
      await recarregarRef(); toast('Coeficiente salvo')
    } catch (e) { setErro(msgErro(e)) }
  }
  return (
    <>
      <div className="head"><div><h1>Piso mínimo da ANTT</h1><p>Piso = distância × CCD + CC. Tabela A, carga geral, lotação.</p></div></div>
      <div className="info" style={{ marginBottom: 14 }}>Valores iniciais da Portaria SUROC nº 22/2026, em vigor desde 30/09/2026. Quando a ANTT publicar reajuste, atualize aqui. Cargas já publicadas mantêm o piso da data de publicação.</div>
      <Erro msg={erro} />
      <div className="card scroll"><table className="tbl stack">
        <thead><tr><th>Eixos</th><th>Veículos</th><th>CCD (R$/km)</th><th>CC (R$)</th><th className="n">Exemplo 500 km</th><th></th></tr></thead>
        <tbody>{[...coefs].sort((a, b) => a.eixos - b.eixos).map((c) => {
          const vs = veiculos.filter((v) => v.eixos === c.eixos)
          const e = ed[c.eixos]; if (!e) return null
          return (
            <tr key={c.eixos}>
              <td data-l="Eixos"><b>{c.eixos}</b></td>
              <td data-l="Veículos">{vs.map((v) => v.nome).join(', ') || '—'}</td>
              <td data-l="CCD"><input inputMode="decimal" style={{ width: 110 }} value={e.ccd} onChange={(x) => setEd({ ...ed, [c.eixos]: { ...e, ccd: x.target.value } })} /></td>
              <td data-l="CC"><input inputMode="decimal" style={{ width: 110 }} value={e.cc} onChange={(x) => setEd({ ...ed, [c.eixos]: { ...e, cc: x.target.value } })} /></td>
              <td className="n" data-l="500 km">{vs[0] ? brlc(calcPiso(vs[0].nome, 500) || 0) : '—'}</td>
              <td data-l=""><button className="btn sec sm" onClick={() => salvar(c.eixos)}>Salvar</button></td>
            </tr>
          )
        })}</tbody>
      </table></div>
    </>
  )
}
