import { useState } from 'react'
import { useAuth } from '../lib/auth'
import { DEMO } from '../lib/supabase'

export default function Login() {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try { await signIn(email, password) } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <div className="login">
      <div className="card">
        <img src="/logo.png" alt="Achara" />
        <h2>Control de stock</h2>
        <form onSubmit={submit}>
          {DEMO && <div className="notice small">Modo demo: entrá con cualquier mail.</div>}
          <label className="field">Mail
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required={!DEMO} autoFocus />
          </label>
          <label className="field">Contraseña
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required={!DEMO} />
          </label>
          {error && <div className="error">{error}</div>}
          <button className="btn primary lg" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
        </form>
      </div>
    </div>
  )
}
