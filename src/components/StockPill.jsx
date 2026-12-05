export default function StockPill({ stock, min = 0 }) {
  if (stock <= 0) return <span className="pill out">Sin stock</span>
  if (stock <= Math.max(min, 3)) return <span className="pill low">{stock} · bajo</span>
  return <span className="pill ok">{stock}</span>
}
