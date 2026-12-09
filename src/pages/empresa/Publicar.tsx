import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp, toast } from '../../lib/app'
import { rpc, msgErro } from '../../lib/supabase'
import { CARROCERIAS, UFS, brlc, hojeISO, num } from '../../lib/format'
import { Erro } from '../../components/ui'

export default function Publicar() {
  const { perfil, veiculos, calcPiso, cobranca, planoAtual } = useApp()
  const nav = useNavigate()
  const [f, setF] = useState({
    origem_cidade: perfil?.cidade || '', origem_uf: perfil?.uf || '', destino_cidade: '', destino_uf: '',
    distancia_km: '', peso_t: '', produto: '', veiculo: 'Truck', carroceria: 'Baú', valor: '',
    data_coleta: hojeISO(), data_entrega: '', observacoes: '', destaque: false,
  })
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  const km = parseInt(f.distancia_km) || 0
  const valor = Number(f.valor.replace(/\./g, '').replace(',', '.')) || 0
  const piso = calcPiso(f.veiculo, km)
  const abaixo = piso != null && valor > 0 && valor < piso
  const cap = veiculos.find((v) => v.nome === f.veiculo)?.capacidade_t
  const pesoAlto = cap && Number(f.peso_t.replace(',', '.')) > cap
  const podeDestacar = !cobranca || (planoAtual?.destaques_mes || 0) > 0

  if (perfil?.status !== 'ativo') return (
    <><div className="head"><div><h1>Publicar carga</h1></div></div>
      <div className="info">{perfil?.status === 'bloqueado' ? 'Sua conta está bloqueada. Fale com o suporte.' : 'Seu cadastro está em análise. Você poderá publicar assim que ele for aprovado.'}</div></>
  )

  async function enviar(e: FormEvent) {
    e.preventDefault(); setErro(null)
    if (!f.origem_uf || !f.destino_uf) return setErro('Escolha o estado de origem e de destino.')
    if (abaixo) {
      rpc('registrar_tentativa_abaixo_piso', { p_veiculo: f.veiculo, p_km: km, p_valor: valor }).catch(() => {})
      return setErro(`O frete está abaixo do piso mínimo da ANTT (${brlc(piso!)}). Ajuste o valor para publicar.`)
    }
    setEnviando(true)
    try {
      const id = await rpc<string>('publicar_carga', {
        p_origem_cidade: f.origem_cidade, p_origem_uf: f.origem_uf, p_destino_cidade: f.destino_cidade, p_destino_uf: f.destino_uf,
        p_distancia_km: km, p_peso_t: Number(f.peso_t.replace(',', '.')), p_produto: f.produto, p_veiculo: f.veiculo,
        p_carroceria: f.carroceria, p_valor: valor, p_data_coleta: f.data_coleta, p_data_entrega: f.data_entrega || null,
        p_observacoes: f.observacoes, p_destaque: f.destaque,
      })
      toast('Carga publicada')
      nav(`/painel/${id}`)
    } catch (e) { setErro(msgErro(e)) }
    setEnviando(false)
  }

  return (
    <>
      <div className="head"><div><h1>Publicar carga</h1><p>Motoristas veem a carga assim que você publicar.</p></div></div>
      <form className="form" onSubmit={enviar}>
        <div className="card form">
          <h3>Rota</h3>
          <div className="two">
            <div><label htmlFor="oc">Cidade de origem</label><input id="oc" required value={f.origem_cidade} onChange={set('origem_cidade')} /></div>
            <div><label htmlFor="ou">UF</label><select id="ou" required value={f.origem_uf} onChange={set('origem_uf')}><option value="">UF</option>{UFS.map((u) => <option key={u}>{u}</option>)}</select></div>
          </div>
          <div className="two">
            <div><label htmlFor="dc">Cidade de destino</label><input id="dc" required value={f.destino_cidade} onChange={set('destino_cidade')} /></div>
            <div><label htmlFor="du">UF</label><select id="du" required value={f.destino_uf} onChange={set('destino_uf')}><option value="">UF</option>{UFS.map((u) => <option key={u}>{u}</option>)}</select></div>
          </div>
          <div><label htmlFor="km">Distância (km)</label><input id="km" inputMode="numeric" required value={f.distancia_km} onChange={(e) => setF({ ...f, distancia_km: e.target.value.replace(/\D/g, '') })} />
            <p className="pk" style={{ marginTop: 4 }}>A distância da rota que vai no documento da viagem.</p></div>
        </div>
        <div className="card form">
          <h3>Carga e veículo</h3>
          <div className="two">
            <div><label htmlFor="pr">Produto</label><input id="pr" required placeholder="Ex.: Soja em grãos" value={f.produto} onChange={set('produto')} /></div>
            <div><label htmlFor="pe">Peso (t)</label><input id="pe" inputMode="decimal" required value={f.peso_t} onChange={set('peso_t')} /></div>
          </div>
          <div><label>Veículo</label><div className="opts">{veiculos.map((v) => (
            <button type="button" key={v.nome} className={`opt ${f.veiculo === v.nome ? 'on' : ''}`} onClick={() => setF({ ...f, veiculo: v.nome })}><b>{v.nome}</b><small>{v.eixos} eixos · até {v.capacidade_t} t</small></button>
          ))}</div></div>
          {pesoAlto ? <p className="pk" style={{ color: 'var(--red)' }}>O peso passa da capacidade típica de um {f.veiculo}.</p> : null}
          <div><label htmlFor="ca">Carroceria</label><select id="ca" value={f.carroceria} onChange={set('carroceria')}>{CARROCERIAS.map((c) => <option key={c}>{c}</option>)}</select></div>
          <div className="two">
            <div><label htmlFor="co">Coleta</label><input id="co" type="date" required min={hojeISO()} value={f.data_coleta} onChange={set('data_coleta')} /></div>
            <div><label htmlFor="en">Entrega até (opcional)</label><input id="en" type="date" min={f.data_coleta} value={f.data_entrega} onChange={set('data_entrega')} /></div>
          </div>
          <div><label htmlFor="ob">Observações</label><textarea id="ob" maxLength={1000} placeholder="Exigências, horários, documentos…" value={f.observacoes} onChange={set('observacoes')} /></div>
        </div>
        <div className="card form">
          <h3>Valor do frete</h3>
          <div><label htmlFor="va">Valor total (R$)</label><input id="va" inputMode="decimal" required value={f.valor} onChange={set('valor')} /></div>
          {piso != null && km > 0 && (
            <div className={abaixo ? 'err' : 'info'} style={abaixo ? undefined : { background: 'var(--grnbg)' }}>
              {abaixo ? <b>Abaixo do piso mínimo da ANTT.</b> : valor > 0 ? <b style={{ color: 'var(--grn)' }}>Acima do piso mínimo da ANTT.</b> : <b>Piso mínimo da ANTT</b>}
              {' '}Para {f.veiculo} em {num(km)} km o piso estimado é <b>{brlc(piso)}</b>{valor > 0 && <>. Seu frete: R$ {(valor / km).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}/km</>}.
              <div className="pk" style={{ marginTop: 4 }}>Tabela A, carga geral, lotação. Para carga frigorificada, perigosa ou granel, confira o piso na calculadora oficial da ANTT.</div>
            </div>
          )}
          <label className="check"><input type="checkbox" checked={f.destaque} disabled={!podeDestacar} onChange={(e) => setF({ ...f, destaque: e.target.checked })} />
            Destacar no topo da lista {cobranca ? (podeDestacar ? `(${planoAtual?.destaques_mes} por mês no seu plano)` : '(disponível nos planos Pro e Plus)') : '(grátis no período de testes)'}</label>
        </div>
        <Erro msg={erro} />
        {erro && /limite/.test(erro) && <p><Link className="btn sec sm" to="/plano">Ver planos</Link></p>}
        <div className="row"><button className="btn" disabled={enviando}>{enviando ? 'Publicando…' : 'Publicar carga'}</button><Link className="btn sec" to="/painel">Cancelar</Link></div>
      </form>
    </>
  )
}
