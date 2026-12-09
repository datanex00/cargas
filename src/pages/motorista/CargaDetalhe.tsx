import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useApp, toast } from '../../lib/app'
import { buscarCarga } from '../../lib/consultas'
import { supabase, rpc, msgErro } from '../../lib/supabase'
import { STATUS_CAND, brl, data, num, porKm, whatsapp } from '../../lib/format'
import type { Carga, Candidatura } from '../../lib/types'
import { Carregando, Erro, RotaFig, Tag, Voltar } from '../../components/ui'

export default function CargaDetalhe() {
  const { id = '' } = useParams()
  const { perfil, cobranca, planoAtual } = useApp()
  const [c, setC] = useState<Carga | null | undefined>(undefined)
  const [cand, setCand] = useState<Candidatura | null>(null)
  const [contato, setContato] = useState<{ nome: string; telefone: string; responsavel: string } | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const carregar = useCallback(async () => {
    try {
      const [carga, cd] = await Promise.all([
        buscarCarga(id),
        supabase.from('candidaturas').select('*').eq('carga_id', id).eq('motorista_id', perfil!.id).maybeSingle(),
      ])
      setC(carga); setCand((cd.data as Candidatura) || null)
      if (cd.data?.status === 'escolhido') {
        const r = await rpc<{ nome: string; telefone: string; responsavel: string }[]>('contato_empresa', { p_carga: id })
        setContato(r[0] || null)
      }
    } catch (e) { setErro(msgErro(e)); setC(null) }
  }, [id, perfil])
  useEffect(() => { carregar() }, [carregar])

  async function acao(fn: string, args: Record<string, unknown>, ok: string) {
    setErro(null); setOcupado(true)
    try { await rpc(fn, args); toast(ok); await carregar() } catch (e) { setErro(msgErro(e)) }
    setOcupado(false)
  }

  if (c === undefined) return <Carregando />
  if (!c) return <><Voltar to="/cargas">Cargas</Voltar><div className="card empty"><h3>Carga não encontrada</h3><p>Ela pode ter sido fechada pela empresa.</p></div></>

  const podeCandidatar = !cobranca || planoAtual?.pode_candidatar
  const st = cand?.status
  const aberta = c.status === 'aberta'
  return (
    <>
      <Voltar to="/cargas">Cargas</Voltar>
      <div className="head"><div>
        <h1>{c.origem_cidade} → {c.destino_cidade}</h1>
        <p>{c.empresa?.nome} · {c.empresa?.cidade}{c.empresa?.uf ? `, ${c.empresa.uf}` : ''}</p>
      </div>{st && <Tag t={STATUS_CAND[st]} />}</div>
      <div className="det">
        <div style={{ display: 'grid', gap: 14 }}>
          <RotaFig c={c} />
          <div className="card">
            <h3 style={{ marginBottom: 14 }}>Detalhes da carga</h3>
            <div className="kv">
              <div><span>Produto</span><b>{c.produto}</b></div>
              <div><span>Peso</span><b>{num(c.peso_t)} t</b></div>
              <div><span>Veículo</span><b>{c.veiculo}</b></div>
              <div><span>Carroceria</span><b>{c.carroceria}</b></div>
              <div><span>Coleta</span><b>{data(c.data_coleta)}</b></div>
              <div><span>Entrega até</span><b>{data(c.data_entrega)}</b></div>
              <div><span>Distância</span><b>{num(c.distancia_km)} km</b></div>
              <div><span>Piso ANTT estimado</span><b>{brl(c.piso)}</b></div>
            </div>
            {c.observacoes && <p style={{ marginTop: 14, whiteSpace: 'pre-wrap' }}><b>Observações:</b> {c.observacoes}</p>}
          </div>
        </div>
        <div className="stick">
          <div className="card" style={{ display: 'grid', gap: 12 }}>
            <div><div className="price" style={{ fontSize: 40 }}>{brl(c.valor)}</div><div className="pk">R$ {porKm(c.valor, c.distancia_km)}/km · pago direto pela empresa</div></div>
            <Erro msg={erro} />
            {st === 'escolhido' ? (
              <>
                <div className="okbox">A empresa escolheu você para esta carga.</div>
                {contato ? <>
                  <p>Fale com <b>{contato.responsavel || contato.nome}</b> para combinar coleta, documentos e pagamento.</p>
                  <a className="btn grn" href={whatsapp(contato.telefone, `Olá! Sou ${perfil?.nome}, fui escolhido pela Cargas Rápidas para a carga ${c.origem_cidade} → ${c.destino_cidade}.`)} target="_blank" rel="noreferrer">Chamar no WhatsApp</a>
                  <p className="pk">{contato.telefone}</p>
                </> : <p className="pk">A empresa ainda não cadastrou o WhatsApp.</p>}
              </>
            ) : st === 'convidado' && aberta ? (
              <>
                <div className="okbox">A empresa convidou você para esta carga.</div>
                <button className="btn" disabled={ocupado} onClick={() => acao('responder_convite', { p_carga: c.id, p_aceitar: true }, 'Convite aceito')}>Aceitar convite</button>
                <button className="btn sec" disabled={ocupado} onClick={() => acao('responder_convite', { p_carga: c.id, p_aceitar: false }, 'Convite recusado')}>Recusar</button>
              </>
            ) : st === 'interessado' ? (
              <>
                <p>Você está na lista de interessados. Se a empresa escolher você, o WhatsApp dela aparece aqui.</p>
                <button className="btn sec" disabled={ocupado} onClick={() => acao('desistir', { p_carga: c.id }, 'Candidatura cancelada')}>Desistir da carga</button>
              </>
            ) : st === 'nao_selecionado' ? (
              <p>A empresa escolheu outro motorista desta vez.</p>
            ) : !aberta ? (
              <p>Esta carga já foi fechada.</p>
            ) : perfil?.status !== 'ativo' ? (
              <div className="info">Seu cadastro está em análise. Assim que for aprovado, você pode se candidatar.</div>
            ) : podeCandidatar ? (
              <>
                <button className="btn" disabled={ocupado} onClick={() => acao('candidatar', { p_carga: c.id }, 'Candidatura enviada')}>Tenho interesse</button>
                <p className="pk">A empresa vê seu nome, cidade e veículo. Seu WhatsApp só é liberado se ela escolher você.</p>
              </>
            ) : (
              <>
                <p>No plano Grátis você vê as cargas e aceita convites. Para se candidatar, assine o Motorista Pro ou o passe semanal.</p>
                <Link className="btn" to="/plano">Ver planos</Link>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
