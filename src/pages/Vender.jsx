import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { matches, normalize } from '../lib/codes'
import { fmtMoney, fmtTime, parseMoney } from '../lib/format'
import { iso, today } from '../lib/dates'
import StockPill from '../components/StockPill'
import Toast from '../components/Toast'

export default function Vender() {
  const [params] = useSearchParams()
  const products = useAsync(() => api.listProducts())
  const todaySales = useAsync(() => api.listMovements({ from: iso(today()) }).then((m) => m.sales))
  const [query, setQuery] = useState(params.get('codigo') || '')
  const [selId, setSelId] = useState(null)
  const [qty, setQty] = useState(1)
  const [price, setPrice] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState(null)
  const searchRef = useRef(null)

  const list = useMemo(() => products.data || [], [products.data])
  const results = useMemo(() => {
    if (!query.trim()) return []
    const q = normalize(query).replace(/\s/g, '')
    const exact = list.filter((p) => normalize(p.code) === q)
    const rest = list.filter((p) => !exact.includes(p) && matches(p, query))
    return [...exact, ...rest].slice(0, 30)
  }, [list, query])

  const selected = list.find((p) => p.id === selId)

  // Si hay un único resultado o coincide exacto el código, se selecciona solo.
  useEffect(() => {
    if (results.length && (results.length === 1 || normalize(results[0].code) === normalize(query).replace(/\s/g, ''))) {
      choose(results[0])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results])

  function choose(p) {
    if (p.id !== selId) {
      setSelId(p.id)
      setQty(1)
      setPrice(String(p.sale_price || ''))
      setError('')
    }
  }

  async function sell(e) {
    e?.preventDefault()
    if (!selected) return
    const unit = parseMoney(price)
    const n = Number(qty)
    if (!Number.isInteger(n) || n <= 0) return setError('La cantidad tiene que ser un número entero mayor a 0')
    if (!Number.isFinite(unit) || unit < 0) return setError('Revisá el precio')
    if (n > selected.stock) return setError(`Solo quedan ${selected.stock} unidades`)
    setBusy(true)
    setError('')
    try {
      const sale = await api.registerSale(selected.id, n, unit)
      setToast({
        text: `Venta registrada: ${n} × ${selected.code} · ${fmtMoney(n * unit)}`,
        action: { label: 'Deshacer', run: () => undo(sale.id) },
      })
      setQuery('')
      setSelId(null)
      await Promise.all([products.reload(), todaySales.reload()])
      searchRef.current?.focus()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function undo(id) {
    await api.deleteSale(id)
    await Promise.all([products.reload(), todaySales.reload()])
    setToast({ text: 'Venta anulada' })
  }

  const totalToday = (todaySales.data || []).reduce((a, s) => a + s.quantity * s.unit_price, 0)

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Vender</h1>
          <p>Buscá por código (ej. <b>SAARFR</b>) o por nombre, y marcá la venta.</p>
        </div>
      </div>

      <div className="grid-main">
        <section className="card">
          <input
            ref={searchRef}
            className="big"
            placeholder="Código o nombre del producto…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && selected) sell(e) }}
            autoFocus
          />
          <div className="results">
            {query && results.length === 0 && !products.loading && (
              <div className="empty">No hay productos que coincidan con “{query}”. <Link to="/ingreso">Cargar uno nuevo</Link></div>
            )}
            {results.map((p) => (
              <button
                key={p.id}
                className={`result ${p.id === selId ? 'sel' : ''} ${p.stock <= 0 ? 'disabled' : ''}`}
                onClick={() => choose(p)}
              >
                <span className="code-tag">{p.code}</span>
                <span>{p.name}</span>
                <StockPill stock={p.stock} min={p.min_stock} />
                <b>{fmtMoney(p.sale_price)}</b>
              </button>
            ))}
            {!query && <div className="empty">Empezá a escribir para buscar</div>}
          </div>
        </section>

        <div>
          <section className="card sale-panel">
            {!selected ? (
              <div className="empty">Elegí un producto para registrar la venta</div>
            ) : (
              <form onSubmit={sell}>
                <span className="code-tag xl">{selected.code}</span>
                <div className="product-name">{selected.name}</div>
                <div className="muted small">Quedan <b>{selected.stock}</b> unidades</div>

                <div className="form-grid two" style={{ marginTop: 18 }}>
                  <label className="field">Cantidad
                    <div className="qty">
                      <button type="button" onClick={() => setQty((q) => Math.max(1, Number(q) - 1))}>−</button>
                      <input value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))} inputMode="numeric" />
                      <button type="button" onClick={() => setQty((q) => Number(q) + 1)}>+</button>
                    </div>
                  </label>
                  <label className="field">Precio por unidad
                    <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" />
                  </label>
                </div>

                <div className="total-line">
                  <span className="muted">Total</span>
                  <strong>{fmtMoney((Number(qty) || 0) * (parseMoney(price) || 0))}</strong>
                </div>
                {error && <div className="error" style={{ marginBottom: 12 }}>{error}</div>}
                <button className="btn primary lg" style={{ width: '100%' }} disabled={busy || selected.stock <= 0}>
                  {selected.stock <= 0 ? 'Sin stock' : busy ? 'Registrando…' : '✓ Marcar como vendido'}
                </button>
              </form>
            )}
          </section>

          <section className="card">
            <div className="card-head">
              <h3>Ventas de hoy</h3>
              <b>{fmtMoney(totalToday)}</b>
            </div>
            {(todaySales.data || []).length === 0 ? <div className="empty small">Sin ventas todavía</div> : (
              <table>
                <tbody>
                  {todaySales.data.map((s) => (
                    <tr key={s.id}>
                      <td className="muted small">{fmtTime(s.created_at)}</td>
                      <td><span className="code-tag">{s.product?.code}</span></td>
                      <td className="num">{s.quantity} u.</td>
                      <td className="num">{fmtMoney(s.quantity * s.unit_price)}</td>
                      <td className="num"><button className="link small" onClick={() => undo(s.id)}>anular</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      </div>
      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}
