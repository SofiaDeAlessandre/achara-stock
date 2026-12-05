import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

// Sin variables de entorno la app corre en "modo demo" con datos en el navegador.
export const DEMO = !url || !key
export const supabase = DEMO ? null : createClient(url, key)
