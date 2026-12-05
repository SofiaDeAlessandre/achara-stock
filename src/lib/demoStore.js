import { summarize } from './summary'
import { baseCode, uniqueCode, fullName } from './codes'

const KEY = 'achara-demo-v1'
const uid = () => crypto.randomUUID()
const daysAgo = (d) => new Date(Date.now() - d * 86400000).toISOString()

function seed() {
  const items = [
    ['Sahumerios', 'Aromanza', 'Frutos Rojos', 5400, 7900, 50, 12],
    ['Sahumerios', 'Aromanza', 'Vainilla', 5400, 7900, 40, 9],
    ['Sahumerios', 'Aromanza Elixir', 'Lavanda', 6100, 8900, 30, 6],
    ['Sahumerios', 'Aromanza Elixir', 'Flowers', 6100, 8900, 30, 4],
    ['Sahumerios', 'Sagrada Madre', 'Palo Santo', 4800, 7200, 40, 15],
    ['Sahumerios', 'Sagrada Madre', 'Citronella', 4800, 7200, 25, 3],
    ['Conos', 'Yagra', '', 3900, 6500, 20, 5],
    ['Loción áurica', '', '', 8500, 13500, 10, 2],
    ['Jabón', '', 'Limpia 7 Chakras', 4200, 6900, 15, 6],
    ['Lámpara de sal', 'Himalaya', 'Chica', 9500, 16000, 6, 1],
    ['Lámpara de sal', 'Himalaya', 'Mediana', 14000, 23000, 5, 2],
    ['Lámpara de sal', 'Himalaya', 'Grande', 21000, 34000, 3, 0],
    ['Buda', '', 'Ciego Sordo Mudo 20x15', 18000, 29000, 4, 1],
    ['Atrapasoles', '', 'Mariposa', 7500, 12500, 8, 3],
    ['Atrapasoles', '', 'Elefante', 7500, 12500, 8, 1],
    ['Cartas', 'Tarot', '', 15000, 24000, 6, 2],
    ['Estatua', 'Ganesha', '', 22000, 36000, 3, 1],
  ]
  const products = [], entries = [], sales = []
  items.forEach(([type, brand, variant, cost, price, qty, sold], i) => {
    const code = uniqueCode(baseCode({ type, brand, variant }), products.map((p) => p.code))
    const p = { id: uid(), code, type, brand, variant, name: fullName({ type, brand, variant }),
      sale_price: price, min_stock: 3, created_at: daysAgo(40) }
    products.push(p)
    entries.push({ id: uid(), product_id: p.id, quantity: qty, unit_cost: cost, created_at: daysAgo(30 - i) })
    for (let k = 0; k < sold; k++) {
      sales.push({ id: uid(), product_id: p.id, quantity: 1, unit_price: price, unit_cost: cost,
        created_at: daysAgo(((k * 7 + i * 3) % 25) + 0.2) })
    }
  })
  return { products, entries, sales }
}

function load() {
  const raw = localStorage.getItem(KEY)
  if (raw) return JSON.parse(raw)
  const db = seed()
  save(db)
  return db
}
function save(db) { localStorage.setItem(KEY, JSON.stringify(db)) }

export function resetDemo() { localStorage.removeItem(KEY) }

const withProduct = (db, rows) =>
  rows.map((r) => ({ ...r, product: db.products.find((p) => p.id === r.product_id) }))

export const demoApi = {
  async listProducts() {
    const db = load()
    return db.products.map((p) => summarize(p, db.entries, db.sales))
  },
  async getProduct(code) {
    const db = load()
    const p = db.products.find((x) => x.code.toUpperCase() === code.toUpperCase())
    return p ? summarize(p, db.entries, db.sales) : null
  },
  async existingCodes() {
    return load().products.map((p) => p.code)
  },
  async createProduct(data) {
    const db = load()
    if (db.products.some((p) => p.code.toUpperCase() === data.code.toUpperCase()))
      throw new Error(`El código ${data.code} ya existe`)
    const p = { id: uid(), created_at: new Date().toISOString(), min_stock: 0, ...data }
    db.products.push(p)
    save(db)
    return p
  },
  async updateProduct(id, patch) {
    const db = load()
    const p = db.products.find((x) => x.id === id)
    if (patch.code && db.products.some((x) => x.id !== id && x.code.toUpperCase() === patch.code.toUpperCase()))
      throw new Error(`El código ${patch.code} ya existe`)
    Object.assign(p, patch)
    save(db)
    return p
  },
  async deleteProduct(id) {
    const db = load()
    db.products = db.products.filter((p) => p.id !== id)
    db.entries = db.entries.filter((e) => e.product_id !== id)
    db.sales = db.sales.filter((s) => s.product_id !== id)
    save(db)
  },
  async addEntry(product_id, quantity, unit_cost) {
    const db = load()
    const e = { id: uid(), product_id, quantity, unit_cost, created_at: new Date().toISOString() }
    db.entries.push(e)
    save(db)
    return e
  },
  async registerSale(product_id, quantity, unit_price) {
    const db = load()
    const p = db.products.find((x) => x.id === product_id)
    const s = summarize(p, db.entries, db.sales)
    if (s.stock < quantity) throw new Error(`Stock insuficiente: quedan ${s.stock} unidades`)
    const sale = { id: uid(), product_id, quantity, unit_price, unit_cost: s.avg_cost, created_at: new Date().toISOString() }
    db.sales.push(sale)
    save(db)
    return sale
  },
  async deleteEntry(id) {
    const db = load()
    db.entries = db.entries.filter((e) => e.id !== id)
    save(db)
  },
  async deleteSale(id) {
    const db = load()
    db.sales = db.sales.filter((s) => s.id !== id)
    save(db)
  },
  async listMovements({ from, to, productId } = {}) {
    const db = load()
    const inRange = (r) =>
      (!from || r.created_at >= from) && (!to || r.created_at < to) && (!productId || r.product_id === productId)
    const byDate = (a, b) => b.created_at.localeCompare(a.created_at)
    return {
      entries: withProduct(db, db.entries.filter(inRange)).sort(byDate),
      sales: withProduct(db, db.sales.filter(inRange)).sort(byDate),
    }
  },
}
