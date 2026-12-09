import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import './styles.css'
import { AppProvider, useApp } from './lib/app'
import { configurado } from './lib/supabase'
import Layout from './components/Layout'
import { Carregando } from './components/ui'
import Inicio from './pages/Inicio'
import { Cadastro, Entrar, NovaSenha, RecuperarSenha, Termos } from './pages/Auth'
import Perfil from './pages/Perfil'
import Plano from './pages/Plano'
import Cargas from './pages/motorista/Cargas'
import CargaDetalhe from './pages/motorista/CargaDetalhe'
import MeusFretes from './pages/motorista/MeusFretes'
import Painel from './pages/empresa/Painel'
import Publicar from './pages/empresa/Publicar'
import CargaEmpresa from './pages/empresa/CargaEmpresa'
import Visao from './pages/admin/Visao'
import Anuncios from './pages/admin/Anuncios'
import Cadastros from './pages/admin/Cadastros'
import Planos from './pages/admin/Planos'
import Piso from './pages/admin/Piso'

/** Exige login, papel certo e cadastro completo */
function Exige({ papel, children, semCadastro }: { papel?: string[]; children: ReactNode; semCadastro?: boolean }) {
  const { carregando, session, perfil } = useApp()
  const loc = useLocation()
  if (carregando) return <Carregando />
  if (!session) return <Navigate to="/entrar" replace state={{ de: loc.pathname }} />
  if (!perfil) return <div className="loading">Não encontramos seu cadastro. Saia e entre de novo.</div>
  if (papel && !papel.includes(perfil.papel)) return <Navigate to="/" replace />
  if (!semCadastro && perfil.papel !== 'admin' && !perfil.cadastro_completo) return <Navigate to="/completar" replace />
  return <>{children}</>
}

function Rotas() {
  const { carregando } = useApp()
  if (carregando) return <Carregando />
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="entrar" element={<Entrar />} />
        <Route path="cadastro/:papel" element={<Cadastro />} />
        <Route path="recuperar-senha" element={<RecuperarSenha />} />
        <Route path="nova-senha" element={<NovaSenha />} />
        <Route path="termos" element={<Termos />} />
        <Route path="completar" element={<Exige semCadastro papel={['motorista', 'empresa']}><Perfil primeiro /></Exige>} />
        <Route path="perfil" element={<Exige papel={['motorista', 'empresa']}><Perfil /></Exige>} />
        <Route path="plano" element={<Exige papel={['motorista', 'empresa']}><Plano /></Exige>} />
        <Route path="cargas" element={<Exige papel={['motorista']}><Cargas /></Exige>} />
        <Route path="cargas/:id" element={<Exige papel={['motorista']}><CargaDetalhe /></Exige>} />
        <Route path="meus-fretes" element={<Exige papel={['motorista']}><MeusFretes /></Exige>} />
        <Route path="painel" element={<Exige papel={['empresa']}><Painel /></Exige>} />
        <Route path="painel/:id" element={<Exige papel={['empresa']}><CargaEmpresa /></Exige>} />
        <Route path="publicar" element={<Exige papel={['empresa']}><Publicar /></Exige>} />
        <Route path="admin" element={<Exige papel={['admin']}><Visao /></Exige>} />
        <Route path="admin/anuncios" element={<Exige papel={['admin']}><Anuncios /></Exige>} />
        <Route path="admin/cadastros" element={<Exige papel={['admin']}><Cadastros /></Exige>} />
        <Route path="admin/planos" element={<Exige papel={['admin']}><Planos /></Exige>} />
        <Route path="admin/piso" element={<Exige papel={['admin']}><Piso /></Exige>} />
        <Route path="*" element={<div className="card empty"><h3>Página não encontrada</h3></div>} />
      </Route>
    </Routes>
  )
}

const root = createRoot(document.getElementById('root')!)
root.render(
  <StrictMode>
    {configurado ? (
      <AppProvider><BrowserRouter><Rotas /></BrowserRouter></AppProvider>
    ) : (
      <main style={{ margin: '40px auto', maxWidth: 640 }}>
        <h1>Cargas Rápidas</h1>
        <p style={{ marginTop: 12 }}>Faltam as variáveis <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code>. Veja o README.</p>
      </main>
    )}
  </StrictMode>,
)
