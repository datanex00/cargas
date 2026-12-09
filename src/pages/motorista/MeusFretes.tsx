import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../../lib/app'
import { supabase, msgErro } from '../../lib/supabase'
import { normalizar } from '../../lib/consultas'
import { STATUS_CAND, brl, data } from '../../lib/format'
import type { Carga, Candidatura } from '../../lib/types'
import { Carregando, Erro, Tag } from '../../components/ui'

type Item = Candidatura & { carga: Carga }

export default function MeusFretes() {
  const { perfil } = useApp()
  const [itens, setItens] = useState<Item[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  useEffect(() => {
    supabase.from('candidaturas').select('*, carga:cargas(*, empresa:profiles!empresa_id(nome,cidade,uf))')
      .eq('motorista_id', perfil!.id).order('created_at', { ascending: false })
      .then(({ data: d, error }) => {
        if (error) return setErro(msgErro(error))
        setItens(((d || []) as Item[]).filter((x) => x.carga).map((x) => ({ ...x, carga: normalizar(x.carga) })))
      })
  }, [perfil])

  const grupos: [string, (i: Item) => boolean][] = [
    ['Convites de empresas', (i) => i.status === 'convidado' && i.carga.status === 'aberta'],
    ['Escolhido pela empresa', (i) => i.status === 'escolhido'],
    ['Aguardando a empresa', (i) => i.status === 'interessado' && i.carga.status === 'aberta'],
    ['Histórico', (i) => !(['convidado', 'interessado'].includes(i.status) && i.carga.status === 'aberta') && i.status !== 'escolhido'],
  ]
  return (
    <>
      <div className="head"><div><h1>Meus fretes</h1><p>Suas candidaturas, convites e cargas fechadas.</p></div></div>
      <Erro msg={erro} />
      {!itens ? <Carregando /> : itens.length === 0 ? (
        <div className="card empty"><h3>Você ainda não se candidatou a nenhuma carga</h3><p style={{ margin: '8px 0 14px' }}>Veja as cargas abertas e mostre interesse.</p><Link className="btn" to="/cargas">Ver cargas</Link></div>
      ) : grupos.map(([titulo, fn]) => {
        const l = itens.filter(fn)
        if (!l.length) return null
        return (
          <section key={titulo} style={{ marginBottom: 18 }}>
            <h3 style={{ marginBottom: 8 }}>{titulo}</h3>
            <div className="card list">{l.map((i) => (
              <Link key={i.id} className="it" to={`/cargas/${i.carga_id}`}>
                <div><b>{i.carga.origem_cidade}, {i.carga.origem_uf} → {i.carga.destino_cidade}, {i.carga.destino_uf}</b>
                  <div className="pk">{i.carga.empresa?.nome} · {i.carga.veiculo} · coleta {data(i.carga.data_coleta)}</div>
                  <div className="row" style={{ marginTop: 4 }}><Tag t={i.carga.status === 'cancelada' ? ['Carga cancelada', 'no'] : STATUS_CAND[i.status]} /></div></div>
                <div className="price" style={{ fontSize: 24 }}>{brl(i.carga.valor)}</div>
              </Link>
            ))}</div>
          </section>
        )
      })}
    </>
  )
}
