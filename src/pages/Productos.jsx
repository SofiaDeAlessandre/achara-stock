import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { matches } from '../lib/codes'
import { fmtMoney, fmtNum } from '../lib/format'
import StockPill from '../components/StockPill'

const cols = [
  { k: 'code', label: 'Código' },
  { k: 'name', label: 'Producto' },
  { k: 'stock', label: 'Stock', num: true },
  { k: 'avg_cost', label: 'Costo prom.', num: true, money: true },
  { k: 'sale_price', label: 'Precio venta', num: true, money: true },
  { k: 'units_sold', label: 'Vendidas', num: true },
  { k: 'profit', label: 'Ganancia', num: true, money: true },
]

export default function Productos() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const { data, loading, error } = useAsync(() => api.listProducts())
  const q = params.get('q') || ''
  const type = params.get('tipo') || ''
  const filter = params.get('ver') || 'todos'
  const [sort, setSort] = useState({ k: 'name', dir: 1 })

  const update = (k, v) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v); else next.delete(k)
    setParams(next, { replace: true })
  }

  const list = useMemo(() => data || [], [data])
  const types = [...new Set(list.map((p) => p.type))].sort()
  const rows = useMemo(() => {
    let r = list.filter((p) => matches(p, q) && (!type || p.type === type))
    if (filter === 'bajo') r = r.filter((p) => p.stock > 0 && p.stock <= Math.max(p.min_stock, 3))
    if (filter === 'sin') r = r.filter((p) => p.stock <= 0)
    return [...r].sort((a, b) => {
      const x = a[sort.k], y = b[sort.k]
      return (typeof x === 'string' ? x.localeCompare(y) : x - y) * sort.dir
    })
  }, [list, q, type, filter, sort])

  const totalStock = rows.reduce((a, p) => a + Math.max(p.stock, 0), 0)
  const totalValue = rows.reduce((a, p) => a + Math.max(p.stock, 0) * p.avg_cost, 0)

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Productos</h1>
          <p>{fmtNum(list.length)} productos · {fmtNum(totalStock)} unidades en el listado · valor a costo {fmtMoney(totalValue)}</p>
        </div>
        <Link className="btn primary" to="/ingreso">＋ Nuevo producto / ingreso</Link>
      </div>

      <section className="card">
        <div className="row wrap" style={{ marginBottom: 14 }}>
          <div style={{ flex: 1, minWidth: 260 }}>
            <input placeholder="Buscar por código o nombre…" value={q} onChange={(e) => update('q', e.target.value)} autoFocus />
          </div>
          <div style={{ width: 220 }}>
            <select value={type} onChange={(e) => update('tipo', e.target.value)}>
              <option value="">Todos los tipos</option>
              {types.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div className="segmented">
            {[['todos', 'Todos'], ['bajo', 'Stock bajo'], ['sin', 'Sin stock']].map(([v, l]) => (
              <button key={v} className={filter === v ? 'on' : ''} onClick={() => update('ver', v === 'todos' ? '' : v)}>{l}</button>
            ))}
          </div>
        </div>

        {error && <div className="error">{error}</div>}
        {loading && !data ? <div className="empty">Cargando…</div> : rows.length === 0 ? (
          <div className="empty">No hay productos{q && ` que coincidan con “${q}”`}. <Link to="/ingreso">Cargar uno</Link></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {cols.map((c) => (
                    <th key={c.k} className={`sortable ${c.num ? 'num' : ''}`}
                      onClick={() => setSort((s) => ({ k: c.k, dir: s.k === c.k ? -s.dir : 1 }))}>
                      {c.label}{sort.k === c.k ? (sort.dir > 0 ? ' ↑' : ' ↓') : ''}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className="clickable" onClick={() => nav(`/productos/${p.code}`)}>
                    <td><span className="code-tag">{p.code}</span></td>
                    <td>{p.name}</td>
                    <td className="num"><StockPill stock={p.stock} min={p.min_stock} /></td>
                    <td className="num">{fmtMoney(p.avg_cost)}</td>
                    <td className="num">{fmtMoney(p.sale_price)}</td>
                    <td className="num">{fmtNum(p.units_sold)}</td>
                    <td className={`num ${p.profit < 0 ? 'neg' : ''}`}>{fmtMoney(p.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
