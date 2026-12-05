import { createContext, useContext, useEffect, useState } from 'react'
import { supabase, DEMO } from './supabase'

const AuthCtx = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined) // undefined = cargando

  useEffect(() => {
    if (DEMO) {
      setSession(sessionStorage.getItem('achara-demo-login') ? { user: { email: 'demo@achara' } } : null)
      return
    }
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  async function signIn(email, password) {
    if (DEMO) {
      sessionStorage.setItem('achara-demo-login', '1')
      setSession({ user: { email: email || 'demo@achara' } })
      return
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Mail o contraseña incorrectos' : error.message)
  }

  async function signOut() {
    if (DEMO) {
      sessionStorage.removeItem('achara-demo-login')
      setSession(null)
      return
    }
    await supabase.auth.signOut()
  }

  return <AuthCtx.Provider value={{ session, signIn, signOut }}>{children}</AuthCtx.Provider>
}

export const useAuth = () => useContext(AuthCtx)
