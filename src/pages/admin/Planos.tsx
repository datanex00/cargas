import { useEffect, useState } from 'react'
import { useApp, toast } from '../../lib/app'
import { rpc, msgErro } from '../../lib/supabase'
import { mascaraTelefone } from '../../lib/format'
import type { Plano } from '../../lib/types'
import { Erro } from '../../components/ui'

export default function Planos() {
  const { config, planos, recarregarRef } = useApp()
  const [cfg, setCfg] = useState({ fase: 'validacao', aprovacao: true, tm: '30', te: '90', whats: '' })
  const [ed, setEd] = useState<Record<string, { preco: string; limite: string; destaques: string; recursos: string; ativo: boolean }>>({})
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (config) setCfg({ fase: config.fase, aprovacao: config.aprovacao_automatica, tm: String(config.trial_motorista_dias), te: String(config.trial_empresa_dias), whats: config.whatsapp_suporte || '' })
  }, [config])
  useEffect(() => {
    setEd(Object.fromEntries(planos.map((p) => [p.codigo, { preco: String(p.preco).replace('.', ','), limite: p.limite_cargas_mes == null ? '' : String(p.limite_cargas_mes), destaques: String(p.destaques_mes), recursos: p.recursos.join('\n'), ativo: p.ativo }])))
  }, [planos])

  async function salvarCfg(fase = cfg.fase) {
    setErro(null)
    if (fase !== config?.fase && !window.confirm(fase === 'cobranca' ? 'Ativar a cobrança? Motoristas grátis deixam de se candidatar e empresas grátis passam a ter limite de cargas.' : 'Voltar para a fase de validação? Tudo fica grátis.')) return
    try {
      await rpc('admin_atualizar_config', { p_fase: fase, p_aprovacao: cfg.aprovacao, p_trial_m: Number(cfg.tm) || 0, p_trial_e: Number(cfg.te) || 0, p_whats: cfg.whats })
      await recarregarRef(); toast('Configurações salvas')
    } catch (e) { setErro(msgErro(e)) }
  }
  async function salvarPlano(p: Plano) {
    const e = ed[p.codigo]; setErro(null)
    try {
      await rpc('admin_atualizar_plano', {
        p_codigo: p.codigo, p_preco: Number(e.preco.replace(',', '.')) || 0, p_limite: e.limite === '' ? null : Number(e.limite),
        p_destaques: Number(e.destaques) || 0, p_recursos: e.recursos.split('\n').map((s) => s.trim()).filter(Boolean), p_ativo: e.ativo,
      })
      await recarregarRef(); toast(`Plano ${p.nome} salvo`)
    } catch (er) { setErro(msgErro(er)) }
  }

  const bloco = (papel: 'motorista' | 'empresa') => (
    <>
      <h3 style={{ margin: '22px 0 10px' }}>Planos de {papel}</h3>
      <div className="grid">{planos.filter((p) => p.papel === papel).map((p) => {
        const e = ed[p.codigo]; if (!e) return null
        const up = (k: string, v: string | boolean) => setEd({ ...ed, [p.codigo]: { ...e, [k]: v } })
        return (
          <div key={p.codigo} className="card form">
            <div className="row sp"><h3>{p.nome}</h3><span className="pk">por {p.periodo === 'semana' ? 'semana' : 'mês'}</span></div>
            <div className="two">
              <div><label>Preço (R$)</label><input inputMode="decimal" value={e.preco} onChange={(x) => up('preco', x.target.value)} /></div>
              {papel === 'empresa' && <div><label>Destaques/mês</label><input inputMode="numeric" value={e.destaques} onChange={(x) => up('destaques', x.target.value)} /></div>}
            </div>
            {papel === 'empresa' && <div><label>Limite de cargas/mês (vazio = ilimitado)</label><input inputMode="numeric" value={e.limite} onChange={(x) => up('limite', x.target.value)} /></div>}
            <div><label>Recursos (um por linha)</label><textarea value={e.recursos} onChange={(x) => up('recursos', x.target.value)} /></div>
            <label className="check"><input type="checkbox" checked={e.ativo} onChange={(x) => up('ativo', x.target.checked)} />Plano disponível</label>
            <button className="btn sm" onClick={() => salvarPlano(p)}>Salvar plano</button>
          </div>
        )
      })}</div>
    </>
  )

  return (
    <>
      <div className="head"><div><h1>Planos e configurações</h1><p>Fase da plataforma, preços e período de teste.</p></div></div>
      <Erro msg={erro} />
      <div className="card form" style={{ maxWidth: 'none' }}>
        <h3>Fase da plataforma</h3>
        <div className="opts" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }}>
          <button className={`opt ${cfg.fase === 'validacao' ? 'on' : ''}`} onClick={() => salvarCfg('validacao')}><b>Validação</b><small>Tudo grátis para todos. Os limites dos planos não valem.</small></button>
          <button className={`opt ${cfg.fase === 'cobranca' ? 'on' : ''}`} onClick={() => salvarCfg('cobranca')}><b>Cobrança</b><small>Valem os limites: motorista grátis só aceita convites, empresa grátis publica até o limite.</small></button>
        </div>
        <label className="check"><input type="checkbox" checked={cfg.aprovacao} onChange={(e) => setCfg({ ...cfg, aprovacao: e.target.checked })} />Aprovar cadastros novos automaticamente</label>
        <div className="three">
          <div><label>Teste grátis do Pro, motoristas (dias)</label><input inputMode="numeric" value={cfg.tm} onChange={(e) => setCfg({ ...cfg, tm: e.target.value.replace(/\D/g, '') })} /></div>
          <div><label>Teste grátis do Pro, empresas (dias)</label><input inputMode="numeric" value={cfg.te} onChange={(e) => setCfg({ ...cfg, te: e.target.value.replace(/\D/g, '') })} /></div>
          <div><label>WhatsApp do suporte</label><input inputMode="tel" value={cfg.whats} onChange={(e) => setCfg({ ...cfg, whats: mascaraTelefone(e.target.value) })} /></div>
        </div>
        <div><button className="btn sm" onClick={() => salvarCfg()}>Salvar configurações</button></div>
      </div>
      {bloco('motorista')}
      {bloco('empresa')}
    </>
  )
}
