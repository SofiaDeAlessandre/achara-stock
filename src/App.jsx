import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './lib/auth'
import Layout from './components/Layout'
import Login from './pages/Login'
import Inicio from './pages/Inicio'
import Vender from './pages/Vender'
import Ingreso from './pages/Ingreso'
import Productos from './pages/Productos'
import ProductoDetalle from './pages/ProductoDetalle'
import Reportes from './pages/Reportes'

export default function App() {
  const { session } = useAuth()
  if (session === undefined) return <div className="empty">Cargando…</div>
  if (!session) {
    return (
      <Routes>
        <Route path="*" element={<Login />} />
      </Routes>
    )
  }
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="vender" element={<Vender />} />
        <Route path="ingreso" element={<Ingreso />} />
        <Route path="productos" element={<Productos />} />
        <Route path="productos/:codigo" element={<ProductoDetalle />} />
        <Route path="reportes" element={<Reportes />} />
        <Route path="login" element={<Navigate to="/" replace />} />
        <Route path="*" element={<div className="empty">Página no encontrada</div>} />
      </Route>
    </Routes>
  )
}
