import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useApp, toast } from '../../lib/app'
import { buscarCarga } from '../../lib/consultas'
import { rpc, msgErro } from '../../lib/supabase'
import { STATUS_CARGA, brl, data, iniciais, num, porKm, whatsapp } from '../../lib/format'
import type { Carga, Interessado } from '../../lib/types'
import { Carregando, Erro, RotaFig, Tag, Voltar } from '../../components/ui'

interface MotoristaBusca { id: string; nome: string; cidade: string; uf: string; veiculo: string; carroceria: string; capacidade_t: number; pro: boolean }

export default function CargaEmpresa() {
  const { id = '' } = useParams()
  const { perfil } = useApp()
  const [c, setC] = useState<Carga | null | undefined>(undefined)
  const [ints, setInts] = useState<Interessado[]>([])
  const [busca, setBusca] = useState<MotoristaBusca[] | null>(null)
  const [mesmoVeiculo, setMesmoVeiculo] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const carregar = useCallback(async () => {
    try {
      const [carga, l] = await Promise.all([buscarCarga(id), rpc<Interessado[]>('interessados', { p_carga: id })])
      setC(carga && carga.empresa_id === perfil?.id ? carga : null); setInts(l)
    } catch (e) { setErro(msgErro(e)); setC(null) }
  }, [id, perfil])
  useEffect(() => { carregar() }, [carregar])

  async function acao(fn: string, args: Record<string, unknown>, ok: string, confirmar?: string) {
    if (confirmar && !window.confirm(confirmar)) return
    setErro(null); setOcupado(true)
    try { await rpc(fn, args); toast(ok); await carregar() } catch (e) { setErro(msgErro(e)) }
    setOcupado(false)
  }

  async function buscarMotoristas() {
    try { setBusca(await rpc<MotoristaBusca[]>('buscar_motoristas', { p_veiculo: mesmoVeiculo ? c!.veiculo : null, p_uf: null })) }
    catch (e) { setErro(msgErro(e)) }
  }

  if (c === undefined) return <Carregando />
  if (!c) return <><Voltar to="/painel">Minhas cargas</Voltar><div className="card empty"><h3>Carga não encontrada</h3></div></>

  const interessados = ints.filter((i) => i.status === 'interessado' || i.status === 'escolhido')
  const convidados = ints.filter((i) => i.status === 'convidado')
  const escolhido = ints.find((i) => i.status === 'escolhido')
  const jaNaLista = new Set(ints.map((i) => i.motorista_id))

  return (
    <>
      <Voltar to="/painel">Minhas cargas</Voltar>
      <div className="head"><div><h1>{c.origem_cidade} → {c.destino_cidade}</h1><p>{c.produto} · publicada em {data(c.created_at)}</p></div><Tag t={STATUS_CARGA[c.status]} /></div>
      <Erro msg={erro} />
      <div className="det" style={{ marginTop: erro ? 12 : 0 }}>
        <div style={{ display: 'grid', gap: 14 }}>
          {escolhido && (
            <div className="card" style={{ border: '2px solid var(--grn)', display: 'grid', gap: 10 }}>
              <h3>Motorista escolhido: {escolhido.nome}</h3>
              <p className="pk">{escolhido.veiculo} · {escolhido.carroceria} · {escolhido.cidade}, {escolhido.uf}</p>
              {escolhido.telefone ? <div className="row">
                <a className="btn grn" target="_blank" rel="noreferrer" href={whatsapp(escolhido.telefone, `Olá, ${escolhido.nome.split(' ')[0]}! Aqui é da ${perfil?.nome}, sobre a carga ${c.origem_cidade} → ${c.destino_cidade} na Cargas Rápidas.`)}>Chamar no WhatsApp</a>
                <span className="pk">{escolhido.telefone}</span></div> : <p className="pk">O motorista ainda não cadastrou o WhatsApp.</p>}
              <div className="row">
                {c.status === 'contratada' && <button className="btn sec sm" disabled={ocupado} onClick={() => acao('mudar_status_carga', { p_carga: c.id, p_status: 'concluida' }, 'Frete concluído')}>Marcar como entregue</button>}
                {c.status === 'contratada' && <button className="btn sec sm" disabled={ocupado} onClick={() => acao('mudar_status_carga', { p_carga: c.id, p_status: 'aberta' }, 'Carga reaberta', 'Reabrir a carga para outros motoristas? O motorista escolhido deixa de ver seu contato nesta carga.')}>Não deu certo, reabrir</button>}
              </div>
            </div>
          )}
          <div className="card">
            <h3 style={{ marginBottom: 6 }}>Motoristas interessados</h3>
            {interessados.length === 0 ? <p className="pk">Ninguém ainda. Os motoristas recebem a carga na lista assim que você publica. Você também pode convidar motoristas abaixo.</p> :
              interessados.map((i) => (
                <div className="drv" key={i.candidatura_id}>
                  <div className="av">{iniciais(i.nome)}</div>
                  <div><b>{i.nome}</b>{i.pro && <span className="tag ok" style={{ marginLeft: 6 }}>✓ Verificado</span>}
                    <div className="pk">{i.veiculo} · {i.carroceria}{i.capacidade_t ? ` · ${num(i.capacidade_t)} t` : ''} · {i.cidade}, {i.uf}</div>
                    <div className="pk">{i.viagens > 0 ? `${i.viagens} ${i.viagens > 1 ? 'fretes fechados' : 'frete fechado'} na plataforma` : 'Novo na plataforma'}{i.origem === 'convite' ? ' · aceitou seu convite' : ''}</div></div>
                  <div className="act">{i.status === 'escolhido' ? <span className="tag ok">Escolhido</span> : c.status === 'aberta' &&
                    <button className="btn grn sm" disabled={ocupado} onClick={() => acao('escolher_motorista', { p_candidatura: i.candidatura_id }, 'Motorista escolhido. Contato liberado.', `Escolher ${i.nome} para esta carga? O WhatsApp de vocês será liberado e os outros interessados serão avisados.`)}>Escolher</button>}</div>
                </div>
              ))}
          </div>
          {c.status === 'aberta' && (
            <div className="card">
              <h3 style={{ marginBottom: 4 }}>Convidar motoristas</h3>
              <p className="pk" style={{ marginBottom: 10 }}>Motoristas convidados podem aceitar mesmo no plano grátis.{convidados.length ? ` ${convidados.length} convite(s) aguardando resposta.` : ''}</p>
              <div className="row" style={{ marginBottom: 8 }}>
                <label className="check" style={{ margin: 0 }}><input type="checkbox" checked={mesmoVeiculo} onChange={(e) => setMesmoVeiculo(e.target.checked)} />Só {c.veiculo}</label>
                <button className="btn sec sm" onClick={buscarMotoristas}>Buscar motoristas</button>
              </div>
              {busca && (busca.length === 0 ? <p className="pk">Nenhum motorista encontrado.</p> : busca.map((m) => (
                <div className="drv" key={m.id}>
                  <div className="av">{iniciais(m.nome)}</div>
                  <div><b>{m.nome}</b>{m.pro && <span className="tag ok" style={{ marginLeft: 6 }}>✓ Verificado</span>}<div className="pk">{m.veiculo} · {m.carroceria} · {m.cidade}, {m.uf}</div></div>
                  <div className="act">{jaNaLista.has(m.id) ? <span className="tag">{ints.find((i) => i.motorista_id === m.id)?.status === 'convidado' ? 'Convidado' : 'Na lista'}</span> :
                    <button className="btn sm" disabled={ocupado} onClick={() => acao('convidar', { p_carga: c.id, p_motorista: m.id }, 'Convite enviado')}>Convidar</button>}</div>
                </div>
              )))}
            </div>
          )}
        </div>
        <div className="stick">
          <RotaFig c={c} />
          <div className="card" style={{ display: 'grid', gap: 10 }}>
            <div className="price" style={{ fontSize: 36 }}>{brl(c.valor)}</div>
            <div className="pk">R$ {porKm(c.valor, c.distancia_km)}/km · piso ANTT {brl(c.piso)}</div>
            <div className="kv">
              <div><span>Veículo</span><b>{c.veiculo}</b></div><div><span>Carroceria</span><b>{c.carroceria}</b></div>
              <div><span>Peso</span><b>{num(c.peso_t)} t</b></div><div><span>Coleta</span><b>{data(c.data_coleta)}</b></div>
            </div>
            {c.destaque && <span className="tag" style={{ background: 'var(--yel)', color: '#17181a', justifySelf: 'start' }}>★ Destaque</span>}
            {(c.status === 'aberta' || c.status === 'contratada') &&
              <button className="btn red sm" disabled={ocupado} onClick={() => acao('mudar_status_carga', { p_carga: c.id, p_status: 'cancelada' }, 'Carga cancelada', 'Cancelar esta carga? Ela sai da lista dos motoristas.')}>Cancelar carga</button>}
          </div>
        </div>
      </div>
    </>
  )
}
