import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { DEMO } from '../lib/supabase'
import { resetDemo } from '../lib/demoStore'

const links = [
  { to: '/', label: 'Inicio', ico: '◉', end: true },
  { to: '/vender', label: 'Vender', ico: '＄' },
  { to: '/ingreso', label: 'Ingreso de stock', ico: '＋' },
  { to: '/productos', label: 'Productos', ico: '☰' },
  { to: '/reportes', label: 'Reportes', ico: '▤' },
]

export default function Layout() {
  const { session, signOut } = useAuth()
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <img src="/logo.png" alt="Achara · Regalos para el alma" />
          <small>Control de stock</small>
        </div>
        <nav className="nav">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end}>
              <span className="ico">{l.ico}</span>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="spacer" />
        <div className="who">{session.user.email}</div>
        <button className="link" onClick={signOut}>Cerrar sesión</button>
      </aside>
      <main className="main">
        {DEMO && (
          <div className="demo-banner">
            <span><b>Modo demo:</b> los datos son de ejemplo y se guardan solo en este navegador. Conectá Supabase para usarla de verdad.</span>
            <button className="link" onClick={() => { resetDemo(); location.reload() }}>Reiniciar datos de ejemplo</button>
          </div>
        )}
        <Outlet />
      </main>
    </div>
  )
}
