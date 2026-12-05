// Generación de códigos cortos de producto.
// Tipo (2 letras) + Marca (2 letras) + Variante (1-2 letras) + número si ya existe.
// Ej: Sahumerios · Aromanza · Frutos Rojos → SAARFR ; otra igual → SAARFR2

const STOP = new Set(['DE', 'DEL', 'LA', 'EL', 'LOS', 'LAS', 'Y', 'CON', 'X', 'EN'])

export function normalize(text = '') {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ')
    .trim()
}

function words(text) {
  return normalize(text).split(/\s+/).filter((w) => w && !STOP.has(w))
}

// 2 letras: si es una palabra, las 2 primeras; si son varias, las iniciales.
function twoLetters(text) {
  const w = words(text)
  if (w.length === 0) return ''
  if (w.length === 1) return w[0].replace(/[0-9]/g, '').slice(0, 2) || w[0].slice(0, 2)
  return (w[0][0] + w[1][0])
}

// Tipo: siempre las 2 primeras letras de la primera palabra (Lámpara de sal → LA).
function typeLetters(text) {
  const w = words(text).filter((x) => /^[A-Z]/.test(x))
  return w.length ? w[0].slice(0, 2) : ''
}

// Variante: una palabra → 1 letra (Vainilla → V); varias → iniciales (Frutos Rojos → FR).
// Los números y medidas (20x15) se ignoran para que el código quede corto.
function variantLetters(text) {
  const w = words(text).filter((x) => /^[A-Z]/.test(x))
  if (w.length === 0) return ''
  if (w.length === 1) return w[0][0]
  return w[0][0] + w[1][0]
}

export function baseCode({ type, brand, variant }) {
  const b = words(brand).filter((x) => /^[A-Z]/.test(x)).join(' ')
  return typeLetters(type) + twoLetters(b) + variantLetters(variant)
}

// Devuelve el primer código libre: BASE, BASE2, BASE3...
export function uniqueCode(base, existingCodes) {
  const taken = new Set(existingCodes.map((c) => c.toUpperCase()))
  if (!taken.has(base)) return base
  let n = 2
  while (taken.has(base + n)) n++
  return base + n
}

export function fullName({ type, brand, variant }) {
  return [type, brand, variant].map((s) => (s || '').trim()).filter(Boolean).join(' ')
}

// Búsqueda tolerante a tildes y mayúsculas, por código o nombre.
export function matches(product, query) {
  const q = normalize(query)
  if (!q) return true
  const hay = normalize(`${product.code} ${product.name}`)
  return q.split(/\s+/).every((part) => hay.includes(part))
}
