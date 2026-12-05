import { Link, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { fmtMoney, fmtNum, fmtDate } from '../lib/format'
import { iso, startOfMonth, today } from '../lib/dates'
import StockPill from '../components/StockPill'

export default function Inicio() {
  const nav = useNavigate()
  const { data, loading, error } = useAsync(async () => {
    const [products, month] = await Promise.all([
      api.listProducts(),
      api.listMovements({ from: iso(startOfMonth()) }),
    ])
    return { products, month }
  })

  if (loading && !data) return <div className="empty">Cargando…</div>
  if (error) return <div className="error">{error}</div>

  const { products, month } = data
  const t0 = iso(today())
  const salesToday = month.sales.filter((s) => s.created_at >= t0)
  const sum = (rows, f) => rows.reduce((a, r) => a + f(r), 0)
  const revenueToday = sum(salesToday, (s) => s.quantity * s.unit_price)
  const revenueMonth = sum(month.sales, (s) => s.quantity * s.unit_price)
  const profitMonth = sum(month.sales, (s) => s.quantity * (s.unit_price - s.unit_cost))
  const units = sum(products, (p) => Math.max(p.stock, 0))
  const stockValue = sum(products, (p) => Math.max(p.stock, 0) * p.avg_cost)
  const low = products.filter((p) => p.units_in > 0 && p.stock <= Math.max(p.min_stock, 3)).sort((a, b) => a.stock - b.stock)

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Hola 🌸</h1>
          <p>Resumen de hoy y del mes en curso.</p>
        </div>
        <div className="row">
          <Link className="btn ghost" to="/ingreso">＋ Ingreso de stock</Link>
          <Link className="btn primary lg" to="/vender">Registrar venta</Link>
        </div>
      </div>

      <div className="tiles">
        <div className="tile accent">
          <div className="label">Ventas de hoy</div>
          <div className="value">{fmtMoney(revenueToday)}</div>
          <div className="sub">{fmtNum(sum(salesToday, (s) => s.quantity))} unidades</div>
        </div>
        <div className="tile">
          <div className="label">Ventas del mes</div>
          <div className="value">{fmtMoney(revenueMonth)}</div>
          <div className="sub">{fmtNum(sum(month.sales, (s) => s.quantity))} unidades</div>
        </div>
        <div className="tile">
          <div className="label">Ganancia del mes</div>
          <div className="value">{fmtMoney(profitMonth)}</div>
          <div className="sub">ventas − costo de lo vendido</div>
        </div>
        <div className="tile">
          <div className="label">Stock en el local</div>
          <div className="value">{fmtNum(units)} u.</div>
          <div className="sub">valor a costo {fmtMoney(stockValue)}</div>
        </div>
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-head">
            <h2>Para reponer</h2>
            <span className="muted small">{low.length} productos</span>
          </div>
          {low.length === 0 ? <div className="empty">Todo con stock 🙌</div> : (
            <table>
              <tbody>
                {low.slice(0, 10).map((p) => (
                  <tr key={p.id} className="clickable" onClick={() => nav(`/productos/${p.code}`)}>
                    <td><span className="code-tag">{p.code}</span></td>
                    <td>{p.name}</td>
                    <td className="num"><StockPill stock={p.stock} min={p.min_stock} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Últimas ventas</h2>
            <Link to="/reportes" className="small">Ver reportes</Link>
          </div>
          {month.sales.length === 0 ? <div className="empty">Todavía no hay ventas este mes</div> : (
            <table>
              <tbody>
                {month.sales.slice(0, 10).map((s) => (
                  <tr key={s.id} className="clickable" onClick={() => s.product && nav(`/productos/${s.product.code}`)}>
                    <td className="muted small">{fmtDate(s.created_at)}</td>
                    <td>{s.product?.name ?? '—'}</td>
                    <td className="num">{s.quantity} u.</td>
                    <td className="num">{fmtMoney(s.quantity * s.unit_price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </>
  )
}
