import { Link, Navigate } from 'react-router-dom'
import { useApp } from '../lib/app'
import { CENA } from '../components/cena'

export function rotaInicial(papel: string) {
  return papel === 'admin' ? '/admin' : papel === 'empresa' ? '/painel' : '/cargas'
}

export default function Inicio() {
  const { perfil, config } = useApp()
  if (perfil) return <Navigate to={perfil.cadastro_completo || perfil.papel === 'admin' ? rotaInicial(perfil.papel) : '/completar'} replace />
  const teste = config?.fase !== 'cobranca'
  return (
    <>
      <section className="hero">
        <div className="tx">
          <h1>Cargas de empresas, direto para quem tem caminhão</h1>
          <p>Empresas publicam fretes em minutos. Motoristas autônomos encontram cargas compatíveis com o próprio veículo e combinam tudo direto com a empresa.</p>
          <div className="row">
            <Link className="btn" to="/cadastro/motorista">Sou motorista</Link>
            <Link className="btn sec" style={{ color: '#fff', borderColor: '#55595f' }} to="/cadastro/empresa">Sou empresa</Link>
          </div>
        </div>
        <div className="scene" dangerouslySetInnerHTML={{ __html: CENA }} />
      </section>
      <div className="roles">
        <div className="card role">
          <h3>Para motoristas</h3>
          <ul><li>Cadastro com CNH, veículo e RNTRC</li><li>Filtros por rota, veículo e carroceria</li><li>Valor e R$/km na hora, pago direto pela empresa</li><li>Acompanhe o retorno de cada candidatura</li></ul>
          <div className="row"><Link className="btn sm" to="/cadastro/motorista">Criar conta de motorista</Link></div>
        </div>
        <div className="card role">
          <h3>Para empresas</h3>
          <ul><li>Publique cargas com rota, peso e prazo</li><li>Veja os motoristas interessados</li><li>Escolha quem leva e fale direto pelo WhatsApp</li><li>Frete sempre acima do piso mínimo da ANTT</li></ul>
          <div className="row"><Link className="btn sm" to="/cadastro/empresa">Criar conta de empresa</Link></div>
        </div>
      </div>
      <p className="note">Já tem conta? <Link to="/entrar">Entrar</Link>.{teste && ' Estamos em período de testes: tudo grátis.'}</p>
      <p className="note">A Cargas Rápidas é uma plataforma de anúncios. O frete é combinado e pago direto entre a empresa e o motorista.</p>
    </>
  )
}
