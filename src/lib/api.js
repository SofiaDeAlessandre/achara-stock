import { DEMO } from './supabase'
import { demoApi } from './demoStore'
import { supabaseApi } from './supabaseApi'

export const api = DEMO ? demoApi : supabaseApi
