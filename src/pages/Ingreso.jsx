import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { baseCode, fullName, matches, normalize, uniqueCode } from '../lib/codes'
import { fmtMoney, fmtTime, fmtNum, parseMoney } from '../lib/format'
import { iso, today } from '../lib/dates'
import StockPill from '../components/StockPill'

const empty = { type: '', brand: '', variant: '', quantity: '', unit_cost: '', sale_price: '', code: '' }
const same = (a, b) => normalize(a) === normalize(b)

export default function Ingreso() {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const products = useAsync(() => api.listProducts())
  const todayEntries = useAsync(() => api.listMovements({ from: iso(today()) }).then((m) => m.entries))
  const [f, setF] = useState(empty)
  const [codeTouched, setCodeTouched] = useState(false)
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(null)

  const list = useMemo(() => products.data || [], [products.data])
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))

  // ¿Ya existe un producto con el mismo tipo + marca + variante?
  const existing = useMemo(
    () => list.find((p) => same(p.type, f.type) && same(p.brand, f.brand) && same(p.variant, f.variant)),
    [list, f.type, f.brand, f.variant],
  )

  const suggestedCode = useMemo(() => {
    const base = baseCode(f)
    return base ? uniqueCode(base, list.map((p) => p.code)) : ''
  }, [list, f])

  useEffect(() => { if (!codeTouched) setF((s) => ({ ...s, code: suggestedCode })) }, [suggestedCode, codeTouched])

  function pick(p) {
    setF({ ...empty, type: p.type, brand: p.brand, variant: p.variant, code: p.code,
      unit_cost: p.avg_cost ? String(p.avg_cost) : '', sale_price: p.sale_price ? String(p.sale_price) : '' })
    setCodeTouched(false)
    setSearch('')
    setDone(null)
  }

  // /ingreso?codigo=SAARFR precarga el producto
  const preCode = params.get('codigo')
  useEffect(() => {
    if (!preCode || !list.length) return
    const p = list.find((x) => same(x.code, preCode))
    if (p) pick(p)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preCode, list.length])

  // al cargar un producto existente, sugerir su último costo y precio
  useEffect(() => {
    if (existing) {
      setF((s) => ({
        ...s,
        unit_cost: s.unit_cost || (existing.avg_cost ? String(existing.avg_cost) : ''),
        sale_price: s.sale_price || (existing.sale_price ? String(existing.sale_price) : ''),
      }))
    }
  }, [existing])

  const types = [...new Set(list.map((p) => p.type))].sort()
  const brands = [...new Set(list.filter((p) => !f.type || same(p.type, f.type)).map((p) => p.brand).filter(Boolean))].sort()
  const variants = [...new Set(list.filter((p) => same(p.type, f.type) && same(p.brand, f.brand)).map((p) => p.variant).filter(Boolean))].sort()

  const searchResults = search.trim() ? list.filter((p) => matches(p, search)).slice(0, 8) : []

  async function submit(e) {
    e.preventDefault()
    setError('')
    const quantity = Number(f.quantity)
    const unit_cost = parseMoney(f.unit_cost)
    const sale_price = f.sale_price === '' ? 0 : parseMoney(f.sale_price)
    if (!f.type.trim()) return setError('Falta el tipo de producto (ej. Sahumerios)')
    if (!Number.isInteger(quantity) || quantity <= 0) return setError('La cantidad tiene que ser un número entero mayor a 0')
    if (!Number.isFinite(unit_cost) || unit_cost < 0) return setError('Revisá el costo por unidad')
    if (!Number.isFinite(sale_price) || sale_price < 0) return setError('Revisá el precio de venta')
    setBusy(true)
    try {
      let product = existing
      if (!product) {
        const code = normalize(f.code).replace(/\s/g, '')
        if (!code) throw new Error('Falta el código')
        product = await api.createProduct({
          code, type: f.type.trim(), brand: f.brand.trim(), variant: f.variant.trim(),
          name: fullName(f), sale_price,
        })
      } else if (sale_price && sale_price !== existing.sale_price) {
        await api.updateProduct(existing.id, { sale_price })
      }
      await api.addEntry(product.id, quantity, unit_cost)
      setDone({ code: product.code, name: product.name, quantity, isNew: !existing,
        stock: (existing?.stock || 0) + quantity })
      setF(empty)
      setCodeTouched(false)
      await Promise.all([products.reload(), todayEntries.reload()])
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Ingreso de stock</h1>
          <p>Cargá lo que llegó de la distribuidora. Si el producto es nuevo, se le genera el código.</p>
        </div>
      </div>

      <div className="grid-main">
        <div>
          <section className="card">
            <h3 style={{ marginBottom: 10 }}>¿Es un producto que ya tenés? Buscalo</h3>
            <input placeholder="Código o nombre…" value={search} onChange={(e) => setSearch(e.target.value)} />
            {searchResults.length > 0 && (
              <div className="results">
                {searchResults.map((p) => (
                  <button key={p.id} className="result" onClick={() => pick(p)}>
                    <span className="code-tag">{p.code}</span>
                    <span>{p.name}</span>
                    <StockPill stock={p.stock} min={p.min_stock} />
                    <span className="muted small">elegir</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <form onSubmit={submit}>
              <h3 style={{ marginBottom: 14 }}>Producto</h3>
              <div className="form-grid">
                <label className="field">Tipo <span className="hint">ej. Sahumerios</span>
                  <input list="types" value={f.type} onChange={set('type')} required />
                </label>
                <label className="field">Marca <span className="hint">ej. Aromanza (opcional)</span>
                  <input list="brands" value={f.brand} onChange={set('brand')} />
                </label>
                <label className="field">Variante <span className="hint">ej. Frutos Rojos (opcional)</span>
                  <input list="variants" value={f.variant} onChange={set('variant')} />
                </label>
              </div>
              <datalist id="types">{types.map((t) => <option key={t} value={t} />)}</datalist>
              <datalist id="brands">{brands.map((t) => <option key={t} value={t} />)}</datalist>
              <datalist id="variants">{variants.map((t) => <option key={t} value={t} />)}</datalist>

              {f.type.trim() && (existing ? (
                <div className="code-preview">
                  <span className="code-tag xl">{existing.code}</span>
                  <div>
                    <b>{existing.name}</b> ya existe.
                    <div className="muted small">Hoy tiene {fmtNum(existing.stock)} unidades: lo que cargues se suma.</div>
                  </div>
                </div>
              ) : (
                <div className="code-preview">
                  <div style={{ width: 170 }}>
                    <input className="code big" value={f.code}
                      onChange={(e) => { setCodeTouched(true); setF((s) => ({ ...s, code: e.target.value.toUpperCase() })) }} />
                  </div>
                  <div>
                    <b>Producto nuevo:</b> {fullName(f)}
                    <div className="muted small">
                      Código generado (tipo + marca + variante). Podés cambiarlo antes de guardar.
                      {codeTouched && <> · <button type="button" className="link" onClick={() => setCodeTouched(false)}>volver al sugerido</button></>}
                    </div>
                  </div>
                </div>
              ))}

              <h3 style={{ margin: '20px 0 14px' }}>Ingreso</h3>
              <div className="form-grid">
                <label className="field">Cantidad que llegó <span className="hint">unidades</span>
                  <input value={f.quantity} onChange={set('quantity')} inputMode="numeric" placeholder="50" required />
                </label>
                <label className="field">Costo por unidad <span className="hint">lo que pagaste</span>
                  <input value={f.unit_cost} onChange={set('unit_cost')} inputMode="decimal" placeholder="$ 5.400" required />
                </label>
                <label className="field">Precio de venta <span className="hint">por unidad</span>
                  <input value={f.sale_price} onChange={set('sale_price')} inputMode="decimal" placeholder="$ 7.900" />
                </label>
              </div>
              {Number(f.quantity) > 0 && parseMoney(f.unit_cost) > 0 && (
                <p className="muted small">
                  Inversión de este ingreso: <b>{fmtMoney(Number(f.quantity) * parseMoney(f.unit_cost))}</b>
                  {parseMoney(f.sale_price) > 0 && <> · margen por unidad: <b>{fmtMoney(parseMoney(f.sale_price) - parseMoney(f.unit_cost))}</b></>}
                </p>
              )}

              {error && <div className="error" style={{ marginTop: 12 }}>{error}</div>}
              <div className="form-actions">
                <button className="btn primary lg" disabled={busy}>{busy ? 'Guardando…' : existing ? 'Sumar al stock' : 'Crear producto y cargar stock'}</button>
                <button type="button" className="btn ghost" onClick={() => { setF(empty); setCodeTouched(false); setError('') }}>Limpiar</button>
              </div>
            </form>
          </section>
        </div>

        <div>
          {done && (
            <section className="card">
              <div className="success">
                {done.isNew ? 'Producto creado' : 'Stock actualizado'}: <b>{done.quantity}</b> unidades. Stock actual: <b>{done.stock}</b>.
              </div>
              <div style={{ textAlign: 'center', padding: '18px 0 6px' }}>
                <div className="muted small">Escribí este código en la etiqueta</div>
                <div style={{ margin: '10px 0' }}><span className="code-tag xl">{done.code}</span></div>
                <div>{done.name}</div>
                <button className="btn ghost sm" style={{ marginTop: 12 }} onClick={() => nav(`/productos/${done.code}`)}>Ver producto</button>
              </div>
            </section>
          )}
          <section className="card">
            <div className="card-head"><h3>Ingresos de hoy</h3><Link className="small" to="/reportes">Reportes</Link></div>
            {(todayEntries.data || []).length === 0 ? <div className="empty small">Nada cargado hoy</div> : (
              <table>
                <tbody>
                  {todayEntries.data.map((e) => (
                    <tr key={e.id}>
                      <td className="muted small">{fmtTime(e.created_at)}</td>
                      <td><span className="code-tag">{e.product?.code}</span></td>
                      <td className="num">{e.quantity} u.</td>
                      <td className="num">{fmtMoney(e.quantity * e.unit_cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      </div>
    </>
  )
}
