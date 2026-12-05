// Calcula el mismo resumen que la vista product_summary de Supabase (usado en modo demo).
export function summarize(product, entries, sales) {
  const e = entries.filter((x) => x.product_id === product.id)
  const s = sales.filter((x) => x.product_id === product.id)
  const units_in = e.reduce((a, x) => a + x.quantity, 0)
  const invested = e.reduce((a, x) => a + x.quantity * x.unit_cost, 0)
  const units_sold = s.reduce((a, x) => a + x.quantity, 0)
  const revenue = s.reduce((a, x) => a + x.quantity * x.unit_price, 0)
  const cogs = s.reduce((a, x) => a + x.quantity * x.unit_cost, 0)
  return {
    ...product,
    units_in,
    units_sold,
    stock: units_in - units_sold,
    invested,
    avg_cost: units_in ? Math.round((invested / units_in) * 100) / 100 : 0,
    revenue,
    cogs,
    profit: revenue - cogs,
  }
}
