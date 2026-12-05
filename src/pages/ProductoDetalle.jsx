import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { fullName, normalize } from '../lib/codes'
import { fmtMoney, fmtDate, fmtNum, parseMoney } from '../lib/format'
import StockPill from '../components/StockPill'

export default function ProductoDetalle() {
  const { codigo } = useParams()
  const nav = useNavigate()
  const { data, loading, error, reload } = useAsync(async () => {
    const p = await api.getProduct(codigo)
    if (!p) return { p: null }
    const mov = await api.listMovements({ productId: p.id })
    return { p, mov }
  }, [codigo])
  const [edit, setEdit] = useState(null)
  const [msg, setMsg] = useState('')

  useEffect(() => { setEdit(null); setMsg('') }, [codigo])

  if (loading && !data) return <div className="empty">Cargando…</div>
  if (error) return <div className="error">{error}</div>
  if (!data.p) return <div className="empty">No existe el producto <b>{codigo}</b>. <Link to="/productos">Volver a productos</Link></div>

  const { p, mov } = data
  const history = [
    ...mov.entries.map((e) => ({ ...e, kind: 'in' })),
    ...mov.sales.map((s) => ({ ...s, kind: 'out' })),
  ].sort((a, b) => b.created_at.localeCompare(a.created_at))
  const margin = p.revenue ? (p.profit / p.revenue) * 100 : 0

  async function save(e) {
    e.preventDefault()
    setMsg('')
    try {
      const patch = {
        type: edit.type.trim(), brand: edit.brand.trim(), variant: edit.variant.trim(),
        name: fullName(edit),
        code: normalize(edit.code).replace(/\s/g, ''),
        sale_price: parseMoney(edit.sale_price) || 0,
        min_stock: Number(edit.min_stock) || 0,
      }
      if (!patch.type || !patch.code) throw new Error('El tipo y el código son obligatorios')
      await api.updateProduct(p.id, patch)
      setEdit(null)
      if (patch.code !== p.code) nav(`/productos/${patch.code}`, { replace: true })
      else reload()
    } catch (err) { setMsg(err.message) }
  }

  async function remove(row) {
    if (!window.confirm(row.kind === 'in' ? '¿Borrar este ingreso de stock?' : '¿Anular esta venta?')) return
    try {
      if (row.kind === 'in') await api.deleteEntry(row.id); else await api.deleteSale(row.id)
      reload()
    } catch (err) { setMsg(err.message) }
  }

  async function removeProduct() {
    if (!window.confirm(`¿Borrar ${p.code} y todo su historial de ingresos y ventas? No se puede deshacer.`)) return
    await api.deleteProduct(p.id)
    nav('/productos')
  }

  return (
    <>
      <div className="page-head">
        <div>
          <Link to="/productos" className="small">← Productos</Link>
          <div className="row" style={{ marginTop: 10 }}>
            <span className="code-tag xl">{p.code}</span>
            <h1>{p.name}</h1>
          </div>
        </div>
        <div className="row">
          <Link className="btn ghost" to={`/ingreso?codigo=${p.code}`}>＋ Ingreso</Link>
          <Link className="btn primary" to={`/vender?codigo=${p.code}`}>Vender</Link>
        </div>
      </div>

      <div className="tiles">
        <div className="tile accent">
          <div className="label">Stock actual</div>
          <div className="value">{fmtNum(p.stock)} u.</div>
          <div className="sub">entraron {fmtNum(p.units_in)} · vendidas {fmtNum(p.units_sold)}</div>
        </div>
        <div className="tile">
          <div className="label">Invertido</div>
          <div className="value">{fmtMoney(p.invested)}</div>
          <div className="sub">costo promedio {fmtMoney(p.avg_cost)} / u.</div>
        </div>
        <div className="tile">
          <div className="label">Vendido</div>
          <div className="value">{fmtMoney(p.revenue)}</div>
          <div className="sub">precio actual {fmtMoney(p.sale_price)} / u.</div>
        </div>
        <div className="tile">
          <div className="label">Ganancia</div>
          <div className={`value ${p.profit < 0 ? 'neg' : ''}`}>{fmtMoney(p.profit)}</div>
          <div className="sub">margen {margin.toFixed(0)}% sobre ventas</div>
        </div>
      </div>

      <div className="grid-main">
        <section className="card">
          <div className="card-head"><h2>Movimientos</h2><span className="muted small">{history.length}</span></div>
          {history.length === 0 ? <div className="empty">Sin movimientos</div> : (
            <table>
              <thead>
                <tr><th>Fecha</th><th>Movimiento</th><th className="num">Unidades</th><th className="num">Por unidad</th><th className="num">Total</th><th /></tr>
              </thead>
              <tbody>
                {history.map((r) => (
                  <tr key={r.kind + r.id}>
                    <td className="muted small">{fmtDate(r.created_at)}</td>
                    <td>{r.kind === 'in' ? <span className="pill ok">Ingreso</span> : <span className="pill low">Venta</span>}</td>
                    <td className="num">{r.kind === 'in' ? '+' : '−'}{r.quantity}</td>
                    <td className="num">{fmtMoney(r.kind === 'in' ? r.unit_cost : r.unit_price)}</td>
                    <td className="num">{fmtMoney(r.quantity * (r.kind === 'in' ? r.unit_cost : r.unit_price))}</td>
                    <td className="num"><button className="link small" onClick={() => remove(r)}>{r.kind === 'in' ? 'borrar' : 'anular'}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Datos del producto</h2>
            {!edit && <button className="btn ghost sm" onClick={() => setEdit({ ...p, sale_price: String(p.sale_price), min_stock: String(p.min_stock) })}>Editar</button>}
          </div>
          {!edit ? (
            <table>
              <tbody>
                <tr><td className="muted">Tipo</td><td>{p.type}</td></tr>
                <tr><td className="muted">Marca</td><td>{p.brand || '—'}</td></tr>
                <tr><td className="muted">Variante</td><td>{p.variant || '—'}</td></tr>
                <tr><td className="muted">Precio de venta</td><td>{fmtMoney(p.sale_price)}</td></tr>
                <tr><td className="muted">Avisar con stock ≤</td><td>{Math.max(p.min_stock, 3)}</td></tr>
                <tr><td className="muted">Estado</td><td><StockPill stock={p.stock} min={p.min_stock} /></td></tr>
              </tbody>
            </table>
          ) : (
            <form onSubmit={save} className="stack">
              <label className="field">Código <input className="code" value={edit.code} onChange={(e) => setEdit({ ...edit, code: e.target.value.toUpperCase() })} /></label>
              <label className="field">Tipo <input value={edit.type} onChange={(e) => setEdit({ ...edit, type: e.target.value })} /></label>
              <label className="field">Marca <input value={edit.brand} onChange={(e) => setEdit({ ...edit, brand: e.target.value })} /></label>
              <label className="field">Variante <input value={edit.variant} onChange={(e) => setEdit({ ...edit, variant: e.target.value })} /></label>
              <div className="form-grid two">
                <label className="field">Precio de venta <input value={edit.sale_price} onChange={(e) => setEdit({ ...edit, sale_price: e.target.value })} /></label>
                <label className="field">Avisar con stock ≤ <input value={edit.min_stock} onChange={(e) => setEdit({ ...edit, min_stock: e.target.value.replace(/\D/g, '') })} /></label>
              </div>
              {msg && <div className="error">{msg}</div>}
              <div className="row">
                <button className="btn primary">Guardar</button>
                <button type="button" className="btn ghost" onClick={() => { setEdit(null); setMsg('') }}>Cancelar</button>
              </div>
            </form>
          )}
          {!edit && msg && <div className="error" style={{ marginTop: 12 }}>{msg}</div>}
          {!edit && <div style={{ marginTop: 24 }}><button className="btn danger sm" onClick={removeProduct}>Borrar producto</button></div>}
        </section>
      </div>
    </>
  )
}
