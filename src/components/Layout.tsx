import { NavLink, Outlet, Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useApp } from '../lib/app'
import { I, Logo } from './ui'

const NAV: Record<string, [string, string, ReactNode][]> = {
  admin: [['/admin', 'Visão geral', I.chart], ['/admin/anuncios', 'Anúncios', I.box], ['/admin/cadastros', 'Cadastros', I.users], ['/admin/planos', 'Planos', I.pct], ['/admin/piso', 'Piso ANTT', I.scale]],
  motorista: [['/cargas', 'Cargas', I.box], ['/meus-fretes', 'Meus fretes', I.star], ['/plano', 'Plano', I.pct], ['/perfil', 'Perfil', I.user]],
  empresa: [['/painel', 'Minhas cargas', I.grid], ['/publicar', 'Publicar', I.plus], ['/plano', 'Plano', I.pct], ['/perfil', 'Empresa', I.user]],
}

export default function Layout() {
  const { perfil, sair } = useApp()
  const itens = perfil ? NAV[perfil.papel] : []
  const nav = () => itens.map(([to, label, icon]) => (
    <NavLink key={to} to={to} end={to === '/admin'} className={({ isActive }) => (isActive ? 'on' : '')}>{icon}<span>{label}</span></NavLink>
  ))
  return (
    <div className="app" style={!perfil ? { gridTemplateColumns: 'minmax(0,1fr)' } : undefined}>
      {perfil && (
        <aside className="side">
          <Link className="brand" to="/"><Logo />Cargas Rápidas</Link>
          <nav className="nav">{nav()}</nav>
          <div className="who">
            <b>{perfil.nome || 'Sem nome'}</b>
            {perfil.papel === 'motorista' ? 'Motorista' : perfil.papel === 'empresa' ? 'Empresa' : 'Administrador'}
            <button className="swap" onClick={sair}>Sair</button>
          </div>
        </aside>
      )}
      <div>
        <header className="top" style={!perfil ? { display: 'flex' } : undefined}>
          <Link className="brand" to="/"><Logo />Cargas Rápidas</Link>
          {perfil ? <button className="swap" onClick={sair}>Sair</button> : <Link className="swap" to="/entrar">Entrar</Link>}
        </header>
        <main style={!perfil ? { margin: '0 auto' } : undefined}><Outlet /></main>
      </div>
      {perfil && <nav className="tabs">{nav()}</nav>}
    </div>
  )
}
