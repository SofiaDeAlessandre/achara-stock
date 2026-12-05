import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { fmtMoney, fmtNum } from '../lib/format'
import { addDays, fromInput, iso, startOfMonth, toInput, today } from '../lib/dates'

const presets = {
  hoy: () => [today(), addDays(today(), 1)],
  mes: () => [startOfMonth(), addDays(today(), 1)],
  'mes-pasado': () => { const s = startOfMonth(); return [new Date(s.getFullYear(), s.getMonth() - 1, 1), s] },
  '30d': () => [addDays(today(), -29), addDays(today(), 1)],
  todo: () => [null, null],
}
const presetLabels = [['hoy', 'Hoy'], ['mes', 'Este mes'], ['mes-pasado', 'Mes pasado'], ['30d', 'Últimos 30 días'], ['todo', 'Todo'], ['custom', 'Fechas…']]

const groupings = {
  producto: { label: 'Por producto / variante', key: (p) => p.id, name: (p) => p.name, code: (p) => p.code },
  marca: { label: 'Por tipo y marca', key: (p) => `${p.type}|${p.brand}`, name: (p) => [p.type, p.brand].filter(Boolean).join(' ') },
  tipo: { label: 'Por tipo', key: (p) => p.type, name: (p) => p.type },
}

export default function Reportes() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const preset = params.get('periodo') || 'mes'
  const group = params.get('agrupar') || 'producto'
  const [custom, setCustom] = useState({ from: toInput(startOfMonth()), to: toInput(today()) })

  const [from, to] = preset === 'custom'
    ? [fromInput(custom.from), addDays(fromInput(custom.to), 1)]
    : presets[preset]()

  const fromIso = from && iso(from)
  const toIso = to && iso(to)
  const { data, loading, error } = useAsync(async () => {
    const [products, mov] = await Promise.all([api.listProducts(), api.listMovements({ from: fromIso, to: toIso })])
    return { products, mov }
  }, [fromIso, toIso])

  const set = (k, v) => { const n = new URLSearchParams(params); n.set(k, v); setParams(n, { replace: true }) }

  const report = useMemo(() => {
    if (!data) return null
    const g = groupings[group]
    const byId = Object.fromEntries(data.products.map((p) => [p.id, p]))
    const rows = new Map()
    const row = (p) => {
      const k = g.key(p)
      if (!rows.has(k)) rows.set(k, { key: k, name: g.name(p), code: g.code?.(p), unitsIn: 0, invested: 0, unitsSold: 0, revenue: 0, cogs: 0, stock: 0, stockValue: 0 })
      return rows.get(k)
    }
    for (const e of data.mov.entries) {
      const p = byId[e.product_id]; if (!p) continue
      const r = row(p); r.unitsIn += e.quantity; r.invested += e.quantity * e.unit_cost
    }
    for (const s of data.mov.sales) {
      const p = byId[s.product_id]; if (!p) continue
      const r = row(p); r.unitsSold += s.quantity; r.revenue += s.quantity * s.unit_price; r.cogs += s.quantity * s.unit_cost
    }
    for (const p of data.products) {
      if (!rows.has(g.key(p)) && p.stock <= 0) continue
      const r = row(p); r.stock += Math.max(p.stock, 0); r.stockValue += Math.max(p.stock, 0) * p.avg_cost
    }
    const list = [...rows.values()].map((r) => ({ ...r, profit: r.revenue - r.cogs }))
      .filter((r) => r.unitsIn || r.unitsSold || r.stock)
      .sort((a, b) => b.revenue - a.revenue || b.invested - a.invested)
    const total = list.reduce((t, r) => {
      for (const k of ['unitsIn', 'invested', 'unitsSold', 'revenue', 'cogs', 'profit', 'stock', 'stockValue']) t[k] += r[k]
      return t
    }, { unitsIn: 0, invested: 0, unitsSold: 0, revenue: 0, cogs: 0, profit: 0, stock: 0, stockValue: 0 })
    return { list, total }
  }, [data, group])

  function exportCsv() {
    const head = ['Código', 'Producto', 'Unidades compradas', 'Invertido', 'Unidades vendidas', 'Ventas', 'Costo de lo vendido', 'Ganancia', 'Stock actual', 'Stock a costo']
    const lines = report.list.map((r) => [r.code || '', r.name, r.unitsIn, r.invested, r.unitsSold, r.revenue, r.cogs, r.profit, r.stock, r.stockValue])
    const csv = [head, ...lines].map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' }))
    a.download = `achara-reporte-${preset}.csv`
    a.click()
  }

  const t = report?.total
  const margin = t && t.revenue ? (t.profit / t.revenue) * 100 : 0

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Reportes</h1>
          <p>Cuánto invertiste, cuánto vendiste y cuánto ganaste en el período.</p>
        </div>
        {report && <button className="btn ghost" onClick={exportCsv}>Descargar Excel (CSV)</button>}
      </div>

      <div className="row wrap" style={{ marginBottom: 20 }}>
        <div className="segmented">
          {presetLabels.map(([v, l]) => (
            <button key={v} className={preset === v ? 'on' : ''} onClick={() => set('periodo', v)}>{l}</button>
          ))}
        </div>
        {preset === 'custom' && (
          <div className="row">
            <input type="date" value={custom.from} onChange={(e) => e.target.value && setCustom({ ...custom, from: e.target.value })} style={{ width: 160 }} />
            <span className="muted">a</span>
            <input type="date" value={custom.to} onChange={(e) => e.target.value && setCustom({ ...custom, to: e.target.value })} style={{ width: 160 }} />
          </div>
        )}
      </div>

      {error && <div className="error">{error}</div>}
      {!report ? <div className="empty">Cargando…</div> : (
        <>
          <div className="tiles" style={{ opacity: loading ? 0.6 : 1 }}>
            <div className="tile">
              <div className="label">Invertido en mercadería</div>
              <div className="value">{fmtMoney(t.invested)}</div>
              <div className="sub">{fmtNum(t.unitsIn)} unidades compradas</div>
            </div>
            <div className="tile">
              <div className="label">Ventas</div>
              <div className="value">{fmtMoney(t.revenue)}</div>
              <div className="sub">{fmtNum(t.unitsSold)} unidades vendidas</div>
            </div>
            <div className="tile accent">
              <div className="label">Ganancia</div>
              <div className={`value ${t.profit < 0 ? 'neg' : ''}`}>{fmtMoney(t.profit)}</div>
              <div className="sub">ventas − costo de lo vendido ({fmtMoney(t.cogs)}) · margen {margin.toFixed(0)}%</div>
            </div>
            <div className="tile">
              <div className="label">Stock actual a costo</div>
              <div className="value">{fmtMoney(t.stockValue)}</div>
              <div className="sub">{fmtNum(t.stock)} unidades en el local hoy</div>
            </div>
          </div>

          <section className="card">
            <div className="card-head">
              <h2>Detalle</h2>
              <div className="segmented">
                {Object.entries(groupings).map(([k, g]) => (
                  <button key={k} className={group === k ? 'on' : ''} onClick={() => set('agrupar', k)}>{g.label}</button>
                ))}
              </div>
            </div>
            {report.list.length === 0 ? <div className="empty">Sin movimientos en este período</div> : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>{group === 'producto' ? 'Producto' : group === 'tipo' ? 'Tipo' : 'Tipo y marca'}</th>
                      <th className="num">Compradas</th>
                      <th className="num">Invertido</th>
                      <th className="num">Vendidas</th>
                      <th className="num">Ventas</th>
                      <th className="num">Ganancia</th>
                      <th className="num">Stock hoy</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.list.map((r) => (
                      <tr key={r.key} className={r.code ? 'clickable' : ''} onClick={() => r.code && nav(`/productos/${r.code}`)}>
                        <td>{r.code && <span className="code-tag" style={{ marginRight: 10 }}>{r.code}</span>}{r.name}</td>
                        <td className="num">{fmtNum(r.unitsIn)}</td>
                        <td className="num">{fmtMoney(r.invested)}</td>
                        <td className="num">{fmtNum(r.unitsSold)}</td>
                        <td className="num">{fmtMoney(r.revenue)}</td>
                        <td className={`num ${r.profit < 0 ? 'neg' : ''}`}>{fmtMoney(r.profit)}</td>
                        <td className="num">{fmtNum(r.stock)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>Total</td>
                      <td className="num">{fmtNum(t.unitsIn)}</td>
                      <td className="num">{fmtMoney(t.invested)}</td>
                      <td className="num">{fmtNum(t.unitsSold)}</td>
                      <td className="num">{fmtMoney(t.revenue)}</td>
                      <td className="num">{fmtMoney(t.profit)}</td>
                      <td className="num">{fmtNum(t.stock)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
            <p className="muted small" style={{ marginTop: 14 }}>
              La ganancia de cada venta se calcula con el costo promedio del producto al momento de venderlo.
              “Invertido” suma los ingresos de mercadería del período.
            </p>
          </section>
        </>
      )}
    </>
  )
}
