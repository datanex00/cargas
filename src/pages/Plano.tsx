import { useEffect, useState } from 'react'
import { useApp, toast } from '../lib/app'
import { supabase, rpc, msgErro } from '../lib/supabase'
import { brlc, data, whatsapp } from '../lib/format'
import { Erro } from '../components/ui'

export default function Plano() {
  const { perfil, planos, planoAtual, assinatura, cobranca, config } = useApp()
  const [pedido, setPedido] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  useEffect(() => {
    supabase.from('pedidos_plano').select('plano').eq('usuario_id', perfil!.id).eq('status', 'aberto').maybeSingle()
      .then(({ data: d }) => setPedido(d?.plano || null))
  }, [perfil])
  if (!perfil) return null
  const emp = perfil.papel === 'empresa'
  const meus = planos.filter((p) => p.papel === perfil.papel && p.ativo)
  const vence = assinatura?.valido_ate && planoAtual?.codigo === assinatura.plano ? assinatura.valido_ate : null
  const emTeste = assinatura?.origem === 'teste' && vence

  async function pedir(codigo: string) {
    setErro(null)
    try { await rpc('pedir_plano', { p_plano: codigo }); setPedido(codigo); toast('Pedido enviado') } catch (e) { setErro(msgErro(e)) }
  }

  return (
    <>
      <div className="head"><div><h1>{emp ? 'Plano da empresa' : 'Seu plano de motorista'}</h1>
        <p>Plano atual: <b>{planoAtual?.nome}</b>{vence ? ` · ${emTeste ? 'teste grátis ' : ''}até ${data(vence)}` : ''}</p></div></div>
      {!cobranca && <div className="okbox" style={{ marginBottom: 16 }}>Estamos em período de testes: todos os recursos estão liberados de graça. Os planos abaixo valem quando a cobrança começar, e avisaremos antes.</div>}
      {pedido && <div className="info" style={{ marginBottom: 16 }}>Recebemos seu pedido do plano <b>{planos.find((p) => p.codigo === pedido)?.nome}</b>. Vamos entrar em contato para combinar o pagamento por Pix.
        {config?.whatsapp_suporte && <> Se preferir, <a href={whatsapp(config.whatsapp_suporte, `Olá! Quero assinar o plano ${planos.find((p) => p.codigo === pedido)?.nome} da Cargas Rápidas.`)} target="_blank" rel="noreferrer">chame no WhatsApp</a>.</>}</div>}
      <Erro msg={erro} />
      <div className="grid" style={{ marginTop: 12 }}>
        {meus.map((p) => {
          const atual = p.codigo === planoAtual?.codigo
          return (
            <div key={p.codigo} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12, ...(atual ? { border: '2px solid var(--grn)' } : {}) }}>
              <div className="row sp"><h3>{p.nome}</h3>{atual && <span className="tag ok">Seu plano</span>}</div>
              <div><span className="price">{p.preco ? brlc(p.preco) : 'R$ 0'}</span> <span className="pk">/{p.periodo === 'semana' ? 'semana' : 'mês'}</span></div>
              <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--mute)', flex: 1 }}>{p.recursos.map((r) => <li key={r}>{r}</li>)}</ul>
              {p.preco > 0 && !atual && (cobranca
                ? <button className="btn" disabled={pedido === p.codigo} onClick={() => pedir(p.codigo)}>{pedido === p.codigo ? 'Pedido enviado' : p.periodo === 'semana' ? 'Comprar passe' : `Assinar ${p.nome}`}</button>
                : <button className="btn sec" disabled>Grátis no período de testes</button>)}
            </div>
          )
        })}
      </div>
      <p className="note">A assinatura é do serviço de anúncios. O frete é combinado e pago direto entre empresa e motorista, sem taxa da plataforma.</p>
    </>
  )
}
