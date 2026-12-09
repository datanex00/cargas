import { useCallback, useEffect, useState } from 'react'
import { useApp, toast } from '../../lib/app'
import { rpc, msgErro } from '../../lib/supabase'
import { data, whatsapp } from '../../lib/format'
import { Carregando, Erro, Tag } from '../../components/ui'

interface U {
  id: string; papel: string; status: string; nome: string; cidade: string; uf: string; veiculo: string | null; carroceria: string | null
  segmento: string | null; telefone: string; documento: string; rntrc: string; cnh: string; placa: string; email: string
  plano: string; valido_ate: string | null; origem_plano: string | null; pedido: string | null; created_at: string
}
const ST: Record<string, [string, string]> = { ativo: ['Ativo', 'ok'], pendente: ['Pendente', 'wait'], bloqueado: ['Bloqueado', 'no'] }

export default function Cadastros() {
  const { planos } = useApp()
  const [papel, setPapel] = useState<'motorista' | 'empresa'>('motorista')
  const [l, setL] = useState<U[] | null>(null)
  const [q, setQ] = useState('')
  const [aberto, setAberto] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [plano, setPlano] = useState<{ plano: string; dias: string }>({ plano: '', dias: '30' })

  const carregar = useCallback(() => {
    setL(null)
    rpc<U[]>('admin_usuarios', { p_papel: papel }).then(setL).catch((e) => setErro(msgErro(e)))
  }, [papel])
  useEffect(carregar, [carregar])

  async function status(u: U, s: string) {
    try { await rpc('admin_status_usuario', { p_usuario: u.id, p_status: s }); toast(s === 'ativo' ? 'Cadastro aprovado' : s === 'bloqueado' ? 'Usuário bloqueado' : 'Atualizado'); carregar() }
    catch (e) { setErro(msgErro(e)) }
  }
  async function definirPlano(u: U) {
    try { await rpc('admin_definir_plano', { p_usuario: u.id, p_plano: plano.plano, p_dias: Number(plano.dias) || 0 }); toast('Plano atualizado'); carregar() }
    catch (e) { setErro(msgErro(e)) }
  }

  const nomePlano = (c: string | null) => planos.find((p) => p.codigo === c)?.nome || c || ''
  const lista = (l || []).filter((u) => !q || `${u.nome} ${u.email} ${u.cidade} ${u.documento}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <div className="head"><div><h1>Cadastros</h1><p>Aprove, bloqueie e ative planos.</p></div></div>
      <div className="chips">
        <button className={`chip ${papel === 'motorista' ? 'on' : ''}`} onClick={() => setPapel('motorista')}>Motoristas</button>
        <button className={`chip ${papel === 'empresa' ? 'on' : ''}`} onClick={() => setPapel('empresa')}>Empresas</button>
        <input type="search" placeholder="Buscar nome, e-mail, cidade, documento" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 320 }} />
      </div>
      <Erro msg={erro} />
      {!l ? <Carregando /> : lista.length === 0 ? <div className="card empty">Nenhum cadastro.</div> : (
        <div className="card list">{lista.map((u) => (
          <div key={u.id} style={{ borderTop: '1px solid var(--line)', padding: '12px 0' }}>
            <div className="row sp">
              <div style={{ cursor: 'pointer', flex: 1 }} onClick={() => { setAberto(aberto === u.id ? null : u.id); setPlano({ plano: u.pedido || u.plano, dias: '30' }) }}>
                <b>{u.nome || '(sem nome)'}</b> <Tag t={ST[u.status]} /> {u.pedido && <span className="tag wait">Pediu {nomePlano(u.pedido)}</span>}
                <div className="pk">{u.papel === 'motorista' ? `${u.veiculo || '—'} · ${u.carroceria || '—'}` : u.segmento || '—'} · {u.cidade}{u.uf ? `, ${u.uf}` : ''} · plano {nomePlano(u.plano)}{u.valido_ate ? ` até ${data(u.valido_ate)}` : ''} · desde {data(u.created_at)}</div>
              </div>
              <div className="row">
                {u.status !== 'ativo' && <button className="btn grn sm" onClick={() => status(u, 'ativo')}>Aprovar</button>}
                {u.status !== 'bloqueado' && <button className="btn red sm" onClick={() => status(u, 'bloqueado')}>Bloquear</button>}
                <button className="btn sec sm" onClick={() => { setAberto(aberto === u.id ? null : u.id); setPlano({ plano: u.pedido || u.plano, dias: '30' }) }}>{aberto === u.id ? 'Fechar' : 'Detalhes'}</button>
              </div>
            </div>
            {aberto === u.id && (
              <div style={{ display: 'grid', gap: 12, marginTop: 12 }}>
                <div className="kv">
                  <div><span>E-mail</span><b>{u.email}</b></div>
                  <div><span>WhatsApp</span><b>{u.telefone ? <a href={whatsapp(u.telefone)} target="_blank" rel="noreferrer">{u.telefone}</a> : '—'}</b></div>
                  <div><span>{u.papel === 'empresa' ? 'CNPJ' : 'CPF'}</span><b>{u.documento || '—'}</b></div>
                  {u.papel === 'motorista' && <><div><span>CNH</span><b>{u.cnh || '—'}</b></div><div><span>RNTRC</span><b>{u.rntrc || '—'}</b></div><div><span>Placa</span><b>{u.placa || '—'}</b></div></>}
                </div>
                <div className="row" style={{ alignItems: 'end' }}>
                  <div><label htmlFor={`p${u.id}`}>Plano</label><select id={`p${u.id}`} value={plano.plano} onChange={(e) => setPlano({ ...plano, plano: e.target.value })}>
                    {planos.filter((p) => p.papel === u.papel).map((p) => <option key={p.codigo} value={p.codigo}>{p.nome}</option>)}</select></div>
                  <div><label htmlFor={`d${u.id}`}>Dias (0 = sem vencimento)</label><input id={`d${u.id}`} inputMode="numeric" style={{ width: 120 }} value={plano.dias} onChange={(e) => setPlano({ ...plano, dias: e.target.value.replace(/\D/g, '') })} /></div>
                  <button className="btn sm" onClick={() => definirPlano(u)}>Ativar plano</button>
                </div>
                <p className="pk">Enquanto o pagamento online não está ligado, ative o plano aqui depois de receber o Pix.</p>
              </div>
            )}
          </div>
        ))}</div>
      )}
    </>
  )
}
