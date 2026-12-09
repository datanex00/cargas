import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { supabase, msgErro } from '../lib/supabase'
import { useApp, toast } from '../lib/app'
import { Erro } from '../components/ui'
import { rotaInicial } from './Inicio'

export function Entrar() {
  const { perfil } = useApp()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  if (perfil) return <Navigate to={rotaInicial(perfil.papel)} replace />
  async function enviar(e: FormEvent) {
    e.preventDefault(); setErro(null); setEnviando(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha })
    setEnviando(false)
    if (error) setErro(msgErro(error))
  }
  return (
    <div className="auth">
      <div className="head"><div><h1>Entrar</h1><p>Use o e-mail e a senha do seu cadastro.</p></div></div>
      <form className="form card" onSubmit={enviar}>
        <div><label htmlFor="em">E-mail</label><input id="em" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><label htmlFor="se">Senha</label><input id="se" type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} /></div>
        <Erro msg={erro} />
        <button className="btn" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
        <p className="pk"><Link to="/recuperar-senha">Esqueci minha senha</Link></p>
      </form>
      <p className="note">Ainda não tem conta? <Link to="/cadastro/motorista">Sou motorista</Link> · <Link to="/cadastro/empresa">Sou empresa</Link></p>
    </div>
  )
}

export function Cadastro() {
  const { papel = 'motorista' } = useParams()
  const { perfil, config } = useApp()
  const nav = useNavigate()
  const emp = papel === 'empresa'
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [aceite, setAceite] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  if (perfil) return <Navigate to="/" replace />
  if (papel !== 'motorista' && papel !== 'empresa') return <Navigate to="/" replace />

  async function enviar(e: FormEvent) {
    e.preventDefault(); setErro(null)
    if (senha.length < 6) return setErro('A senha precisa ter pelo menos 6 caracteres.')
    if (!aceite) return setErro('Para continuar, aceite os termos de uso.')
    setEnviando(true)
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(), password: senha,
      options: { data: { papel, nome: nome.trim() }, emailRedirectTo: window.location.origin + '/completar' },
    })
    setEnviando(false)
    if (error) return setErro(msgErro(error))
    if (data.session) { toast('Conta criada'); nav('/completar') } else setConfirmar(true)
  }

  if (confirmar) return (
    <div className="auth"><div className="card form">
      <h2>Confirme seu e-mail</h2>
      <p>Enviamos um link para <b>{email}</b>. Abra o link para ativar a conta e depois complete o cadastro.</p>
      <p className="pk">Não chegou? Olhe a caixa de spam.</p>
      <Link className="btn sec" to="/entrar">Ir para o login</Link>
    </div></div>
  )

  const trial = emp ? config?.trial_empresa_dias : config?.trial_motorista_dias
  return (
    <div className="auth">
      <div className="head"><div>
        <h1>{emp ? 'Cadastro de empresa' : 'Cadastro de motorista'}</h1>
        <p>{emp ? 'Publique cargas e escolha quem leva.' : 'Encontre cargas para o seu veículo.'}{trial ? ` Você ganha ${trial} dias do plano Pro grátis.` : ''}</p>
      </div></div>
      <form className="form card" onSubmit={enviar}>
        <div><label htmlFor="no">{emp ? 'Nome da empresa' : 'Nome completo'}</label><input id="no" required autoComplete={emp ? 'organization' : 'name'} value={nome} onChange={(e) => setNome(e.target.value)} /></div>
        <div><label htmlFor="em">E-mail</label><input id="em" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><label htmlFor="se">Senha (mínimo 6 caracteres)</label><input id="se" type="password" required minLength={6} autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} /></div>
        <label className="check"><input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />Li e aceito os <Link to="/termos" target="_blank">termos de uso</Link></label>
        <Erro msg={erro} />
        <button className="btn" disabled={enviando}>{enviando ? 'Criando conta…' : 'Criar conta'}</button>
      </form>
      <p className="note">Já tem conta? <Link to="/entrar">Entrar</Link> · {emp ? <Link to="/cadastro/motorista">Sou motorista</Link> : <Link to="/cadastro/empresa">Sou empresa</Link>}</p>
    </div>
  )
}

export function RecuperarSenha() {
  const [email, setEmail] = useState('')
  const [ok, setOk] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  async function enviar(e: FormEvent) {
    e.preventDefault(); setErro(null)
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + '/nova-senha' })
    if (error) setErro(msgErro(error)); else setOk(true)
  }
  return (
    <div className="auth">
      <div className="head"><div><h1>Recuperar senha</h1><p>Enviamos um link para você criar uma nova senha.</p></div></div>
      {ok ? <div className="okbox">Pronto. Confira seu e-mail.</div> : (
        <form className="form card" onSubmit={enviar}>
          <div><label htmlFor="em">E-mail</label><input id="em" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <Erro msg={erro} />
          <button className="btn">Enviar link</button>
        </form>
      )}
    </div>
  )
}

export function NovaSenha() {
  const nav = useNavigate()
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  async function enviar(e: FormEvent) {
    e.preventDefault(); setErro(null)
    const { error } = await supabase.auth.updateUser({ password: senha })
    if (error) return setErro(msgErro(error))
    toast('Senha alterada'); nav('/')
  }
  return (
    <div className="auth">
      <div className="head"><div><h1>Nova senha</h1></div></div>
      <form className="form card" onSubmit={enviar}>
        <div><label htmlFor="se">Nova senha</label><input id="se" type="password" minLength={6} required autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} /></div>
        <Erro msg={erro} />
        <button className="btn">Salvar</button>
      </form>
    </div>
  )
}

export function Termos() {
  return (
    <div className="auth" style={{ maxWidth: 720 }}>
      <h1 style={{ marginBottom: 14 }}>Termos de uso</h1>
      <div className="card form" style={{ maxWidth: 'none' }}>
        <p><b>Versão de testes.</b> Este texto é provisório e será revisado por um advogado antes do lançamento.</p>
        <p>A Cargas Rápidas é uma plataforma de anúncios que aproxima empresas com cargas e motoristas autônomos com veículo próprio. A plataforma não transporta cargas, não contrata fretes e não recebe nem repassa o valor do frete.</p>
        <p>O frete, o pagamento, a documentação (CT-e, MDF-e, CIOT quando aplicável), o seguro e as condições da viagem são combinados diretamente entre a empresa e o motorista, que respondem por eles.</p>
        <p>As cargas publicadas devem respeitar o piso mínimo de frete da ANTT. A plataforma bloqueia anúncios abaixo do piso estimado, mas a empresa é responsável por conferir o valor correto na tabela oficial.</p>
        <p>Os dados de contato só são mostrados para a outra parte quando a empresa escolhe o motorista para uma carga. Os dados de cadastro são usados apenas para operar a plataforma, conforme a LGPD.</p>
        <p>Planos pagos, quando existirem, são assinaturas do serviço de anúncios e não têm relação com o valor de nenhum frete.</p>
        <p>Contas com informações falsas, cargas irregulares ou uso indevido podem ser bloqueadas.</p>
      </div>
    </div>
  )
}
