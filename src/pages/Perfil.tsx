import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase, msgErro } from '../lib/supabase'
import { useApp, toast } from '../lib/app'
import { CARROCERIAS, SEGMENTOS, UFS, mascaraDoc, mascaraTelefone, telefoneValido } from '../lib/format'
import { Erro } from '../components/ui'
import { rotaInicial } from './Inicio'

/** Completa o cadastro (primeiro acesso) e edita o perfil depois */
export default function Perfil({ primeiro = false }: { primeiro?: boolean }) {
  const { perfil, privados, veiculos, recarregar, session } = useApp()
  const nav = useNavigate()
  const emp = perfil?.papel === 'empresa'
  const [f, setF] = useState({
    nome: '', cidade: '', uf: '', telefone: '', documento: '', responsavel: '', segmento: '',
    cnh: '', cnh_categoria: 'E', rntrc: '', placa: '', veiculo: 'Truck', carroceria: 'Baú', capacidade_t: '',
  })
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (!perfil) return
    setF((x) => ({
      ...x,
      nome: perfil.nome || '', cidade: perfil.cidade || '', uf: perfil.uf || '', segmento: perfil.segmento || '',
      veiculo: perfil.veiculo || 'Truck', carroceria: perfil.carroceria || 'Baú',
      capacidade_t: perfil.capacidade_t ? String(perfil.capacidade_t) : '',
      telefone: privados?.telefone || '', documento: privados?.documento || '', responsavel: privados?.responsavel || '',
      cnh: privados?.cnh || '', cnh_categoria: privados?.cnh_categoria || 'E', rntrc: privados?.rntrc || '', placa: privados?.placa || '',
    }))
  }, [perfil, privados])

  if (!perfil) return null
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const cap = veiculos.find((v) => v.nome === f.veiculo)?.capacidade_t

  async function salvar(e: FormEvent) {
    e.preventDefault(); setErro(null)
    if (!telefoneValido(f.telefone)) return setErro('Informe um WhatsApp com DDD.')
    if (!f.uf) return setErro('Escolha o estado.')
    const doc = f.documento.replace(/\D/g, '')
    if (emp && doc.length !== 14) return setErro('O CNPJ precisa ter 14 números.')
    if (!emp && doc.length !== 11) return setErro('O CPF precisa ter 11 números.')
    if (!emp && f.rntrc.replace(/\D/g, '').length < 8) return setErro('Informe o RNTRC (registro na ANTT).')
    setSalvando(true)
    const p = await supabase.from('profiles').update({
      nome: f.nome.trim(), cidade: f.cidade.trim(), uf: f.uf, cadastro_completo: true,
      ...(emp ? { segmento: f.segmento || null } : { veiculo: f.veiculo, carroceria: f.carroceria, capacidade_t: Number(f.capacidade_t) || cap || null }),
    }).eq('id', perfil!.id)
    const d = p.error ? p : await supabase.from('dados_privados').update({
      telefone: f.telefone, documento: f.documento, responsavel: f.responsavel.trim(),
      ...(emp ? {} : { cnh: f.cnh.trim(), cnh_categoria: f.cnh_categoria, rntrc: f.rntrc.trim(), placa: f.placa.trim().toUpperCase() }),
    }).eq('id', perfil!.id)
    setSalvando(false)
    if (d.error) return setErro(msgErro(d.error))
    await recarregar()
    toast(primeiro ? 'Cadastro completo' : 'Dados salvos')
    if (primeiro) nav(rotaInicial(perfil!.papel))
  }

  return (
    <>
      <div className="head"><div>
        <h1>{primeiro ? 'Complete seu cadastro' : emp ? 'Dados da empresa' : 'Seu perfil'}</h1>
        <p>{primeiro ? 'Só falta isso para começar.' : session?.user.email}</p>
      </div></div>
      {perfil.status === 'pendente' && <div className="info" style={{ marginBottom: 16, maxWidth: 640 }}>Seu cadastro está em análise. Você já pode {emp ? 'preparar suas cargas' : 'ver as cargas'}, e avisamos quando for aprovado.</div>}
      {perfil.status === 'bloqueado' && <div className="err" style={{ marginBottom: 16, maxWidth: 640 }}>Sua conta está bloqueada. Fale com o suporte.</div>}
      <form className="form" onSubmit={salvar}>
        <div className="card form">
          <h3>{emp ? 'Empresa' : 'Seus dados'}</h3>
          <div><label htmlFor="no">{emp ? 'Razão social ou nome fantasia' : 'Nome completo'}</label><input id="no" required value={f.nome} onChange={set('nome')} /></div>
          <div className="two">
            <div><label htmlFor="doc">{emp ? 'CNPJ' : 'CPF'}</label><input id="doc" inputMode="numeric" required value={f.documento} onChange={(e) => setF({ ...f, documento: mascaraDoc(e.target.value, emp) })} /></div>
            <div><label htmlFor="tel">WhatsApp</label><input id="tel" inputMode="tel" required placeholder="(11) 99999-9999" value={f.telefone} onChange={(e) => setF({ ...f, telefone: mascaraTelefone(e.target.value) })} /></div>
          </div>
          {emp && <div className="two">
            <div><label htmlFor="re">Responsável pelos fretes</label><input id="re" value={f.responsavel} onChange={set('responsavel')} /></div>
            <div><label htmlFor="sg">Segmento</label><select id="sg" value={f.segmento} onChange={set('segmento')}><option value="">Escolha</option>{SEGMENTOS.map((s) => <option key={s}>{s}</option>)}</select></div>
          </div>}
          <div className="two">
            <div><label htmlFor="ci">Cidade{emp ? '' : ' base'}</label><input id="ci" required value={f.cidade} onChange={set('cidade')} /></div>
            <div><label htmlFor="uf">Estado</label><select id="uf" required value={f.uf} onChange={set('uf')}><option value="">UF</option>{UFS.map((u) => <option key={u}>{u}</option>)}</select></div>
          </div>
        </div>
        {!emp && <>
          <div className="card form">
            <h3>Documentos</h3>
            <div className="two">
              <div><label htmlFor="cnh">Número da CNH</label><input id="cnh" inputMode="numeric" required value={f.cnh} onChange={set('cnh')} /></div>
              <div><label htmlFor="cat">Categoria</label><select id="cat" value={f.cnh_categoria} onChange={set('cnh_categoria')}>{['B', 'C', 'D', 'E'].map((c) => <option key={c}>{c}</option>)}</select></div>
            </div>
            <div><label htmlFor="rn">RNTRC (ANTT)</label><input id="rn" inputMode="numeric" required value={f.rntrc} onChange={set('rntrc')} /></div>
          </div>
          <div className="card form">
            <h3>Seu veículo</h3>
            <div><label>Tipo</label><div className="opts">{veiculos.map((v) => (
              <button type="button" key={v.nome} className={`opt ${f.veiculo === v.nome ? 'on' : ''}`} onClick={() => setF({ ...f, veiculo: v.nome, capacidade_t: '' })}>
                <b>{v.nome}</b><small>até {v.capacidade_t} t</small></button>
            ))}</div></div>
            <div><label>Carroceria</label><div className="opts">{CARROCERIAS.map((c) => (
              <button type="button" key={c} className={`opt ${f.carroceria === c ? 'on' : ''}`} onClick={() => setF({ ...f, carroceria: c })}><b>{c}</b></button>
            ))}</div></div>
            <div className="two">
              <div><label htmlFor="cap">Capacidade (t)</label><input id="cap" inputMode="decimal" placeholder={cap ? String(cap) : ''} value={f.capacidade_t} onChange={set('capacidade_t')} /></div>
              <div><label htmlFor="pl">Placa</label><input id="pl" required value={f.placa} onChange={set('placa')} placeholder="ABC1D23" /></div>
            </div>
          </div>
        </>}
        <p className="pk">Seu {emp ? 'WhatsApp' : 'WhatsApp e seus documentos'} só aparecem para {emp ? 'o motorista' : 'a empresa'} quando {emp ? 'você o escolher' : 'ela escolher você'} para uma carga.</p>
        <Erro msg={erro} />
        <div className="row"><button className="btn" disabled={salvando}>{salvando ? 'Salvando…' : primeiro ? 'Concluir cadastro' : 'Salvar'}</button></div>
      </form>
    </>
  )
}
