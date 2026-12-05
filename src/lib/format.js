const money = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 0, maximumFractionDigits: 2 })
const num = new Intl.NumberFormat('es-AR')
const dt = new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const tm = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

export const fmtMoney = (n) => money.format(Number(n) || 0)
export const fmtNum = (n) => num.format(Number(n) || 0)
export const fmtDate = (d) => dt.format(new Date(d))
export const fmtTime = (d) => tm.format(new Date(d))

// Acepta "5.400", "5400", "5400,50"
export function parseMoney(text) {
  if (typeof text === 'number') return text
  const clean = String(text).replace(/\$/g, '').replace(/\s/g, '').replace(/\./g, '').replace(',', '.')
  const n = Number(clean)
  return Number.isFinite(n) ? n : NaN
}
