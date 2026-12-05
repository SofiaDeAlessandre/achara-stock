import { supabase } from './supabase'

function check({ data, error }) {
  if (error) {
    if (error.code === '23505') throw new Error('Ese código ya existe, probá con otro')
    throw new Error(error.message)
  }
  return data
}

// Supabase devuelve como máximo 1000 filas por consulta: paginamos.
async function fetchAll(buildQuery) {
  const size = 1000
  let all = []
  for (let from = 0; ; from += size) {
    const rows = check(await buildQuery().range(from, from + size - 1))
    all = all.concat(rows)
    if (rows.length < size) return all
  }
}

const num = (r) => ({
  ...r,
  ...Object.fromEntries(
    ['sale_price', 'units_in', 'units_sold', 'stock', 'invested', 'avg_cost', 'revenue', 'cogs', 'profit',
     'quantity', 'unit_cost', 'unit_price']
      .filter((k) => k in r).map((k) => [k, Number(r[k])])
  ),
})

export const supabaseApi = {
  async listProducts() {
    const rows = await fetchAll(() => supabase.from('product_summary').select('*').order('name'))
    return rows.map(num)
  },
  async getProduct(code) {
    const data = check(await supabase.from('product_summary').select('*').ilike('code', code).maybeSingle())
    return data ? num(data) : null
  },
  async existingCodes() {
    const rows = await fetchAll(() => supabase.from('products').select('code'))
    return rows.map((r) => r.code)
  },
  async createProduct(data) {
    return check(await supabase.from('products').insert(data).select().single())
  },
  async updateProduct(id, patch) {
    return check(await supabase.from('products').update(patch).eq('id', id).select().single())
  },
  async deleteProduct(id) {
    check(await supabase.from('products').delete().eq('id', id))
  },
  async addEntry(product_id, quantity, unit_cost) {
    return check(await supabase.from('stock_entries').insert({ product_id, quantity, unit_cost }).select().single())
  },
  async registerSale(product_id, quantity, unit_price) {
    return check(await supabase.rpc('register_sale', {
      p_product_id: product_id, p_quantity: quantity, p_unit_price: unit_price,
    }))
  },
  async deleteEntry(id) {
    check(await supabase.from('stock_entries').delete().eq('id', id))
  },
  async deleteSale(id) {
    check(await supabase.from('sales').delete().eq('id', id))
  },
  async listMovements({ from, to, productId } = {}) {
    const q = (table) => () => {
      let query = supabase.from(table).select('*, product:products(id, code, name, type, brand, variant)')
        .order('created_at', { ascending: false })
      if (from) query = query.gte('created_at', from)
      if (to) query = query.lt('created_at', to)
      if (productId) query = query.eq('product_id', productId)
      return query
    }
    const [entries, sales] = await Promise.all([fetchAll(q('stock_entries')), fetchAll(q('sales'))])
    return { entries: entries.map(num), sales: sales.map(num) }
  },
}
